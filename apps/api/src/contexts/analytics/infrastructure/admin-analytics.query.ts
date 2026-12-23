import { Inject, Injectable } from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';
import {
  FUNNEL_STEPS,
  type AnalyticsChannels,
  type AnalyticsFeatures,
  type AnalyticsFriction,
  type AnalyticsFunnel,
  type AnalyticsOverview,
  type AnalyticsRangeQuery,
  type AnalyticsRevenue,
  type ChannelRow,
  type ChannelsQuery,
  type FrictionRow,
  type UserAnalytics,
} from '@psynote/contracts';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { addDays } from '../../../shared-kernel/domain/local-date.js';
import { channelOf, median, previousRange, rangeDays, ratio, resolveRange, unitEconomics, type ResolvedRange } from '../domain/analytics.js';

type Row = Record<string, unknown>;
const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const str = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const TOP = 50;

/**
 * Admin reports over the analytics tables. Only accounts with the `user` role count; anonymous
 * visitors are included where the question is about the public pages (screens, friction, channels).
 */
@Injectable()
export class AdminAnalyticsQuery {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private async rows<T extends Row = Row>(q: SQL): Promise<T[]> {
    return (await this.database.db.execute(q)).rows as T[];
  }

  private range(q: AnalyticsRangeQuery): ResolvedRange {
    return resolveRange(q, this.clock.now());
  }

  /* ───────────── Overview: activity and time in the app ───────────── */

  async overview(q: AnalyticsRangeQuery): Promise<AnalyticsOverview> {
    const r = this.range(q);
    const userSessions = sql`
      select s.* from analytics_sessions s join users u on u.id = s.user_id and u.role = 'user'
      where s.started_at >= ${r.start} and s.started_at < ${r.end}`;

    const [t] = await this.rows(sql`
      with s as (${userSessions})
      select count(distinct user_id) as active_users, count(*) as sessions, coalesce(avg(active_ms), 0) as avg_session_ms,
        (select coalesce(avg(ms), 0) from (select sum(active_ms) as ms from s group by user_id, (started_at at time zone 'UTC')::date) d) as avg_daily_ms
      from s`);
    const [anon] = await this.rows(sql`
      select count(distinct anon_id) as n from analytics_sessions s
      where s.user_id is null and s.started_at >= ${r.start} and s.started_at < ${r.end}
        and not exists (select 1 from analytics_sessions x where x.anon_id = s.anon_id and x.user_id is not null)`);
    const [news] = await this.rows(sql`
      select count(*) as n from users where role = 'user' and created_at >= ${r.start} and created_at < ${r.end}`);
    const active = (days: number) => sql`
      select count(distinct s.user_id) as n from analytics_sessions s join users u on u.id = s.user_id and u.role = 'user'
      where s.started_at >= ${new Date(r.end.getTime() - days * 864e5)} and s.started_at < ${r.end}`;
    const [wau] = await this.rows(active(7));
    const [mau] = await this.rows(active(30));

    const daily = await this.rows(sql`
      with s as (${userSessions})
      select to_char(started_at at time zone 'UTC', 'YYYY-MM-DD') as date, count(distinct user_id) as dau, count(*) as sessions,
        coalesce(sum(active_ms) / nullif(count(distinct user_id), 0), 0) as active_ms
      from s group by 1`);
    const dailyNew = await this.rows(sql`
      select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as date, count(*) as n from users
      where role = 'user' and created_at >= ${r.start} and created_at < ${r.end} group by 1`);
    const byDate = new Map(daily.map((d) => [String(d.date), d]));
    const newByDate = new Map(dailyNew.map((d) => [String(d.date), num(d.n)]));
    const series = rangeDays(r).map((date) => {
      const d = byDate.get(date);
      return { date, dau: num(d?.dau), sessions: num(d?.sessions), activeMs: Math.round(num(d?.active_ms)), newUsers: newByDate.get(date) ?? 0 };
    });

    const devices = await this.rows(sql`
      with s as (${userSessions})
      select device, display_mode, count(*) as sessions, count(distinct user_id) as users from s group by 1, 2 order by 3 desc`);

    const activeUsers = num(t?.active_users);
    const sessions = num(t?.sessions);
    const meanDau = series.reduce((a, d) => a + d.dau, 0) / series.length;
    return {
      range: { from: r.from, to: r.to },
      totals: {
        activeUsers,
        newUsers: num(news?.n),
        anonymousVisitors: num(anon?.n),
        sessions,
        avgSessionMs: Math.round(num(t?.avg_session_ms)),
        avgDailyActiveMs: Math.round(num(t?.avg_daily_ms)),
        sessionsPerUser: activeUsers ? sessions / activeUsers : 0,
        stickiness: num(mau?.n) ? meanDau / num(mau?.n) : 0,
        wau: num(wau?.n),
        mau: num(mau?.n),
      },
      daily: series,
      devices: devices.map((d) => ({ device: String(d.device), displayMode: String(d.display_mode), sessions: num(d.sessions), users: num(d.users) })),
    };
  }

