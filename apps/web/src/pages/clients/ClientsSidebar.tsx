import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useClients } from '@/entities/practice/api';
import { formatMoney } from '@/shared/lib/money';
import { SearchField, Skeleton, cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';

/**
 * Wide screens: the client list stays on the left of an open client card, so the psychologist
 * can go from one client to the next without leaving the page.
 */
export function ClientsSidebar({ activeId }: { activeId: string }): ReactNode {
  const [q, setQ] = useState('');
  const { data, isLoading } = useClients({ status: 'active' });
  const query = q.trim().toLowerCase();
  const list = useMemo(
    () => (data ?? []).filter((c) => !query || c.name.toLowerCase().includes(query)),
    [data, query],
  );

  return (
    <aside
      aria-label={tx('Клиенты')}
      className="bg-paper rounded-card shadow-paper sticky top-0 flex max-h-[calc(100dvh-3rem)] flex-col gap-2 self-start p-2"
    >
      <SearchField
        value={q}
        onChange={setQ}
        placeholder={tx('Найти клиента')}
        label={tx('Поиск клиентов')}
        maxLength={200}
      />
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : (
        <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none]">
          {list.map((c) => {
            const on = c.id === activeId;
            return (
              <li key={c.id}>
                <Link
                  to={`/clients/${c.id}`}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'rounded-well flex items-center gap-2.5 px-2.5 py-2 transition-colors',
                    on ? 'bg-paper-sunk shadow-seg' : 'hover:bg-paper-sunk',
                  )}
                >
                  <span className="bg-cta/12 text-cta grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold">
                    {c.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn('text-control truncate', on && 'font-semibold')}>{c.name}</span>
                    {c.debtMinor > 0 ? (
                      <span className="text-caption text-warn truncate">
                        {tx('Не оплачено')} {formatMoney(c.debtMinor)}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
          {!list.length ? (
            <li className="text-meta text-muted-foreground px-2.5 py-2">{tx('Никого не нашли')}</li>
          ) : null}
        </ul>
      )}
    </aside>
  );
}
