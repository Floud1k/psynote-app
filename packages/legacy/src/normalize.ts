import type { LegacyPodrukoy, LegacyPsyData } from './types.js';

const MG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
const keyOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Local date of the backup moment (legacy offsets are relative to it). */
export function referenceDate(savedAt: string | null | undefined): Date {
  const d = savedAt ? new Date(savedAt) : new Date();
  const ok = Number.isNaN(d.getTime()) ? new Date() : d;
  return new Date(Date.UTC(ok.getUTCFullYear(), ok.getUTCMonth(), ok.getUTCDate()));
}

/** Old notes stored only "25 ноября": the year is guessed relative to the reference date. */
export function guessNoteDate(d: string | undefined, ref: Date): string {
  const m = /(\d{1,2})\s+([а-яё]+)/i.exec(String(d || ''));
  const mi = m ? MG.indexOf(m[2]!.toLowerCase()) : -1;
  if (!m || mi < 0) return keyOf(ref);
  const y = mi > ref.getUTCMonth() ? ref.getUTCFullYear() - 1 : ref.getUTCFullYear();
  return keyOf(new Date(Date.UTC(y, mi, +m[1]!)));
}

const OLD_MONTHS: Record<string, number> = { sep: 8, oct: 9, nov: 10, dec: 11 };

/**
 * Applies the legacy app's render-time migrations deterministically (relative to savedAt):
 * note dates/ids, session "day" offsets, old month keys of expenses.
 */
export function normalizeLegacy(data: LegacyPsyData, savedAt?: string | null): LegacyPsyData {
  const ref = referenceDate(savedAt);
  const clients = (data.clients ?? []).map((c) => ({
    ...c,
    notes: (c.notes ?? []).map((n, i) =>
      n.date && n.id ? n : { ...n, date: n.date || guessNoteDate(n.d, ref), id: n.id || `o${c.id}-${i}` },
    ),
  }));
  const sessions = (data.sessions ?? []).map((s) => {
    if (s.date) return s;
    const d = new Date(ref);
    d.setUTCDate(d.getUTCDate() + (s.day || 0));
    const { day: _day, ...rest } = s;
    return { ...rest, date: keyOf(d) };
  });
  const exp: NonNullable<LegacyPsyData['exp']> = {};
  for (const [k, list] of Object.entries(data.exp ?? {})) {
    const m = OLD_MONTHS[k];
    if (m === undefined) {
      exp[k] = list;
      continue;
    }
    const y = m <= ref.getUTCMonth() ? ref.getUTCFullYear() : ref.getUTCFullYear() - 1;
    if ((list || []).length) exp[`${y}-${pad(m + 1)}`] = list;
  }
  return { ...data, clients, sessions, exp };
}

export function parsePodrukoy(ter: string | LegacyPodrukoy | null | undefined): LegacyPodrukoy | null {
  if (!ter) return null;
  if (typeof ter === 'object') return ter;
  try {
    const parsed = JSON.parse(ter) as LegacyPodrukoy | { app?: string; data?: LegacyPodrukoy };
    // Both the raw store and the "podrukoy" export envelope are accepted.
    if (parsed && 'app' in parsed && parsed.app === 'podrukoy' && parsed.data) return parsed.data;
    return parsed as LegacyPodrukoy;
  } catch {
    return null;
  }
}