  /* ───────────── Features, screens and clicks ───────────── */

  /** Events of real users and of anonymous visitors (admins never reach the table). */
  private events(r: ResolvedRange, name: string, signedInOnly = false): SQL {
    return sql`
      select e.* from analytics_events e left join users u on u.id = e.user_id
      where e.name = ${name} and e.at >= ${r.start} and e.at < ${r.end}
        and ${signedInOnly ? sql`u.role = 'user'` : sql`(e.user_id is null or u.role = 'user')`}`;
  }

  async features(q: AnalyticsRangeQuery): Promise<AnalyticsFeatures> {
    const r = this.range(q);
    const prev = previousRange(r);
    const [act] = await this.rows(sql`
      select count(distinct s.user_id) as n from analytics_sessions s join users u on u.id = s.user_id and u.role = 'user'
      where s.started_at >= ${r.start} and s.started_at < ${r.end}`);
    const activeUsers = num(act?.n);

    const usage = (range: ResolvedRange) =>
      this.rows(sql`
        with e as (${this.events(range, 'feature.used', true)})
        select props->>'feature' as feature, count(distinct user_id) as users, count(*) as events from e
        where props ? 'feature' group by 1`);
    const [cur, before] = await Promise.all([usage(r), usage(prev)]);
    const prevUsers = new Map(before.map((f) => [String(f.feature), num(f.users)]));
    const names = new Set([...cur.map((f) => String(f.feature)), ...prevUsers.keys()]);
    const curBy = new Map(cur.map((f) => [String(f.feature), f]));
    const features = [...names]
      .map((feature) => {
        const f = curBy.get(feature);
        const users = num(f?.users);
        return { feature, users, events: num(f?.events), prevUsers: prevUsers.get(feature) ?? 0, share: activeUsers ? users / activeUsers : 0 };
      })
      .sort((a, b) => b.users - a.users || b.events - a.events);

    const views = await this.rows(sql`
      with e as (${this.events(r, 'screen.view')})
      select screen, count(*) as views, count(distinct coalesce(user_id, anon_id)) as users from e group by 1`);
    const dwell = await this.rows(sql`
      with e as (${this.events(r, 'screen.view')})
      select props->>'prev' as screen,
        percentile_cont(0.5) within group (order by (props->>'msOnPrev')::numeric) as median_ms
      from e where props ? 'prev' and jsonb_typeof(props->'msOnPrev') = 'number' group by 1`);
    const exits = await this.rows(sql`
      select s.exit_screen as screen, count(*) as n from analytics_sessions s left join users u on u.id = s.user_id
      where s.started_at >= ${r.start} and s.started_at < ${r.end} and s.exit_screen is not null
        and (s.user_id is null or u.role = 'user')
      group by 1`);
    const dwellBy = new Map(dwell.map((d) => [String(d.screen), num(d.median_ms)]));
    const exitBy = new Map(exits.map((d) => [String(d.screen), num(d.n)]));
    const screens = views
      .map((v) => {
        const screen = String(v.screen);
        const n = num(v.views);
        const ex = exitBy.get(screen) ?? 0;
        return { screen, views: n, users: num(v.users), medianMs: Math.round(dwellBy.get(screen) ?? 0), exits: ex, exitRate: n ? ex / n : 0 };
      })
      .sort((a, b) => b.views - a.views);

    const clicks = await this.rows(sql`
      with e as (${this.events(r, 'ui.click')})
      select screen, props->>'target' as target, count(*) as n, count(distinct coalesce(user_id, anon_id)) as users
      from e where props ? 'target' group by 1, 2 order by 3 desc limit ${TOP * 2}`);

    return {
      range: { from: r.from, to: r.to },
      activeUsers,
      features,
      screens,
      clicks: clicks.map((c) => ({ screen: String(c.screen), target: String(c.target), count: num(c.n), users: num(c.users) })),
    };
  }

