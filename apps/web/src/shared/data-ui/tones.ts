/**
 * Смысловые тона CRM — одна карта вместо копий по страницам.
 *
 * Старый интерфейс красил статусы и цифры классами Bootstrap 3 (label-success, text-danger, bg-info…);
 * здесь они сводятся к тону, а тон — к бейджу кита и классам текста/подложки. Токены — кита (good/bad/warn/cta)
 * и CRM (info, src/styles.css), поэтому одинаково читается в светлой и тёмной теме.
 */
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';

type KitBadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive' | 'success' | 'warning';

/** Бейдж кита для тона. У кита нет info — это outline с голубой подложкой. */
export const toneBadge: Record<Tone, { variant: KitBadgeVariant; className?: string }> = {
  success: { variant: 'success' },
  warning: { variant: 'warning' },
  danger: { variant: 'destructive' },
  info: { variant: 'outline', className: 'bg-info-wash text-info border-transparent' },
  primary: { variant: 'default' },
  neutral: { variant: 'secondary' },
};

/** Цвет текста (цифры, подписи): text-success / text-danger… старых view. */
export const toneText: Record<Tone, string> = {
  success: 'text-good',
  warning: 'text-warn',
  danger: 'text-bad',
  info: 'text-info',
  primary: 'text-cta',
  neutral: 'text-muted-foreground',
};

/** Подложка (строка, плашка): tr.success / bg-danger… старых view. */
export const toneWash: Record<Tone, string> = {
  success: 'bg-good-wash',
  warning: 'bg-warn-wash',
  danger: 'bg-bad-wash',
  info: 'bg-info-wash',
  primary: 'bg-cta/15',
  neutral: 'bg-paper-sunk',
};

/** Плашка-«пилюля»: подложка + текст того же тона. */
export const tonePill: Record<Tone, string> = {
  success: 'bg-good-wash text-good',
  warning: 'bg-warn-wash text-warn',
  danger: 'bg-bad-wash text-bad',
  info: 'bg-info-wash text-info',
  primary: 'bg-cta/15 text-cta',
  neutral: 'bg-paper-sunk text-muted-foreground',
};

/**
 * Класс Bootstrap 3 старого экрана (label-*, text-*, bg-*, alert-*, btn-*, progress-bar-* или голое
 * success/danger у <tr>) → тон. Неизвестное / default / muted — neutral.
 */
export function toneFromCss(css: string | null | undefined): Tone {
  const match = /(?:^|[\s-])(success|warning|danger|info|primary|error)(?:$|\s)/.exec(css ?? '');
  if (!match) return 'neutral';

  return match[1] === 'error' ? 'danger' : (match[1] as Tone);
}
