import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Card, Segmented, Skeleton } from '@/shared/ui';
import type { AnalyticsRangeParams } from '@/entities/admin/api';
import { tx } from '@/shared/i18n';

const PERIODS = ['7', '30', '90', '365'] as const;
type Period = (typeof PERIODS)[number];

/** Period of the reports, kept in the URL (`?days=30`). */
export function usePeriod(): { days: Period; range: AnalyticsRangeParams; setDays: (d: Period) => void } {
  const [params, setParams] = useSearchParams();
  const raw = params.get('days');
  const days = (PERIODS as readonly string[]).includes(raw ?? '') ? (raw as Period) : '30';
  const today = new Date();
  const from = new Date(today.getTime() - (Number(days) - 1) * 864e5).toISOString().slice(0, 10);
  return {
    days,
    range: { from, to: today.toISOString().slice(0, 10) },
    setDays: (d) =>
      setParams(
        (p) => {
          const next = new URLSearchParams(p);
          next.set('days', d);
          return next;
        },
        { replace: true },
      ),
  };
}

export function PeriodPicker(): ReactNode {
  const { days, setDays } = usePeriod();
  return (
    <Segmented
      kind="radio"
      size="sm"
      label={tx('Период')}
      value={days}
      onChange={setDays}
      options={[
        { value: '7', label: tx('7 дней') },
        { value: '30', label: tx('30 дней') },
        { value: '90', label: tx('90 дней') },
        { value: '365', label: tx('Год') },
      ]}
    />
  );
}

export function Section({
  title,
  hint,
  children,
  actions,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  actions?: ReactNode;
}): ReactNode {
  return (
    <Card className="flex flex-col gap-3 p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-item font-semibold">{title}</h2>
          {hint ? <p className="text-meta text-muted-foreground">{hint}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </Card>
  );
}

export function Loading(): ReactNode {
  return <Skeleton className="rounded-card h-96" />;
}

/** Trend vs the previous period: ▲ 12% / ▼ 5%. */
export function Trend({ now, before }: { now: number; before: number }): ReactNode {
  if (!before) return now ? <span className="text-win text-caption">{tx('новое')}</span> : null;
  const d = (now - before) / before;
  if (Math.abs(d) < 0.005) return <span className="text-muted-foreground text-caption">0%</span>;
  return (
    <span className={d > 0 ? 'text-win text-caption tabular-nums' : 'text-bad text-caption tabular-nums'}>
      {d > 0 ? '▲' : '▼'} {Math.round(Math.abs(d) * 100)}%
    </span>
  );
}

/** Daily series as compact bars with sparse date labels. */
export function DailyBars({
  data,
  format = String,
  label,
}: {
  data: { date: string; value: number }[];
  format?: (v: number) => string;
  label: string;
}): ReactNode {
  const max = Math.max(1, ...data.map((d) => d.value));
  const every = Math.max(1, Math.ceil(data.length / 10));
  return (
    <ul aria-label={label} className="flex h-40 items-end gap-px">
      {data.map((d, i) => (
        <li
          key={d.date}
          className="flex h-full min-w-0 flex-1 flex-col justify-end"
          title={`${d.date}: ${format(d.value)}`}
        >
          <span
            className="bg-cta/80 block rounded-t-sm"
            style={{ height: `${(d.value / max) * 85}%`, minHeight: d.value ? 2 : 0 }}
          />
          <span className="text-caption text-muted-foreground mt-1 h-4 text-center tabular-nums">
            {i % every === 0 ? `${d.date.slice(8, 10)}.${d.date.slice(5, 7)}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}
