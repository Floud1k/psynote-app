import { useState, type Dispatch, type SetStateAction } from 'react';

const UNSET = Symbol('unset');

/**
 * Local editable state initialised from `source` and reset whenever `source` changes
 * (e.g. a form over data loaded by a query). Adjusts during render — React's recommended
 * replacement for "setState in an effect".
 */
export function useResettableState<S, T>(source: S, init: (s: S) => T): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState(() => init(source));
  const [prev, setPrev] = useState(source);
  if (!Object.is(prev, source)) {
    setPrev(source);
    setState(init(source));
  }
  return [state, setState];
}

/** Runs `onChange(value)` during render on mount and whenever `value` changes; it may set state. */
export function useOnChange<T>(value: T, onChange: (v: T) => void): void {
  const [prev, setPrev] = useState<T | typeof UNSET>(UNSET);
  if (prev === UNSET || !Object.is(prev, value)) {
    setPrev(value);
    onChange(value);
  }
}