  /* ───────────── Friction: where people get stuck ───────────── */

  private async friction(r: ResolvedRange, name: string, key: string): Promise<FrictionRow[]> {
    const rows = await this.rows(sql`
      with e as (${this.events(r, name)})
      select screen, coalesce(props->>${key}, '') as target, count(*) as n, count(distinct coalesce(user_id, anon_id)) as users
      from e group by 1, 2 order by 3 desc limit ${TOP}`);
    return rows.map((x) => ({ screen: String(x.screen), target: String(x.target), count: num(x.n), users: num(x.users) }));
  }

  async frictionReport(q: AnalyticsRangeQuery): Promise<AnalyticsFriction> {
    const r = this.range(q);
    const [rageClicks, deadClicks, errors, forms] = await Promise.all([
      this.friction(r, 'ui.rage_click', 'target'),
      this.friction(r, 'ui.dead_click', 'target'),
      this.friction(r, 'ui.error', 'code'),
      this.friction(r, 'form.invalid', 'form'),
    ]);
    const fields = await this.rows(sql`
      with e as (${this.events(r, 'form.invalid')})
      select e.screen, coalesce(e.props->>'form', '') as form, f.field, count(*) as n
      from e cross join lateral jsonb_array_elements_text(case when jsonb_typeof(e.props->'fields') = 'array' then e.props->'fields' else '[]'::jsonb end) as f(field)
      group by 1, 2, 3 order by 4 desc`);
    const [totals] = await this.rows(sql`
      select
        count(*) filter (where e.name = 'ui.rage_click') as rage,
        count(*) filter (where e.name = 'ui.dead_click') as dead,
        count(*) filter (where e.name = 'ui.error') as errors,
        count(*) filter (where e.name = 'form.invalid') as forms
      from analytics_events e left join users u on u.id = e.user_id
      where e.at >= ${r.start} and e.at < ${r.end} and (e.user_id is null or u.role = 'user')
        and e.name in ('ui.rage_click', 'ui.dead_click', 'ui.error', 'form.invalid')`);
    return {
      range: { from: r.from, to: r.to },
      totals: { rageClicks: num(totals?.rage), deadClicks: num(totals?.dead), errors: num(totals?.errors), invalidForms: num(totals?.forms) },
      rageClicks,
      deadClicks,
      errors,
      invalidForms: forms.map((f) => ({
        ...f,
        fields: fields
          .filter((x) => String(x.screen) === f.screen && String(x.form) === f.target)
          .map((x) => ({ field: String(x.field), count: num(x.n) })),
      })),
    };
  }

  /* ───────────── Activation funnel and retention ───────────── */

  async funnel(q: AnalyticsRangeQuery): Promise<AnalyticsFunnel> {
    const r = this.range(q);
    const users = await this.rows(sql`
      select u.id, u.created_at,
        st.onboarded_at,
        (select min(c.created_at) from clients c where c.owner_id = u.id) as first_client,
        (select min(se.created_at) from sessions se where se.owner_id = u.id) as first_session,
        least(
          (select min(p.paid_at) from payments p where p.user_id = u.id and p.kind = 'subscription'),
          (select min(h.created_at) from subscription_history h where h.user_id = u.id and h.kind = 'paid')
        ) as paid
      from users u left join user_settings st on st.user_id = u.id
      where u.role = 'user' and u.created_at >= ${r.start} and u.created_at < ${r.end}`);
    const column: Record<(typeof FUNNEL_STEPS)[number], string> = {
      registered: 'created_at',
      onboarded: 'onboarded_at',
      firstClient: 'first_client',
      firstSession: 'first_session',
      paid: 'paid',
    };
    const steps = FUNNEL_STEPS.map((step) => {
      const hours = users
        .filter((u) => u[column[step]])
        .map((u) => (new Date(u[column[step]] as string).getTime() - new Date(u.created_at as string).getTime()) / 3600_000);
      const m = step === 'registered' ? null : median(hours);
      return { step, users: hours.length, medianHours: m === null ? null : Math.round(m * 10) / 10 };
    });

    // 12 registration weeks ending with the range; week k = the k-th week after sign-up.
    const lastMonday = mondayOf(r.to);
    const first = addDays(lastMonday, -7 * 11);
    const start = new Date(first + 'T00:00:00Z');
    const cohortRows = await this.rows(sql`
      with c as (
        select id, date_trunc('week', created_at at time zone 'UTC') as w from users
        where role = 'user' and created_at >= ${start} and created_at < ${r.end}
      ), a as (
        select distinct user_id, date_trunc('week', started_at at time zone 'UTC') as w from analytics_sessions
        where user_id is not null and started_at >= ${start} and started_at < ${r.end}
      )
      select to_char(c.w, 'YYYY-MM-DD') as week, c.id as user_id,
        round(extract(epoch from a.w - c.w) / 604800)::int as k
      from c left join a on a.user_id = c.id and a.w >= c.w`);
    const cohorts = Array.from({ length: 12 }, (_, i) => {
      const week = addDays(first, 7 * i);
      const rows = cohortRows.filter((x) => x.week === week);
      const retained = Array.from(
        { length: 12 - i },
        (_, k) => new Set(rows.filter((x) => x.k !== null && num(x.k) === k).map((x) => x.user_id)).size,
      );
      return { week, size: new Set(rows.map((x) => x.user_id)).size, retained };
    });
    return { range: { from: r.from, to: r.to }, steps, cohorts };
  }

