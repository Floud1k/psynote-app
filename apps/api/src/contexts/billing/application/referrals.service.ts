import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ReferralView } from '@psynote/contracts';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import {
  BILLING_ACCOUNT_REPOSITORY,
  PAYMENT_GATEWAY,
  type BillingAccountRepository,
  type PaymentGateway,
} from '../domain/payments.js';
import {
  PLAN_REPOSITORY,
  SUBSCRIPTION_REPOSITORY,
  type PlanRepository,
  type SubscriptionRepository,
} from '../domain/ports.js';
import {
  REFERRAL_CLAIM_DAYS,
  REFERRAL_REPOSITORY,
  REFERRAL_REWARD_MONTHS,
  newReferralCode,
  normalizeReferralCode,
  type ReferralRepository,
} from '../domain/referrals.js';
import type { PlanProps } from '../domain/subscription.js';
import { BILLING_CONFIG, type BillingConfig } from './billing.service.js';

const DAY = 864e5;
const CREDIT_NOTE = 'PsyNote: месяц в подарок за приглашение коллеги';

/**
 * Referral program: every user has an invite link; a colleague who signs up with it and pays for
 * the first time (not the trial) brings both of them a free month — a credit on the Stripe balance
 * worth the monthly plan, taken off the next invoice. Without a Stripe customer (e.g. access given
 * by an admin) the month is added to the access period instead. Paid once per invitee.
 */
@Injectable()
export class ReferralsService {
  private readonly logger = new Logger('Referrals');

  constructor(
    @Inject(REFERRAL_REPOSITORY) private readonly referrals: ReferralRepository,
    @Inject(BILLING_ACCOUNT_REPOSITORY) private readonly accounts: BillingAccountRepository,
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subs: SubscriptionRepository,
    @Inject(PLAN_REPOSITORY) private readonly plans: PlanRepository,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    @Inject(BILLING_CONFIG) private readonly config: BillingConfig,
  ) {}

  async view(userId: string): Promise<ReferralView> {
    const code = await this.ensureCode(userId);
    const [stats, mine] = await Promise.all([
      this.referrals.stats(userId),
      this.referrals.referralOf(userId),
    ]);
    return {
      code,
      link: `${this.config.appOrigin}/register?ref=${code}`,
      invited: stats.invited,
      rewarded: stats.rewarded,
      rewardMonths: REFERRAL_REWARD_MONTHS,
      invitedBy: mine !== null,
    };
  }

  /** The new user applies the code from the link they signed up with. */
  async claim(userId: string, rawCode: string): Promise<ReferralView> {
    const code = normalizeReferralCode(rawCode);
    const referrerId = await this.referrals.userByCode(code);
    if (!referrerId) throw DomainError.notFound('Код приглашения');
    if (referrerId === userId) throw DomainError.rule('Нельзя пригласить самого себя');
    if (await this.referrals.referralOf(userId)) throw DomainError.conflict('Приглашение уже учтено');
    const created = await this.referrals.userCreatedAt(userId);
    if (!created || this.clock.now().getTime() - created.getTime() > REFERRAL_CLAIM_DAYS * DAY)
      throw DomainError.rule('Код приглашения действует только для новых аккаунтов');
    await this.referrals.add(userId, referrerId);
    await this.audit.record({
      action: 'billing.referral.claim',
      targetType: 'user',
      targetId: userId,
      ownerId: userId,
      meta: { referrerId },
    });
    // Paid already (the pay-first start page buys before the app first opens): reward now.
    const account = await this.accounts.find(userId);
    if (account?.status === 'active') await this.rewardIfDue(userId);
    return this.view(userId);
  }

  /**
   * After a provider sync: the invitee's subscription is now paid (active) for the first time —
   * give both sides their month. Idempotent: the referral is marked before any money moves.
   */
  async rewardIfDue(refereeId: string): Promise<void> {
    const ref = await this.referrals.referralOf(refereeId);
    if (!ref || ref.rewardedAt) return;
    const now = this.clock.now();
    if (!(await this.referrals.markRewarded(refereeId, now))) return;
    const plan = await this.monthlyPlan();
    for (const userId of [refereeId, ref.referrerId]) await this.giveMonth(userId, plan, refereeId);
  }

  private async giveMonth(userId: string, plan: PlanProps | null, refereeId: string): Promise<void> {
    const account = await this.accounts.find(userId);
    const meta = { refereeId, months: REFERRAL_REWARD_MONTHS };
    try {
      if (account?.customerId && this.gateway && plan) {
        const amount = plan.priceMinor * REFERRAL_REWARD_MONTHS;
        await this.gateway.creditCustomer(account.customerId, amount, plan.currency, CREDIT_NOTE);
        await this.audit.record({
          action: 'billing.referral.credit',
          targetType: 'user',
          targetId: userId,
          ownerId: userId,
          meta: { ...meta, amount, currency: plan.currency },
        });
        return;
      }
      // No payment profile: extend the access period by the same month.
      await this.tx.run(async () => {
        const sub = await this.subs.find(userId);
        if (!sub || !plan) throw new Error('no subscription or monthly plan');
        sub.extend({ ...plan, active: true }, userId, this.clock.now(), CREDIT_NOTE);
        await this.subs.save(sub, null);
      });
      await this.audit.record({
        action: 'billing.referral.extend',
        targetType: 'user',
        targetId: userId,
        ownerId: userId,
        meta,
      });
    } catch (e) {
      // The referral stays marked: the month is then given by hand (the audit log says to whom).
      this.logger.error(
        `referral reward for ${userId} failed: ${e instanceof Error ? e.message : String(e)}`,
      );
      await this.audit.record({
        action: 'billing.referral.failed',
        targetType: 'user',
        targetId: userId,
        ownerId: userId,
        meta,
      });
    }
  }

  /** The 1-month plan's price is what a free month is worth (the cheapest active monthly plan). */
  private async monthlyPlan(): Promise<PlanProps | null> {
    const monthly = (await this.plans.list(true)).filter((p) => p.months === 1);
    return monthly.find((p) => p.active) ?? monthly[0] ?? null;
  }

  private async ensureCode(userId: string): Promise<string> {
    const existing = await this.referrals.codeOf(userId);
    if (existing) return existing;
    for (let i = 0; i < 5; i++) {
      const code = newReferralCode((n) => randomBytes(n));
      if (await this.referrals.saveCode(userId, code)) return code;
      const again = await this.referrals.codeOf(userId);
      if (again) return again;
    }
    throw new Error('could not allocate a referral code');
  }
}
