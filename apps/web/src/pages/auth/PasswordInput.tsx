import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn, type InputProps } from '@/shared/ui';
import { tx } from '@/shared/i18n';

/** Password field with a show/hide toggle. */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(function PasswordInput(
  { invalid, ...rest },
  ref,
) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        {...rest}
        ref={ref}
        type={shown ? 'text' : 'password'}
        aria-invalid={invalid ?? undefined}
        className={cn(
          'bg-paper-sunk text-ink rounded-field text-control flex h-10 w-full px-3 py-2 pr-11 transition-shadow',
          'placeholder:text-muted-foreground focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-1',
          invalid && 'bg-bad-wash',
          rest.className,
        )}
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? tx('Скрыть пароль') : tx('Показать пароль')}
        aria-pressed={shown}
        className="text-muted-foreground hover:text-ink absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-field"
      >
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
});

/** 0–4 strength score for the registration hint. */
export function passwordScore(p: string): number {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/\p{L}/u.test(p) && /\d/.test(p)) s++;
  if (/[^\p{L}\d]/u.test(p) || (/\p{Lu}/u.test(p) && /\p{Ll}/u.test(p))) s++;
  return s;
}