  /* ───────────── Money: revenue, MRR, churn, LTV ───────────── */

  private async mainCurrency(): Promise<string> {
    const [c] = await this.rows(sql`select currency from payments group by 1 order by count(*) desc limit 1`);
    if (c) return String(c.currency);
    const [p] = await this.rows(sql`select currency from plans where active order by sort limit 1`);
    return str(p?.currency) ?? 'EUR';
  }

  async revenue(): Promise<AnalyticsRevenue> {
    const now = this.clock.now();
    const currency = await this.mainCurrency();
    const thisMonth = now.toISOString().slice(0, 7);
    const months = Array.from({ length: 12 }, (_, i) => shiftMonth(thisMonth, i - 11));
    const since = new Date(months[0] + '-01T00:00:00Z');

    const monthly = await this.rows(sql`
      select to_char(paid_at at time zone 'UTC', 'YYYY-MM') as month, sum(amount_minor - refunded_minor) as revenue,
        sum(refunded_minor) as refunds, count(*) as payments, count(distinct user_id) as payers
      from payments where currency = ${currency} and paid_at >= ${since} group by 1`);
    const newPayers = await this.rows(sql`
      select to_char(first_paid at time zone 'UTC', 'YYYY-MM') as month, count(*) as n from (
        select user_id, min(paid_at) as first_paid from payments where user_id is not null and currency = ${currency} group by 1
      ) f where first_paid >= ${since} group by 1`);
    const mBy = new Map(monthly.map((m) => [String(m.month), m]));
    const npBy = new Map(newPayers.map((m) => [String(m.month), num(m.n)]));

    // Paid access includes the cheap first month (Stripe `trialing`): it is no recurring revenue yet,
    // so it stays out of MRR and paying users, and leaving after it is the first month's
    // conversion below, not churn.
    const [subs] = await this.rows(sql`
      with s as (
        select s.expires_at, p.price_minor, p.months, coalesce(b.status = 'trialing', false) as intro,
          exists (select 1 from payments x where x.user_id = s.user_id and x.kind = 'trial')
            and not exists (select 1 from payments x where x.user_id = s.user_id and x.kind = 'subscription') as intro_only
        from subscriptions s join users u on u.id = s.user_id and u.role = 'user'
        left join plans p on p.key = s.plan_key and p.currency = ${currency}
        left join billing_accounts b on b.user_id = s.user_id
        where s.kind = 'paid'
      )
      select coalesce(sum(price_minor::numeric / greatest(months, 1)) filter (where expires_at > ${now} and not intro), 0) as mrr,
        count(*) filter (where expires_at > ${now} and not intro) as paying,
        count(*) filter (where expires_at <= ${now} and expires_at > ${new Date(now.getTime() - 30 * 864e5)} and not intro_only) as churned
      from s`);
    const [totals] = await this.rows(sql`
      select coalesce(sum(amount_minor - refunded_minor), 0) as revenue, count(distinct user_id) as payers
      from payments where currency = ${currency}`);
    const [trial] = await this.rows(sql`
      select count(distinct h.user_id) as trials,
        count(distinct h.user_id) filter (where exists (
          select 1 from subscription_history x where x.user_id = h.user_id and x.kind = 'paid')) as converted
      from subscription_history h join users u on u.id = h.user_id and u.role = 'user' where h.kind = 'trial'`);
    // The first month (payment kind 'trial': the one-time fee) and whether a full-price invoice followed.
    const [intro] = await this.rows(sql`
      select count(*) as users,
        count(*) filter (where i.full_at is null and b.status = 'trialing') as ongoing,
        count(*) filter (where i.full_at is not null) as converted
      from (
        select f.user_id, (select min(x.paid_at) from payments x
          where x.user_id = f.user_id and x.kind = 'subscription' and x.paid_at >= f.first_at) as full_at
        from (select user_id, min(paid_at) as first_at from payments where kind = 'trial' and user_id is not null group by 1) f
      ) i join users u on u.id = i.user_id and u.role = 'user'
      left join billing_accounts b on b.user_id = i.user_id`);
    const others = await this.rows(sql`
      select currency, sum(amount_minor - refunded_minor) as revenue from payments where currency <> ${currency} group by 1`);
    const cohorts = await this.rows(sql`
      select to_char(u.created_at at time zone 'UTC', 'YYYY-MM') as month, count(distinct u.id) as users,
        count(distinct p.user_id) as payers, coalesce(sum(p.amount_minor - p.refunded_minor), 0) as revenue
      from users u left join payments p on p.user_id = u.id and p.currency = ${currency}
      where u.role = 'user' and u.created_at >= ${since} group by 1`);
    const cBy = new Map(cohorts.map((c) => [String(c.month), c]));

    const mrr = Math.round(num(subs?.mrr));
    const payingUsers = num(subs?.paying);
    const econ = unitEconomics({
      mrr,
      payingUsers,
      churned: num(subs?.churned),
      totalRevenue: num(totals?.revenue),
      payers: num(totals?.payers),
    });
    const trials = num(trial?.trials);
    const converted = num(trial?.converted);
    const introUsers = num(intro?.users);
    const introOngoing = num(intro?.ongoing);
    const introConverted = num(intro?.converted);
    const introDecided = introUsers - introOngoing;
    return {
      currency,
      otherCurrencies: others.map((o) => ({ currency: String(o.currency), revenue: num(o.revenue) })),
      months: months.map((month) => {
        const m = mBy.get(month);
        return { month, revenue: num(m?.revenue), refunds: num(m?.refunds), payments: num(m?.payments), payers: num(m?.payers), newPayers: npBy.get(month) ?? 0 };
      }),
      mrr,
      payingUsers,
      arppu: econ.arppu,
      monthlyChurn: econ.monthlyChurn,
      trialToPaid: { trials, converted, rate: trials ? converted / trials : 0 },
      introToFull: {
        users: introUsers,
        ongoing: introOngoing,
        converted: introConverted,
        rate: introDecided > 0 ? introConverted / introDecided : 0,
      },
      ltv: econ.ltv,
      cohorts: months.map((month) => {
        const c = cBy.get(month);
        const n = num(c?.users);
        return { month, users: n, payers: num(c?.payers), revenue: num(c?.revenue), revenuePerUser: n ? Math.round(num(c?.revenue) / n) : 0 };
      }),
    };
  }

