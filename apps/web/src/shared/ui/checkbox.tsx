import { Check } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

import { cn } from './cn.js';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  label: ReactNode;
  hint?: string;
  onCheckedChange: (checked: boolean) => void;
}

/**
 * A checkbox in the kit's style: the native input stays (hidden, focusable, labelled) and a
 * rounded box with a check mark is drawn next to it.
 */
export function Checkbox({ label, hint, className, onCheckedChange, ...props }: CheckboxProps): ReactNode {
  const id = useId();

  return (
    <label
      htmlFor={id}
      className={cn(
        'group flex cursor-pointer items-start gap-2.5',
        props.disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        className="peer sr-only"
        onChange={(event) => {
          onCheckedChange(event.target.checked);
        }}
        {...props}
      />
      <span
        aria-hidden
        className={cn(
          'mt-px grid size-5 shrink-0 place-items-center rounded-md transition-[background-color,box-shadow,transform] duration-150',
          'bg-paper-sunk shadow-[inset_0_0_0_1.5px_var(--color-line)] group-hover:shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--color-cta)_55%,transparent)]',
          'peer-checked:bg-cta peer-checked:shadow-cta peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100',
          'peer-focus-visible:ring-ring peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1',
          'active:scale-90',
        )}
      >
        <Check
          className="text-on-cta size-3.5 scale-50 opacity-0 transition-[opacity,transform] duration-150"
          strokeWidth={3}
        />
      </span>
      <span className="text-body min-w-0">
        <span className="block">{label}</span>
        {hint ? <span className="text-meta text-muted-foreground block">{hint}</span> : null}
      </span>
    </label>
  );
}
