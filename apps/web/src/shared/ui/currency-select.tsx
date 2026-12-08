import type { ReactNode } from 'react';
import { CURRENCIES } from '@psynote/contracts';
import { tx } from '@/shared/i18n';
import { Select } from './select.js';

export interface CurrencySelectProps {
  value: string;
  onChange: (code: string) => void;
  title?: string;
  id?: string;
  className?: string;
  'aria-describedby'?: string | undefined;
}

export function CurrencySelect({ value, onChange, title, ...field }: CurrencySelectProps): ReactNode {
  const known = CURRENCIES.some((c) => c.code === value);
  const options = [
    ...CURRENCIES.map((c) => ({
      value: c.code as string,
      label: tx(c.label),
      trailing: c.code,
      keywords: `${c.code} ${c.symbol}`,
    })),
    ...(known || !value ? [] : [{ value, label: value, trailing: value, keywords: value }]),
  ];
  return (
    <Select
      {...field}
      title={title ?? tx('Валюта')}
      value={value}
      onValueChange={onChange}
      options={options}
    />
  );
}
