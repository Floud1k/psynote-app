import { Search } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from './cn.js';

/** Long enough to let a word be typed, short enough to feel like the list answered it. */
const SEARCH_DELAY_MS = 400;

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** The box's accessible name. */
  label: string;
  placeholder: string;
  maxLength: number;
  className?: string;
}

/** A search over a list, sent once typing settles, or at once on Enter. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  maxLength,
  className,
}: SearchFieldProps): ReactNode {
  const [text, setText] = useState(value);
  // The latest handler, read when the timer fires: callers pass a new arrow
  // each render, and depending on it would restart the wait on every render.
  const send = useRef(onChange);
  send.current = onChange;

  // What this box last sent. A value coming back that equals it is this box's
  // own echo — taking it would undo letters typed since, or a space still
  // being typed — so only a value it did not send replaces the text: a reset.
  const sent = useRef(value);
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  const emit = (next: string): void => {
    sent.current = next;
    send.current(next);
  };

  useEffect(() => {
    const next = text.trim();
    if (next === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = next;
      send.current(next);
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);

  return (
    <label
      className={cn(
        'bg-paper/50 text-muted-foreground sm:max-w-90 focus-within:ring-ring flex h-10 w-full items-center gap-2 rounded-full px-3 focus-within:ring-1 sm:h-8',
        className,
      )}
    >
      <Search className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        maxLength={maxLength}
        placeholder={placeholder}
        value={text}
        className="text-body text-ink placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none"
        onChange={(event) => {
          setText(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') emit(text.trim());
        }}
      />
    </label>
  );
}
