// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Returns a referentially stable function that always invokes the latest `callback`.
 *
 * Useful for passing handlers to memoized children or effect dependencies without re-subscribing
 * on every render. The returned function is meant for event handlers, effects, and timers; calling
 * it during render invokes the callback from the previous committed render.
 *
 * @param callback - The function to wrap.
 * @returns A stable function with the same signature as `callback`.
 */
export function useEventCallback<Args extends unknown[], R>(
  callback: (...args: Args) => R,
): (...args: Args) => R {
  const ref = useRef(callback);
  useLayoutEffect(() => {
    ref.current = callback;
  });
  return useCallback((...args: Args) => ref.current(...args), []);
}
