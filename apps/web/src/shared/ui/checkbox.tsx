import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

import { cn } from './cn.js';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  label: string;
  hint?: string;
  onCheckedChange: (checked: boolean) => void;
}

export function Checkbox({
  label,
  hint,
  className,
  onCheckedChange,
  ...props
}: CheckboxProps): ReactNode {
  const id = useId();

  return (
    <div className={cn('flex items-start gap-2', className)}>
      <input
        id={id}
        type="checkbox"
        className="border-input accent-primary mt-0.5 size-4 shrink-0 rounded"
        onChange={(event) => {
          onCheckedChange(event.target.checked);
        }}
        {...props}
      />
      <label htmlFor={id} className="min-w-0 text-sm leading-tight">
        <span className="block">{label}</span>
        {hint ? <span className="text-muted-foreground block text-xs">{hint}</span> : null}
      </label>
    </div>
  );
}
