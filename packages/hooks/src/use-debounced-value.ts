// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState } from 'react';

/**
 * Returns `value` after it has stopped changing for `delayMs` milliseconds.
 *
 * The first render returns `value` immediately. Every change restarts the delay, and pending
 * updates are cancelled on unmount.
 *
 * @param value - The value to debounce.
 * @param delayMs - Quiet period in milliseconds.
 * @returns The debounced value.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debouncedValue;
}
