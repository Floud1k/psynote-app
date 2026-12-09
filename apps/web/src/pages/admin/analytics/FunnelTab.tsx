import type { ReactNode } from 'react';
import { useAnalyticsFunnel } from '@/entities/admin/api';
import { FUNNEL_LABELS, pct } from '@/entities/admin/analytics-labels';
import { cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';
import { Loading, Section, usePeriod } from './common';

const hours = (h: number | null) =>
  h === null ? '' : h < 48 ? `${h} ${tx('ч')}` : `${Math.round(h / 24)} ${tx('дн.')}`;

export default function FunnelTab(): ReactNode {
  const { range } = usePeriod();
  const { data } = useAnalyticsFunnel(range);
  if (!data) return <Loading />;
  const top = data.steps[0]?.users ?? 0;
  return (
    <>
      <Section
        title={tx('Активация')}
        hint={tx(
          'Пользователи, зарегистрированные за период: до какого шага дошли и сколько времени (медиана) прошло от регистрации.',
        )}
      >
        <ol className="flex flex-col gap-2.5">
          {data.steps.map((s, i) => {
            const prev = i ? data.steps[i - 1]!.users : s.users;
            return (
              <li key={s.step} className="flex flex-col gap-1">
                <div className="text-meta flex flex-wrap justify-between gap-2">
                  <span className="font-medium">{FUNNEL_LABELS[s.step] ?? s.step}</span>
                  <span className="text-muted-foreground tabular-nums">
                    <b className="text-ink">{s.users}</b> · {pct(top ? s.users / top : 0)}
                    {i ? ` · ${tx('с прошлого шага')} ${pct(prev ? s.users / prev : 0)}` : ''}
                    {s.medianHours !== null ? ` · ${hours(s.medianHours)}` : ''}
                  </span>
                </div>
                <span className="bg-paper-sunk h-3 overflow-hidden rounded-full">
                  <span
                    className="bg-cta block h-full rounded-full"
                    style={{ width: `${top ? (s.users / top) * 100 : 0}%` }}
                  />
                </span>
              </li>
            );
          })}
        </ol>
      </Section>
      <Section
        title={tx('Удержание по неделям')}
        hint={tx(
          'Строка — неделя регистрации, столбец — сколько недель спустя человек заходил в приложение (доля от когорты).',
        )}
      >
        <div className="overflow-x-auto">
          <table className="text-caption w-full border-separate border-spacing-0.5 tabular-nums">
            <thead>
              <tr>
                <th className="text-muted-foreground px-2 text-left font-medium">{tx('Неделя')}</th>
                <th className="text-muted-foreground px-2 text-right font-medium">{tx('Людей')}</th>
                {Array.from({ length: 12 }, (_, k) => (
                  <th key={k} className="text-muted-foreground px-1 text-center font-medium">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.cohorts.map((c) => (
                <tr key={c.week}>
                  <td className="px-2 whitespace-nowrap">{`${c.week.slice(8, 10)}.${c.week.slice(5, 7)}`}</td>
                  <td className="px-2 text-right">{c.size}</td>
                  {Array.from({ length: 12 }, (_, k) => {
                    const n = c.retained[k];
                    if (n === undefined) return <td key={k} />;
                    const share = c.size ? n / c.size : 0;
                    return (
                      <td
                        key={k}
                        title={`${n} / ${c.size}`}
                        className={cn('rounded px-1 py-1 text-center', share > 0.5 && 'text-white')}
                        style={{
                          background: c.size
                            ? `color-mix(in oklab, var(--color-cta) ${Math.round(share * 100)}%, transparent)`
                            : undefined,
                        }}
                      >
                        {c.size ? Math.round(share * 100) : ''}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