  /* ───────────── Channels: UTM, CAC, ROAS ───────────── */

  async channels(q: ChannelsQuery): Promise<AnalyticsChannels> {
    const r = this.range(q);
    const currency = await this.mainCurrency();
    const byCampaign = q.by === 'campaign';
    const rows = new Map<string, ChannelRow>();
    const row = (source: string, campaign: string | null): ChannelRow => {
      const c = byCampaign ? campaign : null;
      const k = `${source}\u0000${c ?? ''}`;
      let x = rows.get(k);
      if (!x) {
        x = { source, campaign: c, visitors: 0, registrations: 0, conversion: null, payers: 0, revenue: 0, spend: 0, cac: null, roas: null };
        rows.set(k, x);
      }
      return x;
    };

    // Visitors: devices whose visit started from the channel.
    const visits = await this.rows(sql`
      select lower(props->>'source') as source, lower(props->>'referrer') as referrer, lower(props->>'campaign') as campaign,
        count(distinct anon_id) as n
      from analytics_events e left join users u on u.id = e.user_id
      where e.name = 'visit.start' and e.at >= ${r.start} and e.at < ${r.end} and (e.user_id is null or u.role = 'user')
      group by 1, 2, 3`);
    for (const v of visits) row(channelOf(str(v.source), str(v.referrer)), str(v.campaign)).visitors += num(v.n);

    // Accounts registered in the range, with everything they have paid so far.
    const regs = await this.rows(sql`
      select a.utm_source as source, a.referrer_host as referrer, a.utm_campaign as campaign, a.user_id is null as unknown,
        count(*) as registrations,
        count(*) filter (where exists (select 1 from payments p where p.user_id = u.id and p.currency = ${currency})) as payers,
        coalesce(sum((select sum(p.amount_minor - p.refunded_minor) from payments p where p.user_id = u.id and p.currency = ${currency})), 0) as revenue
      from users u left join user_acquisition a on a.user_id = u.id
      where u.role = 'user' and u.created_at >= ${r.start} and u.created_at < ${r.end}
      group by 1, 2, 3, 4`);
    for (const g of regs) {
      const x = row(g.unknown ? '(unknown)' : channelOf(str(g.source), str(g.referrer)), str(g.campaign));
      x.registrations += num(g.registrations);
      x.payers += num(g.payers);
      x.revenue += num(g.revenue);
    }

    // Spend of the months the range touches.
    const spend = await this.rows(sql`
      select lower(source) as source, lower(campaign) as campaign, sum(amount_minor) as amount from marketing_spend
      where currency = ${currency} and month >= ${r.from.slice(0, 7) + '-01'} and month <= ${r.to}
      group by 1, 2`);
    for (const s of spend) row(String(s.source), str(s.campaign)).spend += num(s.amount);

    for (const x of rows.values()) {
      x.conversion = x.visitors ? x.registrations / x.visitors : null;
      x.cac = x.spend ? ratio(x.spend, x.payers) : null;
      x.roas = ratio(x.revenue, x.spend);
    }
    return {
      range: { from: r.from, to: r.to },
      currency,
      rows: [...rows.values()].sort((a, b) => b.registrations - a.registrations || b.visitors - a.visitors),
    };
  }

