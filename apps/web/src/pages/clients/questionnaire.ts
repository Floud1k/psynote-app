import { type ScaleResult } from '@psynote/contracts';
import { QUESTIONNAIRES, scaleLevel } from '@/shared/lib/labels';

export type QType = 'gad7' | 'phq9';

/** Live score preview while filling a questionnaire (the server re-scores on save). */
export function previewScore(
  type: QType,
  answers: (number | null)[],
): { score: number; complete: boolean; level: string; risk: boolean } {
  const q = QUESTIONNAIRES[type];
  const complete = answers.length === q.items.length && answers.every((a) => a !== null);
  const score = answers.reduce<number>((s, a) => s + (a ?? 0), 0);
  return {
    score,
    complete,
    level: complete ? scaleLevel(type, score) : '',
    risk: type === 'phq9' && (answers[8] ?? 0) > 0,
  };
}

/** Results of one type in date order, for charts. */
export function series(results: readonly ScaleResult[], type: ScaleResult['type']): ScaleResult[] {
  return results
    .filter((r) => r.type === type)
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? -1 : 1) : a.date < b.date ? -1 : 1));
}

/** Change of the last result vs the previous one; for wellbeing up is better, for questionnaires down. */
export function trend(list: readonly ScaleResult[]): { delta: number; better: boolean } | null {
  if (list.length < 2) return null;
  const a = list[list.length - 2]!;
  const b = list[list.length - 1]!;
  const delta = b.score - a.score;
  return { delta, better: b.type === 'wb' ? delta > 0 : delta < 0 };
}
