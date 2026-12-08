import { useId, type ReactElement, type ReactNode } from 'react';

import { cn } from './cn.js';
import { Label } from './label.js';

interface FormFieldProps {
  label: string;
  /** Message from the resolver, or from the API's `fieldErrors`. */
  error?: string | undefined;
  hint?: string;
  required?: boolean;
  className?: string;
  /** Receives the id and aria wiring; call it with the props it is given. */
  children: (props: {
    id: string;
    invalid: boolean;
    'aria-describedby': string | undefined;
  }) => ReactElement;
}

/**
 * Label, control, hint and error as one unit.
 *
 * The point is the aria wiring, which is tedious and therefore skipped: the
 * label is tied to the control by id, and the error is announced through
 * `aria-describedby` with `role="alert"`, so a screen reader hears *why* a
 * submission failed instead of only that focus moved.
 */
export function FormField({
  label,
  error,
  hint,
  required,
  className,
  children,
}: FormFieldProps): ReactNode {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span className="text-destructive ml-0.5" aria-hidden>
            *
          </span>
        ) : null}
      </Label>

      {children({ id, invalid: Boolean(error), 'aria-describedby': describedBy })}

      {error ? (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
