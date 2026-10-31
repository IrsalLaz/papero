import { useRef } from 'react';

/**
 * Returns the previous object while `key` stays the same, so effects that depend on a value
 * rebuilt on every render (like a page's edits) only run when its content changes.
 */
export function useStableValue<T>(value: T, key: string): T {
  const ref = useRef({ key, value });
  if (ref.current.key !== key) ref.current = { key, value };
  return ref.current.value;
}
