import { tx } from '@/shared/i18n';
/** Belarus crisis contacts, copied from the legacy app's crisis memo (December 2026). */
export const EMERGENCY = [
  { label: tx('Скорая помощь'), phone: '103' },
  { label: tx('Экстренный вызов с мобильного'), phone: '112' },
  { label: tx('Милиция'), phone: '102' },
];

export const HOTLINES = [
  { label: tx('Минск, для взрослых'), phone: '8 017 352-44-44' },
  { label: tx('Минск, для взрослых'), phone: '8 017 304-43-70' },
  { label: tx('Минск, для детей и подростков'), phone: '8 017 263-03-03' },
  { label: tx('Детская линия, бесплатно по Беларуси'), phone: '8 801 100-16-11' },
  { label: tx('Брестская область'), phone: '8 0162 51-10-13' },
  { label: tx('Витебская область'), phone: '8 0212 61-60-60' },
  { label: tx('Гомельская область'), phone: '8 0232 31-51-61' },
  { label: tx('Домашнее насилие, 8:00–20:00'), phone: '8 801 100-88-01' },
];

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
