// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLatest } from './use-latest.js';

/**
 * Controls returned by {@link useTimeout}.
 */
export interface UseTimeoutResult {
  /** Cancels the pending timeout. */
  clear: () => void;
  /** Cancels the pending timeout and starts it again with the current delay. */
  reset: () => void;
}

/**
 * Calls `callback` once after `delayMs` milliseconds. Pass `null` to disable the timeout.
 *
 * The timeout starts on mount and restarts whenever `delayMs` changes. The latest `callback` is
 * always invoked, and the timeout is cleared on unmount.
 *
 * @param callback - Function to call when the timeout elapses.
 * @param delayMs - Delay in milliseconds, or `null` to disable.
 * @returns Stable `clear` and `reset` controls.
 */
export function useTimeout(callback: () => void, delayMs: number | null): UseTimeoutResult {
  const callbackRef = useLatest(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clear = useCallback(() => {
    if (timerRef.current !== undefined) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  const reset = useCallback(() => {
    clear();
    if (delayMs === null) {
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      callbackRef.current();
    }, delayMs);
  }, [clear, delayMs, callbackRef]);

  useEffect(() => {
    reset();
    return clear;
  }, [reset, clear]);

  return useMemo(() => ({ clear, reset }), [clear, reset]);
}
