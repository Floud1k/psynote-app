import { Check, Plus, Search } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';

import { cn } from './cn.js';
import { ScrollArea } from './scroll-area.js';

export interface PickerOption<T extends string = string> {
  value: T;
  label: string;
  /** More words the search matches: a code for a name, a name for a code. */
  keywords?: string;
  /** What a closed multi-select shows for it, when the label is too long to list: `DE` for German. */
  short?: string;
  /** Before the label: a flag, an icon, a logo. */
  leading?: ReactNode;
  /** After it, quieter: a code, a count, a price. */
  trailing?: ReactNode;
  disabled?: boolean;
}

/** The search box's words. Given by the caller, as this package has no translations. */
export interface PickerSearch {
  placeholder: string;
  /** What a search that matches nothing says. */
  empty: string;
  /** Offers to create a new item from what was typed (e.g. a new client). */
  create?: {
    /** Button text for the current query ('' when nothing is typed). */
    label: (query: string) => string;
    onCreate: (query: string) => void;
  };
}

export interface OptionListProps<T extends string> {
  /** The listbox's id, for the trigger's `aria-controls`. */
  id?: string;
  /** The listbox's accessible name. */
  label: string;
  options: readonly PickerOption<T>[];
  selected: readonly T[];
  onPick: (value: T) => void;
  multiple?: boolean;
  /** A search over the labels; worth it past a screenful of options. */
  search?: PickerSearch;
  /** Closes what holds the list. Tab calls it, as Tab closes a native select. */
  onDismiss?: () => void;
  className?: string;
}

const OPTION = '[role="option"]:not([aria-disabled="true"])';

/** The options of a listbox, in order, that can take focus. */
function optionsIn(event: KeyboardEvent<HTMLElement>): HTMLElement[] {
  const root = event.currentTarget.closest('[data-option-list]');
  return root ? [...root.querySelectorAll<HTMLElement>(OPTION)] : [];
}

/**
 * The list every picker shares: a select, a multi-select, a filter chip.
 * Arrow keys move, Home and End jump, Enter or Space picks, and a letter jumps
 * to the next option starting with it — what a native select does, which is
 * the bar a custom one has to clear before it is an improvement.
 */
export function OptionList<T extends string>({
  id,
  label,
  options,
  selected,
  onPick,
  multiple = false,
  search,
  onDismiss,
  className,
}: OptionListProps<T>): ReactNode {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? options.filter((option) =>
        `${option.label} ${option.keywords ?? ''}`.toLowerCase().includes(needle),
      )
    : options;
  // Exactly one option is in the tab order: the picked one, else the first that can be picked.
  const anchor =
    visible.find((option) => !option.disabled && selected.includes(option.value)) ??
    visible.find((option) => !option.disabled);

  // The list floats in a portal at the end of the page, so Tab would carry
  // focus off to whatever comes last; closing returns it to the field instead.
  const dismissOnTab = (event: KeyboardEvent<HTMLElement>): boolean => {
    if (event.key !== 'Tab' || !onDismiss) return false;
    event.preventDefault();
    onDismiss();
    return true;
  };

  const move = (event: KeyboardEvent<HTMLElement>): void => {
    if (dismissOnTab(event)) return;
    const items = optionsIn(event);
    if (items.length === 0) return;
    const at = items.indexOf(event.target as HTMLElement);
    const go = (index: number): void => {
      event.preventDefault();
      items[Math.max(0, Math.min(items.length - 1, index))]?.focus();
    };
    if (event.key === 'ArrowDown') go(at + 1);
    else if (event.key === 'ArrowUp') go(at - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(items.length - 1);
    else if (!search && event.key.length === 1 && /\S/.test(event.key)) {
      // Type-ahead: the next option after this one that starts with the letter.
      const letter = event.key.toLowerCase();
      const order = [...items.slice(at + 1), ...items.slice(0, at + 1)];
      // By the label alone: a flag or an icon before it is not what anyone types.
      const hit = order.find((item) => item.dataset.label?.toLowerCase().startsWith(letter));
      if (hit) {
        event.preventDefault();
        hit.focus();
      }
    }
  };

  return (
    <div data-option-list className={cn('flex min-h-0 min-w-0 flex-1 flex-col', className)}>
      {search ? (
        <label className="bg-paper-sunk text-muted-foreground focus-within:ring-ring mx-0.5 mt-0.5 mb-1.5 flex h-10 shrink-0 items-center gap-2 rounded-full px-3 focus-within:ring-2">
          <Search className="size-3.5 shrink-0" aria-hidden />
          <span className="sr-only">{search.placeholder}</span>
          <input
            type="search"
            value={query}
            placeholder={search.placeholder}
            className="text-control text-ink placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none"
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            onKeyDown={(event) => {
              if (dismissOnTab(event)) return;
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                optionsIn(event)[0]?.focus();
              }
              if (event.key === 'Enter' && visible.length === 1 && visible[0]) {
                event.preventDefault();
                onPick(visible[0].value);
              }
            }}
          />
        </label>
      ) : null}

      <ScrollArea
        className="max-sm:min-h-0 max-sm:flex-1"
        viewportClassName="max-h-72 max-sm:max-h-none"
      >
        <div
          id={id}
          role="listbox"
          aria-label={label}
          aria-multiselectable={multiple ? true : undefined}
          className="flex flex-col gap-0.5"
        >
          {visible.map((option) => {
            const on = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={on}
                aria-disabled={option.disabled ? true : undefined}
                tabIndex={option === anchor ? 0 : -1}
                data-label={option.label}
                className={cn(
                  'text-control flex min-h-10 w-full shrink-0 items-center gap-2.5 rounded-xl px-2.5 text-left transition-colors sm:min-h-9',
                  // An inset ring, not the page's outline: the list clips anything drawn outside a row.
                  'hover:bg-paper-sunk focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-inset',
                  on && 'text-cta font-medium',
                  option.disabled && 'pointer-events-none opacity-50',
                )}
                onClick={() => {
                  if (!option.disabled) onPick(option.value);
                }}
                onKeyDown={move}
              >
                {option.leading ? (
                  <span aria-hidden className="grid w-5 shrink-0 place-items-center">
                    {option.leading}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.trailing ? (
                  <span className="text-muted-foreground shrink-0 text-xs">{option.trailing}</span>
                ) : null}
                <Check
                  className={cn('size-4 shrink-0', on ? 'opacity-100' : 'opacity-0')}
                  aria-hidden
                />
              </button>
            );
          })}
          {visible.length === 0 && search && !search.create ? (
            <p className="text-meta text-muted-foreground px-2.5 py-3">{search.empty}</p>
          ) : null}
          {search?.create ? (
            <button
              type="button"
              className="rounded-well text-control text-cta hover:bg-cta/10 focus-visible:bg-cta/10 flex min-h-10 w-full items-center gap-2.5 px-2.5 text-left font-semibold"
              onClick={() => {
                search.create!.onCreate(query.trim());
                onDismiss?.();
              }}
            >
              <Plus className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{search.create.label(query.trim())}</span>
            </button>
          ) : null}
        </div>
      </ScrollArea>
    </div>
  );
}
