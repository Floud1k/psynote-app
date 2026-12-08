import type { AdminUserListQuery, SubscriptionState, SubscriptionView } from '@psynote/contracts';
import type { Tone } from '@/shared/data-ui/tones';
import { tx } from '@/shared/i18n';

/* ───── subscriptions ───── */

export const SUBSCRIPTION_LABEL: Record<SubscriptionState, string> = {
  trial: tx('Пробный'),
  active: tx('Активна'),
  expiring: tx('Заканчивается'),
  expired: tx('Истекла'),
};

export function subscriptionTone(state: SubscriptionState | null | undefined): Tone {
  switch (state) {
    case 'active':
      return 'success';
    case 'trial':
      return 'info';
    case 'expiring':
      return 'warning';
    case 'expired':
      return 'danger';
    default:
      return 'neutral';
  }
}

/** "Пробный · 5 дн." / "Истекла" / "Нет подписки". */
export function subscriptionText(sub: SubscriptionView | null | undefined): string {
  if (!sub) return tx('Нет подписки');
  const label = SUBSCRIPTION_LABEL[sub.state];
  return sub.state === 'expired' ? label : tx('{{v0}} · {{v1}} дн.', { v0: label, v1: sub.daysLeft });
}

/* ───── users list filters ───── */

export interface UserFilters {
  q: string;
  role: '' | 'user' | 'admin';
  status: '' | 'active' | 'blocked';
  subscription: '' | SubscriptionState;
}

export const EMPTY_USER_FILTERS: UserFilters = { q: '', role: '', status: '', subscription: '' };

/** Filters + paging → query params for GET /admin/users (empty values omitted). */
export function usersQuery(
  f: UserFilters,
  page: number,
  pageSize: number,
  sort: AdminUserListQuery['sort'],
): Record<string, string | number> {
  const out: Record<string, string | number> = { page, pageSize, sort };
  if (f.q.trim()) out.q = f.q.trim();
  if (f.role) out.role = f.role;
  if (f.status) out.status = f.status;
  if (f.subscription) out.subscription = f.subscription;
  return out;
}

export function activeFilterCount(f: UserFilters): number {
  return [f.q.trim(), f.role, f.status, f.subscription].filter(Boolean).length;
}

/* ───── money ───── */

/** "80" / "80,5" / "80.50" → minor units; invalid → null. */
export function bynToMinor(input: string): number | null {
  const s = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** 8050 → "80,50", 8000 → "80". */
export function minorToByn(minor: number): string {
  const v = minor / 100;
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');
}

/* ───── technique tags ───── */

export type Tags = Record<string, number>;

export function setTag(tags: Tags, concept: string, weight: number): Tags {
  if (weight < 1 || weight > 3) return removeTag(tags, concept);
  return { ...tags, [concept]: weight };
}

export function removeTag(tags: Tags, concept: string): Tags {
  const next = { ...tags };
  delete next[concept];
  return next;
}

/** Sorted by weight desc, then concept id. */
export function sortedTags(tags: Tags): [string, number][] {
  return Object.entries(tags).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* ───── text helpers ───── */

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "заземление 5-4-3-2-1" → "zazemlenie-5-4-3-2-1". */
export function slugify(title: string): string {
  const map: Record<string, string> = {
    а: 'a',
    б: 'b',
    в: 'v',
    г: 'g',
    д: 'd',
    е: 'e',
    ё: 'e',
    ж: 'zh',
    з: 'z',
    и: 'i',
    й: 'y',
    к: 'k',
    л: 'l',
    м: 'm',
    н: 'n',
    о: 'o',
    п: 'p',
    р: 'r',
    с: 's',
    т: 't',
    у: 'u',
    ф: 'f',
    х: 'h',
    ц: 'c',
    ч: 'ch',
    ш: 'sh',
    щ: 'sch',
    ъ: '',
    ы: 'y',
    ь: '',
    э: 'e',
    ю: 'yu',
    я: 'ya',
  };
  return title
    .toLowerCase()
    .split('')
    .map((c) => map[c] ?? c)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Local 'YYYY-MM-DD' of an ISO timestamp (for date inputs). */
export function isoToDateInput(iso: string): string {
  return iso.slice(0, 10);
}
