/** Belarus crisis contacts, copied from the legacy app's crisis memo (December 2026). */
export const EMERGENCY = [
  { label: 'Скорая помощь', phone: '103' },
  { label: 'Экстренный вызов с мобильного', phone: '112' },
  { label: 'Милиция', phone: '102' },
];

export const HOTLINES = [
  { label: 'Минск, для взрослых', phone: '8 017 352-44-44' },
  { label: 'Минск, для взрослых', phone: '8 017 304-43-70' },
  { label: 'Минск, для детей и подростков', phone: '8 017 263-03-03' },
  { label: 'Детская линия, бесплатно по Беларуси', phone: '8 801 100-16-11' },
  { label: 'Брестская область', phone: '8 0162 51-10-13' },
  { label: 'Витебская область', phone: '8 0212 61-60-60' },
  { label: 'Гомельская область', phone: '8 0232 31-51-61' },
  { label: 'Домашнее насилие, 8:00–20:00', phone: '8 801 100-88-01' },
];

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
