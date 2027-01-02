// SPDX-License-Identifier: MIT
'use client';

import { useEffect } from 'react';
import { useLatest } from './use-latest.js';

/**
 * Calls `callback` every `delayMs` milliseconds. Pass `null` to pause the interval.
 *
 * The latest `callback` is always invoked, so changing it does not restart the interval; changing
 * `delayMs` does. The interval is cleared on unmount.
 *
 * @param callback - Function to call on every tick.
 * @param delayMs - Interval in milliseconds, or `null` to pause.
 */
export function useInterval(callback: () => void, delayMs: number | null): void {
  const callbackRef = useLatest(callback);
  useEffect(() => {
    if (delayMs === null) {
      return undefined;
    }
    const timer = setInterval(() => callbackRef.current(), delayMs);
    return () => clearInterval(timer);
  }, [delayMs, callbackRef]);
}