  /* ───────────── One user ───────────── */

  async user(userId: string): Promise<UserAnalytics> {
    const now = this.clock.now();
    const since = new Date(now.getTime() - 30 * 864e5);
    const [act] = await this.rows(sql`
      select count(distinct (started_at at time zone 'UTC')::date) as days, coalesce(sum(active_ms), 0) as ms, count(*) as sessions
      from analytics_sessions where user_id = ${userId} and started_at >= ${since}`);
    const [seen] = await this.rows(sql`select max(last_seen_at) as at from analytics_sessions where user_id = ${userId}`);
    const top = await this.rows(sql`
      select props->>'feature' as feature, count(*) as n from analytics_events
      where user_id = ${userId} and name = 'feature.used' and at >= ${since} group by 1 order by 2 desc limit 8`);
    const [acq] = await this.rows(sql`select * from user_acquisition where user_id = ${userId}`);
    const [rev] = await this.rows(sql`
      select coalesce(sum(amount_minor - refunded_minor), 0) as total, count(*) as n, min(currency) as currency
      from payments where user_id = ${userId}`);
    const lastSeen = seen?.at ? new Date(seen.at as string).toISOString() : null;
    return {
      last30: { activeDays: num(act?.days), activeMs: num(act?.ms), sessions: num(act?.sessions) },
      lastSeenAt: lastSeen,
      topFeatures: top.map((t) => ({ feature: String(t.feature), count: num(t.n) })),
      acquisition: acq
        ? {
            source: str(acq.utm_source),
            medium: str(acq.utm_medium),
            campaign: str(acq.utm_campaign),
            referrerHost: str(acq.referrer_host),
            landingPath: str(acq.landing_path),
          }
        : null,
      revenue: { total: num(rev?.total), currency: str(rev?.currency), payments: num(rev?.n) },
    };
  }
}

function mondayOf(d: string): string {
  const day = new Date(d + 'T00:00:00Z').getUTCDay();
  return addDays(d, -((day + 6) % 7));
}

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}
