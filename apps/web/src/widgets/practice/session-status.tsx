import type { ReactNode } from 'react';
import { ClientLocalTime } from './client-time';
import { Link } from 'react-router';
import { Repeat } from 'lucide-react';
import { type SessionView } from '@psynote/contracts';
import { PAYMENT_METHOD_LABEL } from '@/shared/lib/labels';
import { formatMoney } from '@/shared/lib/money';
import { Pill } from '@/shared/ui-ext';
import { cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';

/** Status of a session as the psychologist reads it (legacy chip logic). */
export function sessionStatus(s: Pick<SessionView, 'status' | 'timing' | 'paid' | 'packageId'>): {
  label: string;
  tone: StatusTone;
} {
  if (s.status === 'cancelled') return { label: tx('Отменена'), tone: 'neutral' };
  if (s.status === 'no_show') return { label: tx('Не пришёл'), tone: 'danger' };
  if (s.timing === 'now') return { label: tx('Идёт сейчас'), tone: 'primary' };
  if (s.timing === 'done') {
    if (s.packageId) return { label: tx('По абонементу'), tone: 'success' };
    return s.paid
      ? { label: tx('Оплачено'), tone: 'success' }
      : { label: tx('Ждём оплаты'), tone: 'warning' };
  }
  return s.paid ? { label: tx('Предоплата'), tone: 'info' } : { label: tx('Запланирована'), tone: 'neutral' };
}

export function StatusPill({
  s,
}: {
  s: Pick<SessionView, 'status' | 'timing' | 'paid' | 'packageId'>;
}): ReactNode {
  const st = sessionStatus(s);
  return <Pill tone={st.tone}>{st.label}</Pill>;
}

/** One session line: time, client, price, status; links to the session card. */
export function SessionRow({
  s,
  showDate,
  showClient = true,
  action,
}: {
  s: SessionView;
  showDate?: string;
  showClient?: boolean;
  action?: ReactNode;
}): ReactNode {
  return (
    <li className="flex items-center gap-3">
      <Link
        to={`/sessions/${s.id}`}
        className={cn(
          'hover:bg-paper-sunk rounded-well -mx-2 flex min-w-0 flex-1 items-center gap-3 px-2 py-2 transition-colors',
          s.status === 'cancelled' && 'opacity-60',
        )}
      >
        <span className="text-item w-14 shrink-0 font-semibold tabular-nums">{s.time}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-item truncate font-medium">
            {showClient ? s.clientName : (s.serviceName ?? tx('Сессия'))}
            {s.recurring ? (
              <Repeat
                className="text-muted-foreground ml-1.5 inline size-3.5"
                aria-label={tx('Еженедельно')}
              />
            ) : null}
          </span>
          <span className="text-caption text-muted-foreground truncate">
            {showDate ? `${showDate} · ` : ''}
            {s.durationMin} {tx('мин ·')} {formatMoney(s.priceMinor)} ·{' '}
            {PAYMENT_METHOD_LABEL[s.paymentMethod]}
            {s.mode === 'offline' ? tx(' · очно') : ''}
          </span>
          <ClientLocalTime date={s.date} time={s.time} clientTz={s.clientTimezone} />
        </span>
        <StatusPill s={s} />
      </Link>
      {action}
    </li>
  );
}
