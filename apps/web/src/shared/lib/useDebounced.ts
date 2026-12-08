import { useEffect, useRef } from 'react';

/** Calls `fn(value)` after `delay` ms without changes; skips the initial value. Flushes on unmount. */
export function useDebouncedEffect<T>(value: T, fn: (v: T) => void, delay = 800): void {
  const first = useRef(true);
  const latest = useRef({ value, fn, pending: false });
  latest.current.fn = fn;
  latest.current.value = value;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    latest.current.pending = true;
    const t = setTimeout(() => {
      latest.current.pending = false;
      fn(value);
    }, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay]);
  useEffect(
    () => () => {
      if (latest.current.pending) latest.current.fn(latest.current.value);
    },
    [],
  );
}
