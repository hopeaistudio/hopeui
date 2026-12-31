// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useMemo } from 'react';
import { useEventCallback } from './use-event-callback.js';

/**
 * A throttled function with a cancel method, returned by {@link useThrottledCallback}.
 */
export interface ThrottledCallback<Args extends unknown[]> {
  /** Invokes the callback now or schedules a trailing invocation with the latest arguments. */
  (...args: Args): void;
  /** Cancels a pending trailing invocation. */
  cancel: () => void;
}

function createThrottled<Args extends unknown[]>(
  callback: (...args: Args) => void,
  intervalMs: number,
): ThrottledCallback<Args> {
  let lastInvokedAt = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingArgs: Args | undefined;

  const throttled = (...args: Args) => {
    const now = Date.now();
    const remaining = intervalMs - (now - lastInvokedAt);
    if (remaining <= 0 && timer === undefined) {
      lastInvokedAt = now;
      callback(...args);
      return;
    }
    pendingArgs = args;
    if (timer === undefined) {
      timer = setTimeout(
        () => {
          timer = undefined;
          lastInvokedAt = Date.now();
          const trailingArgs = pendingArgs;
          pendingArgs = undefined;
          if (trailingArgs) {
            callback(...trailingArgs);
          }
        },
        Math.max(remaining, 0),
      );
    }
  };

  return Object.assign(throttled, {
    cancel: () => {
      clearTimeout(timer);
      timer = undefined;
      pendingArgs = undefined;
    },
  });
}

/**
 * Returns a throttled version of `callback` that runs at most once every `intervalMs`
 * milliseconds. The first call runs immediately (leading edge); calls made during the interval are
 * collapsed into a single trailing invocation with the latest arguments. The latest `callback` is
 * always invoked, and a pending trailing invocation is cancelled on unmount.
 *
 * The returned function keeps its identity until `intervalMs` changes.
 *
 * @param callback - The function to throttle.
 * @param intervalMs - Minimum time between invocations in milliseconds.
 * @returns The throttled function with a `cancel` method.
 */
export function useThrottledCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  intervalMs: number,
): ThrottledCallback<Args> {
  const latestCallback = useEventCallback(callback);
  const throttled = useMemo(
    () => createThrottled(latestCallback, intervalMs),
    [latestCallback, intervalMs],
  );
  useEffect(() => () => throttled.cancel(), [throttled]);
  return throttled;
}
