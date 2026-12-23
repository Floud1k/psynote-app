import { z } from 'zod';
import { LocalDate, MonthKey } from './common.js';

/* ───────────────────────── Ingestion ───────────────────────── */

/** Closed list of product events: anything else is rejected by the API. */
export const ANALYTICS_EVENTS = [
  /** A new visit began (carries first-touch UTM / referrer when present). */
  'visit.start',
  /** A screen was opened; props.prev / props.msOnPrev describe the screen left. */
  'screen.view',
  /** A tracked control was pressed (props.target is a data-track key or element kind). */
  'ui.click',
  /** Several fast clicks on one spot: something did not react as expected. */
  'ui.rage_click',
  /** A click on something that looks clickable but is not (or is disabled). */
  'ui.dead_click',
  /** A request failed (props.code is the API error code) or the page threw. */
  'ui.error',
  /** A form was submitted with invalid fields (props.fields: field names, never values). */
  'form.invalid',
  /** A feature was used successfully (props.feature). */
  'feature.used',
  /** A search ran (props.area, props.results; never the query). */
  'search.used',
  /** The install (PWA) flow: props.step = shown | accepted | dismissed | installed. */
  'pwa.install',
] as const;
export const AnalyticsEventName = z.enum(ANALYTICS_EVENTS);
export type AnalyticsEventName = z.infer<typeof AnalyticsEventName>;

/** Screen id: a route pattern such as `/clients/:id/*?tab=notes` (no ids, no free text). */
export const AnalyticsScreen = z.string().max(96).regex(/^[\w\-/:.*?=&]*$/, 'Некорректный экран');

const PropKey = z.string().regex(/^[a-zA-Z][\w]{0,31}$/);
const PropValue = z.union([
  z.string().max(100),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(64)).max(12),
]);
/** Small, flat property bag. */
export const AnalyticsProps = z
  .record(PropKey, PropValue)
  .refine((o) => Object.keys(o).length <= 10, 'Слишком много свойств');

export const AnalyticsEventInput = z.object({
  name: AnalyticsEventName,
  /** Client time (ISO); the API clamps it to its own clock. */
  at: z.iso.datetime({ offset: true }),
  screen: AnalyticsScreen.default(''),
  props: AnalyticsProps.default({}),
});
export type AnalyticsEventInput = z.infer<typeof AnalyticsEventInput>;

export const AnalyticsDevice = z.enum(['desktop', 'mobile']);
export const AnalyticsDisplayMode = z.enum(['browser', 'standalone']);

export const TrackBatch = z.object({
  anonId: z.uuid(),
  sessionId: z.uuid(),
  /** Active (visible + interacting) time since the previous batch. */
  activeMs: z.int().min(0).max(30 * 60_000).default(0),
  device: AnalyticsDevice,
  displayMode: AnalyticsDisplayMode,
  lang: z.string().max(8).default(''),
  appVersion: z.string().max(32).default(''),
  events: z.array(AnalyticsEventInput).max(50),
});
export type TrackBatch = z.infer<typeof TrackBatch>;

const UtmValue = z.string().trim().max(100).optional();
/** First-touch attribution, sent once right after registration. */
export const AcquisitionRequest = z.object({
  anonId: z.uuid().optional(),
  firstSeenAt: z.iso.datetime({ offset: true }).optional(),
  source: UtmValue,
  medium: UtmValue,
  campaign: UtmValue,
  content: UtmValue,
  term: UtmValue,
  referrerHost: z.string().trim().max(255).optional(),
  landingPath: z.string().trim().max(255).optional(),
});
export type AcquisitionRequest = z.infer<typeof AcquisitionRequest>;

/* ───────────────────────── Reports ───────────────────────── */

/** Inclusive range of UTC days; defaults to the last 30 days. */
export const AnalyticsRangeQuery = z.object({
  from: LocalDate.optional(),
  to: LocalDate.optional(),
});
export type AnalyticsRangeQuery = z.infer<typeof AnalyticsRangeQuery>;

export interface AnalyticsRange {
  from: string;
  to: string;
}

export interface AnalyticsOverview {
  range: AnalyticsRange;
  totals: {
    /** Users with at least one visit in the range. */
    activeUsers: number;
    newUsers: number;
    /** Devices that visited without being signed in. */
    anonymousVisitors: number;
    sessions: number;
    /** Average active time of one visit. */
    avgSessionMs: number;
    /** Average active time per active user per day they came. */
    avgDailyActiveMs: number;
    sessionsPerUser: number;
    /** Mean daily active users / monthly active users at the end of the range (0..1). */
    stickiness: number;
    wau: number;
    mau: number;
  };
  daily: { date: string; dau: number; sessions: number; activeMs: number; newUsers: number }[];
  devices: { device: string; displayMode: string; sessions: number; users: number }[];
}

