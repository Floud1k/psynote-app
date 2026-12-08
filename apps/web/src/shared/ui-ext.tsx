import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Switch, cn } from '@/shared/ui';
import { monthTitle, shiftMonth } from '@/shared/lib/dates';
import { tx } from '@/shared/i18n';

/** Card wrapper used across pages. */
export function Section({
  title,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <section className={cn('bg-paper rounded-card shadow-paper flex flex-col gap-3 p-4 sm:p-5', className)}>
      {title || actions ? (
        <div className="flex min-h-7.5 items-center gap-2">
          {title ? <h2 className="text-title font-semibold">{title}</h2> : null}
          {actions ? <div className="ml-auto flex items-center gap-1.5">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** ‹ Декабрь 2026 › with an optional upper bound. */
export function MonthNav({
  month,
  onChange,
  max,
}: {
  month: string;
  onChange: (m: string) => void;
  max?: string;
}): ReactNode {
  return (
    <div className="bg-paper-sunk flex items-center gap-1 rounded-full p-0.5">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={tx('Предыдущий месяц')}
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <span className="text-control min-w-32 text-center font-semibold">{monthTitle(month)}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={tx('Следующий месяц')}
        disabled={!!max && month >= max}
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}

/** Destructive action that asks once more inline ("Удалить?"). */
export function ConfirmButton({
  children,
  confirmLabel = tx('Точно?'),
  onConfirm,
  className,
  size = 'sm',
  variant = 'ghost',
  disabled,
}: {
  children: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  className?: string;
  size?: 'sm' | 'default' | 'icon-sm';
  variant?: 'ghost' | 'outline' | 'destructive' | 'secondary';
  disabled?: boolean;
}): ReactNode {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      type="button"
      size={armed && size === 'icon-sm' ? 'sm' : size}
      variant={armed ? 'destructive' : variant}
      className={className}
      disabled={disabled}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  );
}

/** Small pill (status, debt). */
export function Pill({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';
  children: ReactNode;
  className?: string;
}): ReactNode {
  const tones = {
    success: 'bg-good-wash text-good',
    warning: 'bg-warn-wash text-warn',
    danger: 'bg-bad-wash text-bad',
    info: 'bg-info-wash text-info',
    primary: 'bg-cta/15 text-cta',
    neutral: 'bg-paper-sunk text-muted-foreground',
  } as const;
  return (
    <span
      className={cn(
        'text-caption inline-flex h-5.5 shrink-0 items-center gap-1 rounded-full px-2 font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Page wrapper with the standard enter animation and spacing. */
export function Page({ children }: { children: ReactNode }): ReactNode {
  return <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pt-1">{children}</div>;
}

/** Tabs as segmented buttons bound to a value. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}): ReactNode {
  return (
    <div
      role="tablist"
      className="bg-paper-sunk scrollbar-none flex max-w-full gap-0.5 overflow-x-auto rounded-full p-0.5"
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={cn(
            'text-label h-8 shrink-0 rounded-full px-3.5 font-semibold transition-colors',
            t.value === value ? 'bg-paper shadow-seg text-ink' : 'text-muted-foreground hover:text-ink',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Switch with a visible caption (the kit's Switch carries only an aria-label). */
export function LabeledSwitch({
  label,
  checked,
  onCheckedChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  hint?: string;
}): ReactNode {
  return (
    <span className="flex items-center gap-2.5">
      <Switch label={label} checked={checked} onCheckedChange={onCheckedChange} />
      <span className="flex flex-col">
        <span className="text-control cursor-pointer" onClick={() => onCheckedChange(!checked)}>
          {label}
        </span>
        {hint ? <span className="text-caption text-muted-foreground">{hint}</span> : null}
      </span>
    </span>
  );
}
