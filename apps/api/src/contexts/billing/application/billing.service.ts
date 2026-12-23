import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { Plan, SetSubscriptionRequest, SubscriptionView } from '@psynote/contracts';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_BUS, type EventBus } from '../../../shared-kernel/application/event-bus.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { PLAN_REPOSITORY, SUBSCRIPTION_REPOSITORY, type PlanRepository, type SubscriptionRepository } from '../domain/ports.js';
import { Subscription, type PlanProps } from '../domain/subscription.js';

export const BILLING_CONFIG = Symbol('BillingConfig');
export interface BillingConfig {
  /** Free access at sign-up, no card needed. */
  trialDays: number;
  /** Online payments: net price of the first month of the first subscription; 0 = none. */
  introPriceMinor: number;
  paymentsEnabled: boolean;
  appOrigin: string;
  /** Embedded payment form (Stripe Elements) when set; otherwise the hosted Checkout page. */
  publishableKey: string | null;
}

export const DEFAULT_PLANS: PlanProps[] = [
  { key: 'month', title: '1 месяц', months: 1, priceMinor: 1500, currency: 'EUR', active: true, sort: 1 },
  { key: 'half', title: '6 месяцев', months: 6, priceMinor: 9000, currency: 'EUR', active: false, sort: 2 },
  // A year is 15% cheaper than twelve months (migration 0007 does the same for an existing database).
  { key: 'year', title: '1 год', months: 12, priceMinor: 15300, currency: 'EUR', active: true, sort: 3 },
];

interface UserRegisteredEvent {
  type: 'identity.user_registered';
  userId: string;
  occurredAt: Date;
  role: 'user' | 'admin';
}

/** Endday of a local date (UTC end of that day) — admins pick dates, access lasts through that day. */
const endOfDay = (d: string) => new Date(d + 'T23:59:59.999Z');

@Injectable()
export class BillingService implements OnModuleInit {
  constructor(
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subs: SubscriptionRepository,
    @Inject(PLAN_REPOSITORY) private readonly plans: PlanRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    @Inject(BILLING_CONFIG) private readonly config: BillingConfig,
  ) {}

  onModuleInit(): void {
    // Trial policy: every newly registered user gets a free trial, with or without online payments.
    this.events.subscribe<UserRegisteredEvent>('identity.user_registered', (e) => this.startTrial(e.userId, e.occurredAt));
  }

  async startTrial(userId: string, now: Date): Promise<void> {
    if (this.config.trialDays <= 0 || (await this.subs.find(userId))) return;
    await this.subs.save(Subscription.startTrial(userId, this.config.trialDays, now), null);
  }

  toView(sub: Subscription | null): SubscriptionView | null {
    if (!sub) return null;
    const now = this.clock.now();
    return {
      kind: sub.kind,
      state: sub.state(now),
      planKey: sub.planKey,
      startsAt: sub.startsAt.toISOString(),
      expiresAt: sub.expiresAt.toISOString(),
      daysLeft: sub.daysLeft(now),
    };
  }

  async view(userId: string): Promise<SubscriptionView | null> {
    return this.toView(await this.subs.find(userId));
  }

  async isActive(userId: string): Promise<boolean> {
    const sub = await this.subs.find(userId);
    return !!sub && sub.isActive(this.clock.now());
  }

  async set(userId: string, req: SetSubscriptionRequest, actorId: string): Promise<SubscriptionView> {
    return this.tx.run(async () => {
      const plan = req.planKey ? await this.requirePlan(req.planKey) : null;
      const now = this.clock.now();
      const sub = (await this.subs.find(userId)) ?? Subscription.startTrial(userId, 0, now);
      sub.assign({ kind: req.kind, plan, expiresAt: endOfDay(req.expiresAt), note: req.note, by: actorId, now });
      await this.subs.save(sub, actorId);
      await this.audit.record({
        action: 'admin.subscription.set',
        targetType: 'user',
        targetId: userId,
        meta: { kind: req.kind, planKey: req.planKey, expiresAt: req.expiresAt },
      });
      return this.toView(sub)!;
    });
  }

  async extend(userId: string, planKey: string, note: string, actorId: string): Promise<SubscriptionView> {
    return this.tx.run(async () => {
      const plan = await this.requirePlan(planKey);
      const now = this.clock.now();
      const sub = (await this.subs.find(userId)) ?? Subscription.startTrial(userId, 0, now);
      sub.extend(plan, actorId, now, note);
      await this.subs.save(sub, actorId);
      await this.audit.record({
        action: 'admin.subscription.extend',
        targetType: 'user',
        targetId: userId,
        meta: { planKey, expiresAt: sub.expiresAt.toISOString() },
      });
      return this.toView(sub)!;
    });
  }

  history(userId: string) {
    return this.subs.history(userId);
  }

  listPlans(includeInactive = false) {
    return this.plans.list(includeInactive);
  }

  async savePlan(plan: Plan, isNew: boolean): Promise<PlanProps> {
    const existing = await this.plans.find(plan.key);
    if (isNew && existing) throw DomainError.conflict('Тариф с таким ключом уже есть');
    if (!isNew && !existing) throw DomainError.notFound('Тариф');
    await this.plans.save(plan);
    await this.audit.record({ action: isNew ? 'admin.plan.create' : 'admin.plan.update', targetType: 'plan', targetId: plan.key, meta: { ...plan } });
    return plan;
  }

  async seedPlans(): Promise<void> {
    for (const p of DEFAULT_PLANS) if (!(await this.plans.find(p.key))) await this.plans.save(p);
  }

  private async requirePlan(key: string): Promise<PlanProps> {
    const plan = await this.plans.find(key);
    if (!plan) throw DomainError.notFound('Тариф');
    return plan;
  }
}
