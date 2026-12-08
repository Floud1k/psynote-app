export const CLOCK = Symbol('Clock');

export interface LocalNow {
  date: string;
  time: string;
  /** Minutes since local midnight. */
  minutes: number;
}

export interface Clock {
  now(): Date;
  /** Wall-clock date and time in the given IANA time zone. */
  nowIn(timeZone: string): LocalNow;
}

export function localNow(instant: Date, timeZone: string): LocalNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  const time = `${get('hour')}:${get('minute')}`;
  return { date, time, minutes: +get('hour') * 60 + +get('minute') };
}
