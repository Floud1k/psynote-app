import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import { useSettings } from '@/entities/settings/api';
import { tx } from '@/shared/i18n';
import { convertWallTime, tzCity } from '@/shared/lib/timezones';
import { cn } from '@/shared/ui';

/**
 * "у клиента 16:00 (Москва)" when the client lives in another time zone; null otherwise.
 * A day shift is marked ("16:00, +1 д").
 */
export function clientTimeNote(
  date: string,
  time: string,
  ownerTz: string | undefined,
  clientTz: string | null | undefined,
): string | null {
  if (!ownerTz || !clientTz || ownerTz === clientTz) return null;
  const c = convertWallTime(date, time, ownerTz, clientTz);
  if (c.time === time && c.date === date) return null;
  const shift = c.date > date ? ' (+1)' : c.date < date ? ' (−1)' : '';
  return tx('у клиента {{time}} ({{city}})', { time: `${c.time}${shift}`, city: tzCity(clientTz) });
}

/** Inline badge with the client's local time for a session. */
export function ClientLocalTime({
  date,
  time,
  clientTz,
  className,
}: {
  date: string;
  time: string;
  clientTz: string | null | undefined;
  className?: string;
}): ReactNode {
  const { data: settings } = useSettings();
  const note = clientTimeNote(date, time, settings?.timezone, clientTz);
  if (!note) return null;
  return (
    <span className={cn('text-caption text-muted-foreground whitespace-nowrap', className)}>{note}</span>
  );
}

/** Reminder for the psychologist as the controller of their clients' data. */
export function ConsentHint({ className }: { className?: string }): ReactNode {
  return (
    <p className={cn('text-caption text-muted-foreground flex items-start gap-1.5', className)}>
      <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>
        {tx('Получите у клиента информированное согласие на обработку его данных.')}{' '}
        <Link to="/privacy#clients" target="_blank" className="text-cta hover:underline">
          {tx('Подробнее')}
        </Link>
      </span>
    </p>
  );
}
