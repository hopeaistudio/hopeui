// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useRef } from 'react';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect.js';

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
  useIsomorphicLayoutEffect(() => {
    ref.current = callback;
  });
  return useCallback((...args: Args) => ref.current(...args), []);
}
