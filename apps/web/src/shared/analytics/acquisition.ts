/** First-touch attribution: kept on the device until the account is created, then reported once. */

const KEY = 'psynote.acq';
const UTM = ['source', 'medium', 'campaign', 'content', 'term'] as const;

export interface Touch {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  referrerHost?: string;
  landingPath?: string;
  firstSeenAt?: string;
}

/** UTM tags and the external referrer of this page load (empty for internal navigation). */
export function currentTouch(
  location: Pick<Location, 'search' | 'pathname' | 'host'>,
  referrer: string,
): Touch {
  const q = new URLSearchParams(location.search);
  const t: Touch = {};
  for (const k of UTM) {
    const v = q.get(`utm_${k}`)?.trim();
    if (v) t[k] = v.slice(0, 100);
  }
  try {
    const host = referrer ? new URL(referrer).host : '';
    if (host && host !== location.host) t.referrerHost = host.replace(/^www\./, '').slice(0, 255);
  } catch {
    /* not a URL */
  }
  t.landingPath = location.pathname.slice(0, 255);
  return t;
}

export function rememberFirstTouch(storage: Storage, touch: Touch, now: Date): void {
  try {
    if (storage.getItem(KEY)) return;
    storage.setItem(KEY, JSON.stringify({ ...touch, firstSeenAt: now.toISOString() }));
  } catch {
    /* storage disabled */
  }
}

export function firstTouch(storage: Storage): Touch | null {
  try {
    const raw = storage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Touch) : null;
  } catch {
    return null;
  }
}
