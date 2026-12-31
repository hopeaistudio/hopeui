// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useMemo } from 'react';
import { useEventCallback } from './use-event-callback.js';

/**
 * Options for {@link useDebouncedCallback}.
 */
export interface UseDebouncedCallbackOptions {
  /**
   * Maximum time in milliseconds a call may be delayed while calls keep arriving. When omitted,
   * continuous calls postpone the invocation indefinitely.
   */
  maxWaitMs?: number;
}

/**
 * A debounced function with control methods, returned by {@link useDebouncedCallback}.
 */
export interface DebouncedCallback<Args extends unknown[]> {
  /** Schedules an invocation with the latest arguments. */
  (...args: Args): void;
  /** Cancels any pending invocation. */
  cancel: () => void;
  /** Immediately runs a pending invocation, if any. */
  flush: () => void;
  /** Returns whether an invocation is pending. */
  isPending: () => boolean;
}

function createDebounced<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delayMs: number,
  maxWaitMs: number | undefined,
): DebouncedCallback<Args> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let maxTimer: ReturnType<typeof setTimeout> | undefined;
  let pendingArgs: Args | undefined;

  const clearTimers = () => {
    clearTimeout(timer);
    clearTimeout(maxTimer);
    timer = undefined;
    maxTimer = undefined;
  };

  const invoke = () => {
    const args = pendingArgs;
    clearTimers();
    pendingArgs = undefined;
    if (args) {
      callback(...args);
    }
  };

  const debounced = (...args: Args) => {
    pendingArgs = args;
    clearTimeout(timer);
    timer = setTimeout(invoke, delayMs);
    if (maxWaitMs !== undefined && maxTimer === undefined) {
      maxTimer = setTimeout(invoke, maxWaitMs);
    }
  };

  return Object.assign(debounced, {
    cancel: () => {
      clearTimers();
      pendingArgs = undefined;
    },
    flush: () => {
      if (pendingArgs) {
        invoke();
      }
    },
    isPending: () => pendingArgs !== undefined,
  });
}

/**
 * Returns a debounced version of `callback` that runs `delayMs` milliseconds after the last call,
 * using the arguments of that last call. The latest `callback` is always invoked, so it does not
 * need to be memoized. Pending invocations are cancelled on unmount.
 *
 * The returned function keeps its identity until `delayMs` or `maxWaitMs` changes.
 *
 * @param callback - The function to debounce.
 * @param delayMs - Quiet period in milliseconds.
 * @param options - Optional maximum wait.
 * @returns The debounced function with `cancel`, `flush`, and `isPending` methods.
 */
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delayMs: number,
  options: UseDebouncedCallbackOptions = {},
): DebouncedCallback<Args> {
  const { maxWaitMs } = options;
  const latestCallback = useEventCallback(callback);
  const debounced = useMemo(
    () => createDebounced(latestCallback, delayMs, maxWaitMs),
    [latestCallback, delayMs, maxWaitMs],
  );
  useEffect(() => () => debounced.cancel(), [debounced]);
  return debounced;
}
