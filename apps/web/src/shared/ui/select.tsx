import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

import { cn } from './cn.js';
import { OptionList, type PickerOption, type PickerSearch } from './option-list.js';
import { ResponsivePopover } from './responsive-popover.js';

const TRIGGER =
  'bg-paper-sunk text-ink rounded-field text-control flex h-10 w-full min-w-0 items-center gap-2 pl-3 pr-2.5 text-left transition-shadow hover:bg-glass-fill disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:bg-bad-wash';

interface TriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  invalid?: boolean;
  expanded: boolean;
  /** The listbox it opens. */
  controls: string;
  /** What is picked, or the placeholder in the muted colour. */
  summary: ReactNode;
  placeholder: boolean;
}

/**
 * The field a picker opens from. A labelable button, so the field's label names
 * it and a test finds it by that label, as it found the native select before.
 */
const PickerTrigger = forwardRef<HTMLButtonElement, TriggerProps>(function PickerTrigger(
  { invalid, expanded, controls, summary, placeholder, className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(TRIGGER, className)}
      {...props}
      // After the spread: the popover's trigger passes its own `aria-haspopup`
      // ("dialog") and `aria-controls`, and this is a select-only combobox
      // that opens a listbox, as the ARIA practices describe one.
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={expanded}
      aria-controls={controls}
      aria-invalid={invalid ?? undefined}
    >
      <span className={cn('min-w-0 flex-1 truncate', placeholder && 'text-muted-foreground')}>
        {summary}
      </span>
      <ChevronDown className="text-muted-foreground size-4 shrink-0" aria-hidden />
    </button>
  );
});

/** What every picker takes from the form field around it, and what it names itself by. */
interface PickerFieldProps {
  /**
   * Heads the sheet on a phone; usually the field's label. Without an `id`
   * for a label to point at, it names the field too: a combobox takes no
   * name from what it shows.
   */
  title: string;
  id?: string;
  invalid?: boolean;
  'aria-describedby'?: string | undefined;
  disabled?: boolean;
  placeholder?: string;
  search?: PickerSearch;
  className?: string;
  align?: 'start' | 'center' | 'end';
}

export interface SelectProps<T extends string> extends PickerFieldProps {
  options: readonly PickerOption<T>[];
  value: T | undefined;
  onValueChange: (value: T) => void;
}

/**
 * One value out of a list. Drawn by this app rather than the browser, so it
 * looks the same everywhere, holds flags and codes beside a label, searches a
 * long list, and on a phone opens as a sheet a thumb can reach.
 */
export function Select<T extends string>({
  options,
  value,
  onValueChange,
  title,
  placeholder = '',
  search,
  className,
  align,
  ...field
}: SelectProps<T>): ReactNode {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const picked = options.find((option) => option.value === value);

  return (
    <ResponsivePopover
      open={open}
      onOpenChange={setOpen}
      title={title}
      align={align}
      className="w-(--radix-popover-trigger-width) min-w-60"
      trigger={
        <PickerTrigger
          {...field}
          aria-label={field.id ? undefined : title}
          expanded={open}
          controls={listId}
          className={className}
          placeholder={!picked}
          summary={
            picked ? (
              <span className="flex items-center gap-2">
                {picked.leading ? <span aria-hidden>{picked.leading}</span> : null}
                {picked.label}
              </span>
            ) : (
              placeholder
            )
          }
        />
      }
    >
      <OptionList
        id={listId}
        label={title}
        options={options}
        selected={value === undefined ? [] : [value]}
        search={search}
        onDismiss={() => {
          setOpen(false);
        }}
        onPick={(next) => {
          onValueChange(next);
          setOpen(false);
        }}
      />
    </ResponsivePopover>
  );
}

export interface MultiSelectProps<T extends string> extends PickerFieldProps {
  options: readonly PickerOption<T>[];
  value: readonly T[];
  onValueChange: (value: T[]) => void;
  /** How the trigger says "several": given the count, as this package has no plurals. */
  summarize?: (picked: readonly PickerOption<T>[]) => string;
}

/** The labels, joined, until they stop fitting; then a count says it better. */
const SHOWN_BY_NAME = 3;

/** Several values out of a list; it stays open while they are picked. */
export function MultiSelect<T extends string>({
  options,
  value,
  onValueChange,
  title,
  placeholder = '',
  search,
  summarize,
  className,
  align,
  ...field
}: MultiSelectProps<T>): ReactNode {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const picked = options.filter((option) => value.includes(option.value));
  const summary =
    picked.length === 0
      ? placeholder
      : picked.length > SHOWN_BY_NAME && summarize
        ? summarize(picked)
        : picked.map((option) => option.short ?? option.label).join(', ');

  return (
    <ResponsivePopover
      open={open}
      onOpenChange={setOpen}
      title={title}
      align={align}
      className="w-(--radix-popover-trigger-width) min-w-60"
      trigger={
        <PickerTrigger
          {...field}
          aria-label={field.id ? undefined : title}
          expanded={open}
          controls={listId}
          className={className}
          placeholder={picked.length === 0}
          // One pick reads like a Select: its mark beside it, as a flag beside a country.
          summary={
            picked.length === 1 && picked[0]?.leading ? (
              <span className="flex items-center gap-2">
                <span aria-hidden>{picked[0].leading}</span>
                {summary}
              </span>
            ) : (
              summary
            )
          }
        />
      }
    >
      <OptionList
        id={listId}
        multiple
        label={title}
        options={options}
        selected={value}
        search={search}
        onDismiss={() => {
          setOpen(false);
        }}
        onPick={(next) => {
          onValueChange(
            value.includes(next) ? value.filter((item) => item !== next) : [...value, next],
          );
        }}
      />
    </ResponsivePopover>
  );
}
