import * as C from '@psynote/contracts';
import { tx } from '@/shared/i18n';

/**
 * Contract constants carry Russian labels; these are the same maps in the UI language.
 * Computed at module load — switching language reloads the page.
 */
const tr = <K extends string>(m: Record<K, string>): Record<K, string> =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, tx(v as string)])) as Record<K, string>;

export const SESSION_MODE_LABEL = tr(C.SESSION_MODE_LABEL);
export const PAYMENT_METHOD_LABEL = tr(C.PAYMENT_METHOD_LABEL);
export const ARCHIVE_REASON_LABEL = tr(C.ARCHIVE_REASON_LABEL);
export const SUPERVISION_TYPE_LABEL = tr(C.SUPERVISION_TYPE_LABEL);
export const DIARY_TAG_LABEL = tr(C.DIARY_TAG_LABEL);
export const DIARY_MOODS = C.DIARY_MOODS.map((m) => ({ ...m, name: tx(m.name) }));
export const HOUSEHOLD_CATEGORIES = C.HOUSEHOLD_CATEGORIES.map((c) => ({ ...c, name: tx(c.name) }));
export const QUESTIONNAIRE_OPTIONS = C.QUESTIONNAIRE_OPTIONS.map((o) => tx(o));
export const QUESTIONNAIRES: typeof C.QUESTIONNAIRES = {
  gad7: {
    ...C.QUESTIONNAIRES.gad7,
    name: tx(C.QUESTIONNAIRES.gad7.name),
    items: C.QUESTIONNAIRES.gad7.items.map((i) => tx(i)),
    levels: C.QUESTIONNAIRES.gad7.levels.map(([n, l]) => [n, tx(l)]),
  },
  phq9: {
    ...C.QUESTIONNAIRES.phq9,
    name: tx(C.QUESTIONNAIRES.phq9.name),
    items: C.QUESTIONNAIRES.phq9.items.map((i) => tx(i)),
    levels: C.QUESTIONNAIRES.phq9.levels.map(([n, l]) => [n, tx(l)]),
  },
};
export const scaleLevel = (type: C.ScaleType, score: number): string => {
  const l = C.scaleLevel(type, score);
  return l ? tx(l) : l;
};
