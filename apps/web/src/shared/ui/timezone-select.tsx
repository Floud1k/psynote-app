import { useMemo, type ReactNode } from 'react';
import { tx } from '@/shared/i18n';
import { allTimeZones, isValidTimeZone, tzCity, tzOffsetLabel } from '@/shared/lib/timezones';
import { Select } from './select.js';

const SAME = '__same__';

export interface TimezoneSelectProps {
  value: string | null;
  onChange: (tz: string | null) => void;
  /** Adds «Как у меня» (null): a client in the psychologist's own zone. */
  allowSame?: boolean;
  title?: string;
  id?: string;
  className?: string;
  'aria-describedby'?: string | undefined;
}

/** Searchable IANA time-zone picker: "Минск · UTC+3", popular zones first. */
export function TimezoneSelect({
  value,
  onChange,
  allowSame,
  title,
  ...field
}: TimezoneSelectProps): ReactNode {
  const options = useMemo(() => {
    const zones = allTimeZones();
    if (value && isValidTimeZone(value) && !zones.includes(value)) zones.unshift(value);
    const list = zones.map((z) => ({
      value: z,
      label: tzCity(z),
      trailing: tzOffsetLabel(z),
      keywords: z.replace(/_/g, ' '),
    }));
    return allowSame ? [{ value: SAME, label: tx('Как у меня') }, ...list] : list;
  }, [value, allowSame]);

  return (
    <Select
      {...field}
      title={title ?? tx('Часовой пояс')}
      placeholder={allowSame ? tx('Как у меня') : tx('Выберите часовой пояс')}
      value={value ?? (allowSame ? SAME : undefined)}
      onValueChange={(v) => onChange(v === SAME ? null : v)}
      options={options}
      search={{ placeholder: tx('Город или пояс'), empty: tx('Ничего не нашли') }}
    />
  );
}
