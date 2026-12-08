import { useEffect, useRef } from 'react';

/** Calls `fn(value)` after `delay` ms without changes; skips the initial value. Flushes on unmount. */
export function useDebouncedEffect<T>(value: T, fn: (v: T) => void, delay = 800): void {
  const first = useRef(true);
  const latest = useRef({ value, fn, pending: false });
  // Keep the latest callback and value for the timer and the unmount flush.
  useEffect(() => {
    latest.current.fn = fn;
    latest.current.value = value;
  });
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    latest.current.pending = true;
    const t = setTimeout(() => {
      latest.current.pending = false;
      latest.current.fn(value);
    }, delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  useEffect(() => {
    const ref = latest;
    return () => {
      if (ref.current.pending) ref.current.fn(ref.current.value);
    };
  }, []);
}