export interface FeatureUsageRow {
  feature: string;
  users: number;
  events: number;
  /** Users in the previous period of the same length. */
  prevUsers: number;
  /** users / active users (0..1). */
  share: number;
}

export interface ScreenRow {
  screen: string;
  views: number;
  users: number;
  /** Median time on the screen before moving on. */
  medianMs: number;
  /** Visits that ended on this screen. */
  exits: number;
  exitRate: number;
}

export interface AnalyticsFeatures {
  range: AnalyticsRange;
  activeUsers: number;
  features: FeatureUsageRow[];
  screens: ScreenRow[];
  clicks: { screen: string; target: string; count: number; users: number }[];
}

export interface FrictionRow {
  screen: string;
  target: string;
  count: number;
  users: number;
}

export interface AnalyticsFriction {
  range: AnalyticsRange;
  totals: { rageClicks: number; deadClicks: number; errors: number; invalidForms: number };
  rageClicks: FrictionRow[];
  deadClicks: FrictionRow[];
  /** target = error code. */
  errors: FrictionRow[];
  /** target = form, plus the fields that failed. */
  invalidForms: (FrictionRow & { fields: { field: string; count: number }[] })[];
}

export const FUNNEL_STEPS = ['registered', 'onboarded', 'firstClient', 'firstSession', 'paid'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

export interface AnalyticsFunnel {
  range: AnalyticsRange;
  /** Activation of the users who registered in the range. */
  steps: { step: FunnelStep; users: number; medianHours: number | null }[];
  /** Weekly cohorts by registration week (Monday, UTC); retained[k] = users seen in week k. */
  cohorts: { week: string; size: number; retained: number[] }[];
}

export interface AnalyticsRevenue {
  /** Currency of all amounts (the most used one; other currencies are listed separately). */
  currency: string;
  otherCurrencies: { currency: string; revenue: number }[];
  /** Last 12 calendar months, net of tax and refunds. */
  months: { month: string; revenue: number; refunds: number; payments: number; payers: number; newPayers: number }[];
  mrr: number;
  /** Users whose paid access is active now, without those in the cheap first month. */
  payingUsers: number;
  /** Average monthly revenue per paying user (MRR / paying users). */
  arppu: number;
  /**
   * Share of paid users whose access lapsed in the last 30 days without renewal (0..1); those who
   * leave after the cheap first month only are counted in `introToFull`.
   */
  monthlyChurn: number;
  /** Users who had the free sign-up trial (or a manual one) and of them those who ever had paid access. */
  trialToPaid: { trials: number; converted: number; rate: number };
  /**
   * The cheap first month of the first subscription: users who paid its fee, those still in it,
   * those who then paid the full price; rate = converted / (users - ongoing).
   */
  introToFull: { users: number; ongoing: number; converted: number; rate: number };
  ltv: {
    /** Net revenue so far / users who ever paid. */
    actual: number;
    /** ARPPU / monthly churn (null while churn is 0). */
    predicted: number | null;
    totalRevenue: number;
    payers: number;
  };
  /** Revenue per registration month: how much a cohort has brought so far. */
  cohorts: { month: string; users: number; payers: number; revenue: number; revenuePerUser: number }[];
}

export const ChannelsQuery = AnalyticsRangeQuery.extend({
  by: z.enum(['source', 'campaign']).default('source'),
});
export type ChannelsQuery = z.infer<typeof ChannelsQuery>;

export interface ChannelRow {
  source: string;
  campaign: string | null;
  /** Devices whose visit started from this channel. */
  visitors: number;
  registrations: number;
  /** registrations / visitors (null without visitor data). */
  conversion: number | null;
  payers: number;
  /** Net revenue so far from the users registered in the range. */
  revenue: number;
  spend: number;
  /** spend / payers. */
  cac: number | null;
  /** revenue / spend. */
  roas: number | null;
}

export interface AnalyticsChannels {
  range: AnalyticsRange;
  currency: string;
  rows: ChannelRow[];
}

export const MarketingSpendInput = z.object({
  month: MonthKey,
  source: z.string().trim().min(1, 'Укажите источник').max(100),
  campaign: z.string().trim().max(100).nullish(),
  amountMinor: z.int().min(0).max(1_000_000_000),
  currency: z.string().trim().toUpperCase().length(3),
  note: z.string().trim().max(500).default(''),
});
export type MarketingSpendInput = z.infer<typeof MarketingSpendInput>;

export interface MarketingSpend {
  id: string;
  month: string;
  source: string;
  campaign: string | null;
  amountMinor: number;
  currency: string;
  note: string;
}

export interface UserAnalytics {
  last30: { activeDays: number; activeMs: number; sessions: number };
  lastSeenAt: string | null;
  topFeatures: { feature: string; count: number }[];
  acquisition: {
    source: string | null;
    medium: string | null;
    campaign: string | null;
    referrerHost: string | null;
    landingPath: string | null;
  } | null;
  revenue: { total: number; currency: string | null; payments: number };
}
