// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_ACTIVITY_EVENTS, subscribeToActivity } from './internal/dom.js';

/**
 * Options for {@link useIdle}.
 */
export interface UseIdleOptions {
  /**
   * DOM events (listened to on `window` in the capture phase) that count as activity. Defaults to
   * `pointerdown`, `pointermove`, `keydown`, `wheel`, `touchstart`, and `scroll`.
   */
  events?: readonly string[];
  /** Idle state before the first timeout or activity. Defaults to `false`. */
  initialIdle?: boolean;
}

/**
 * Returns whether the user has been inactive in this tab for `timeoutMs` milliseconds.
 *
 * The timer starts on mount and restarts on every activity event; activity also resets the state
 * to not idle. Returns `initialIdle` on the server. For cross-tab session timeouts use
 * `useIdleLogout` instead.
 *
 * @param timeoutMs - Inactivity period in milliseconds.
 * @param options - Activity events and initial state.
 * @returns `true` while the user is idle.
 */
export function useIdle(timeoutMs: number, options: UseIdleOptions = {}): boolean {
  const { events = DEFAULT_ACTIVITY_EVENTS, initialIdle = false } = options;
  const [idle, setIdle] = useState(initialIdle);
  const eventsKey = events.join(' ');

  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), timeoutMs);
    const onActivity = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), timeoutMs);
    };
    const unsubscribe = subscribeToActivity(eventsKey.split(' ').filter(Boolean), onActivity);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [timeoutMs, eventsKey]);

  return idle;
}
