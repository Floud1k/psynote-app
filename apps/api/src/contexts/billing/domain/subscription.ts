import { DomainError } from '../../../shared-kernel/domain/domain-error.js';

export type SubscriptionKind = 'trial' | 'paid';
export type SubscriptionState = 'trial' | 'active' | 'expiring' | 'expired';

export const EXPIRING_WITHIN_DAYS = 7;
const DAY = 864e5;

export interface SubscriptionProps {
  userId: string;
  kind: SubscriptionKind;
  planKey: string | null;
  startsAt: Date;
  expiresAt: Date;
  note: string;
  updatedBy: string | null;
}

export interface PlanProps {
  key: string;
  title: string;
  months: number;
  priceMinor: number;
  currency: string;
  active: boolean;
  sort: number;
  /** Stripe Product / current Price of the plan, set by the catalog sync. */
  stripeProductId?: string | null;
  stripePriceId?: string | null;
}

/** Adds calendar months in UTC, clamping the day (Jan 31 + 1m = Feb 28/29). */
export function addMonths(d: Date, months: number): Date {
  const x = new Date(d);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + months);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return x;
}

export class Subscription {
  private constructor(private props: SubscriptionProps) {}

  static startTrial(userId: string, days: number, now: Date): Subscription {
    return new Subscription({
      userId,
      kind: 'trial',
      planKey: null,
      startsAt: now,
      expiresAt: new Date(now.getTime() + days * DAY),
      note: '',
      updatedBy: null,
    });
  }

  static restore(props: SubscriptionProps): Subscription {
    return new Subscription({ ...props });
  }

  get userId() {
    return this.props.userId;
  }
  get kind() {
    return this.props.kind;
  }
  get planKey() {
    return this.props.planKey;
  }
  get startsAt() {
    return this.props.startsAt;
  }
  get expiresAt() {
    return this.props.expiresAt;
  }
  get note() {
    return this.props.note;
  }

  snapshot(): Readonly<SubscriptionProps> {
    return { ...this.props };
  }

  state(now: Date): SubscriptionState {
    if (this.props.expiresAt <= now) return 'expired';
    if (this.props.kind === 'trial') return 'trial';
    return this.props.expiresAt.getTime() - now.getTime() <= EXPIRING_WITHIN_DAYS * DAY ? 'expiring' : 'active';
  }

  isActive(now: Date): boolean {
    return this.state(now) !== 'expired';
  }

  daysLeft(now: Date): number {
    return Math.max(0, Math.ceil((this.props.expiresAt.getTime() - now.getTime()) / DAY));
  }

  /** Admin sets the subscription explicitly. */
  assign(input: { kind: SubscriptionKind; plan: PlanProps | null; expiresAt: Date; note: string; by: string; now: Date }): void {
    if (input.kind === 'paid' && !input.plan) throw DomainError.rule('Для платной подписки выберите тариф');
    this.props = {
      ...this.props,
      kind: input.kind,
      planKey: input.plan?.key ?? null,
      startsAt: input.now,
      expiresAt: input.expiresAt,
      note: input.note,
      updatedBy: input.by,
    };
  }

  /** Paid extension by a plan: counts from the current expiry if still active, otherwise from now. */
  extend(plan: PlanProps, by: string, now: Date, note = ''): void {
    if (!plan.active) throw DomainError.rule('Тариф отключён');
    const from = this.props.expiresAt > now ? this.props.expiresAt : now;
    this.props = {
      ...this.props,
      kind: 'paid',
      planKey: plan.key,
      startsAt: this.props.kind === 'paid' && this.props.expiresAt > now ? this.props.startsAt : now,
      expiresAt: addMonths(from, plan.months),
      note,
      updatedBy: by,
    };
  }

  /**
   * Mirrors the payment provider's subscription. Returns false when nothing changed (webhooks
   * repeat), so no history row is written for duplicates.
   */
  syncFromProvider(input: { kind: SubscriptionKind; planKey: string | null; expiresAt: Date; now: Date }): boolean {
    const p = this.props;
    if (p.kind === input.kind && p.planKey === input.planKey && p.expiresAt.getTime() === input.expiresAt.getTime()) return false;
    const continuing = p.expiresAt > input.now && p.kind === input.kind;
    this.props = {
      ...p,
      kind: input.kind,
      planKey: input.planKey,
      startsAt: continuing ? p.startsAt : input.now,
      expiresAt: input.expiresAt,
      note: 'Stripe',
      updatedBy: null,
    };
    return true;
  }
}
