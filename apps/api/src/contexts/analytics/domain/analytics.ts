import type { AnalyticsRange } from '@psynote/contracts';
import { addDays, diffDays } from '../../../shared-kernel/domain/local-date.js';

const DAY = 864e5;

/** Raw events are kept this long; sessions and attribution stay with the account. */
export const EVENT_RETENTION_DAYS = 395;

/** Client clocks drift or lie: an event time further than this from ours becomes ours. */
const MAX_CLOCK_SKEW_MS = DAY;

export function clampEventTime(at: string, now: Date): Date {
  const t = Date.parse(at);
  if (Number.isNaN(t) || Math.abs(t - now.getTime()) > MAX_CLOCK_SKEW_MS) return now;
  return new Date(t);
}

export interface ResolvedRange extends AnalyticsRange {
  /** Inclusive start instant (UTC midnight of `from`). */
  start: Date;
  /** Exclusive end instant (UTC midnight after `to`). */
  end: Date;
  days: number;
}

/** Whole UTC days; defaults to the 30 days ending today, at most a year and a bit. */
export function resolveRange(q: { from?: string; to?: string }, now: Date, defaultDays = 30): ResolvedRange {
  const today = now.toISOString().slice(0, 10);
  let to = q.to && q.to < today ? q.to : today;
  let from = q.from ?? addDays(to, -(defaultDays - 1));
  if (from > to) [from, to] = [to, from];
  if (diffDays(to, from) > 400) from = addDays(to, -400);
  const start = new Date(from + 'T00:00:00Z');
  const end = new Date(addDays(to, 1) + 'T00:00:00Z');
  return { from, to, start, end, days: diffDays(to, from) + 1 };
}

/** The period of the same length right before the range (for trends). */
export function previousRange(r: ResolvedRange): ResolvedRange {
  return resolveRange({ from: addDays(r.from, -r.days), to: addDays(r.from, -1) }, r.end);
}

/** Every day of the range, for zero-filled series. */
export function rangeDays(r: { from: string; days: number }): string[] {
  return Array.from({ length: r.days }, (_, i) => addDays(r.from, i));
}

/** Attribution key of a visit or an account: UTM source, else the referring site, else direct. */
export function channelOf(source: string | null | undefined, referrerHost: string | null | undefined): string {
  const s = source?.trim().toLowerCase();
  if (s) return s;
  const r = referrerHost?.trim().toLowerCase().replace(/^www\./, '');
  return r || '(direct)';
}

/** UTM values are compared case-insensitively. */
export const normalizeUtm = (v: string | null | undefined): string | null => {
  const s = v?.trim().toLowerCase();
  return s ? s.slice(0, 100) : null;
};

export const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export interface RevenueInputs {
  /** Monthly recurring revenue, minor units. */
  mrr: number;
  payingUsers: number;
  /** Paid users whose access lapsed in the last 30 days without renewal. */
  churned: number;
  totalRevenue: number;
  payers: number;
}

/**
 * Unit economics: ARPPU = MRR / paying users; churn = lapsed / (paying + lapsed);
 * LTV actual = revenue so far / everyone who paid; LTV predicted = ARPPU / churn.
 */
export function unitEconomics(i: RevenueInputs) {
  const arppu = i.payingUsers > 0 ? i.mrr / i.payingUsers : 0;
  const base = i.payingUsers + i.churned;
  const monthlyChurn = base > 0 ? i.churned / base : 0;
  return {
    arppu: Math.round(arppu),
    monthlyChurn,
    ltv: {
      actual: i.payers > 0 ? Math.round(i.totalRevenue / i.payers) : 0,
      predicted: monthlyChurn > 0 ? Math.round(arppu / monthlyChurn) : null,
      totalRevenue: i.totalRevenue,
      payers: i.payers,
    },
  };
}

/** Median of numbers (null for none). */
export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Requests that are not product features: session plumbing, analytics itself, admin tools. */
const NOT_FEATURES = /^\/(?:api\/)?(?:auth|analytics|admin|billing\/stripe)(?:\/|$)/;

/** `POST /api/clients/:id/notes` → `post /clients/:id/notes`; reads and plumbing are not features. */
export function featureKey(method: string, routePath: string): string | null {
  const m = method.toLowerCase();
  if (!['post', 'put', 'patch', 'delete'].includes(m)) return null;
  if (NOT_FEATURES.test(routePath)) return null;
  const path = routePath.replace(/^\/api(?=\/)/, '').replace(/\/+$/, '');
  return `${m} ${path}`.slice(0, 100);
}
