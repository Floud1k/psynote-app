import type { OfferPlan } from '@psynote/contracts';

type PlanPrice = Pick<OfferPlan, 'months' | 'priceMinor' | 'currency'>;

const perMonth = (p: PlanPrice) => p.priceMinor / Math.max(1, p.months);

/**
 * How much cheaper per month a plan is than the dearest plan in the same currency (usually the
 * monthly one), in whole percent; 0 when it is not cheaper or there is nothing to compare with.
 */
export function planSaving(plan: PlanPrice, plans: readonly PlanPrice[]): number {
  const base = plans
    .filter((p) => p.currency === plan.currency)
    .reduce((max, p) => Math.max(max, perMonth(p)), 0);
  if (!base || plan.months <= 1) return 0;
  const pct = Math.round((1 - perMonth(plan) / base) * 100);
  return pct >= 1 ? pct : 0;
}

/** The plan's price spread over its months, in minor units (for "≈ 12 € в месяц"). */
export function monthlyMinor(plan: PlanPrice): number {
  return Math.round(perMonth(plan));
}
