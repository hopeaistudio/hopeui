// SPDX-License-Identifier: MIT
'use client';

import { HopeUIError } from '@hopeui/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_ACTIVITY_EVENTS, subscribeToActivity } from './internal/dom.js';
import { useLatest } from './use-latest.js';

/**
 * Default `BroadcastChannel` name used by {@link useIdleLogout} to synchronize activity across
 * tabs.
 */
export const IDLE_SYNC_CHANNEL = 'hopeui-idle-sync';

/**
 * Minimum time between two activity broadcasts from the same tab, in milliseconds. Bursts of
 * activity are collapsed into one leading and one trailing message per interval.
 */
export const IDLE_BROADCAST_INTERVAL_MS = 1000;

/**
 * Message posted on the idle synchronization channel whenever a tab observes user activity.
 */
export interface IdleActivityMessage {
  /** Message discriminator. */
  type: 'ACTIVITY';
  /** Epoch milliseconds (`Date.now()`) at which the activity was observed. */
  ts: number;
}

/**
 * Options for {@link useIdleLogout}.
 */
export interface UseIdleLogoutOptions {
  /** Inactivity period, in milliseconds, after which `onLogout` is called. Must be positive. */
  timeoutMs: number;
  /**
   * Length of the warning window, in milliseconds, before the timeout. `onWarn` fires after
   * `timeoutMs - warningMs` milliseconds of inactivity. Values are clamped to `[0, timeoutMs]`;
   * `0` (the default) disables the warning.
   */
  warningMs?: number;
  /** Called once when the warning window starts, with the remaining time until logout. */
  onWarn?: (remainingMs: number) => void;
  /** Called once when the inactivity timeout elapses. */
  onLogout: () => void;
  /**
   * `BroadcastChannel` name used to synchronize activity across tabs. Defaults to
   * `'hopeui-idle-sync'`. Pass `null` to keep the timer local to this tab.
   */
  channelName?: string | null;
  /** Whether the timers run. Defaults to `true`. */
  enabled?: boolean;
  /**
   * DOM events (listened to on `window` in the capture phase) that count as activity. Defaults to
   * `pointerdown`, `pointermove`, `keydown`, `wheel`, `touchstart`, and `scroll`.
   */
  events?: readonly string[];
}

/**
 * State and actions returned by {@link useIdleLogout}.
 */
export interface UseIdleLogoutResult {
  /** Whether the warning window is active (between `onWarn` and either activity or logout). */
  isWarning: boolean;
  /**
   * Records activity as if the user had interacted: restarts the timers in this tab and
   * broadcasts the activity to other tabs. Useful for a "Stay signed in" button.
   */
  reset: () => void;
}

function isIdleActivityMessage(data: unknown): data is IdleActivityMessage {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { type?: unknown }).type === 'ACTIVITY' &&
    typeof (data as { ts?: unknown }).ts === 'number'
  );
}

/**
 * Signs the user out after a period of inactivity that is shared across all tabs of the origin.
 *
 * Behavior:
 * - Local activity (see `events`) restarts this tab's timers and broadcasts
 *   `{ type: 'ACTIVITY', ts }` on the `channelName` `BroadcastChannel`; every other tab using the
 *   same channel restarts its timers when it receives the message. Activity in any tab therefore
 *   keeps all tabs alive, and broadcasts are throttled to one leading and one trailing message per
 *   {@link IDLE_BROADCAST_INTERVAL_MS}.
 * - After `timeoutMs - warningMs` milliseconds without activity in any tab, `onWarn(warningMs)` is
 *   called and `isWarning` becomes `true`. Any further activity, local or remote, ends the warning
 *   and restarts the timers.
 * - After `timeoutMs` milliseconds without activity, `onLogout()` is called once. The hook then
 *   stays inert until it is re-enabled, its options change, or the component remounts.
 * - When `BroadcastChannel` is unavailable or cannot be opened, the hook silently degrades to a
 *   local, single-tab timer.
 *
 * The hook never reads, stores, or clears credentials: ending the session is entirely up to the
 * `onLogout` callback. Nothing runs on the server, and all listeners, timers, and the channel are
 * released on unmount. While enabled, a `timeoutMs` that is not a positive finite number throws
 * `HopeUIError` with code `HUI-UI-HOOK-001` so misconfigured auto-logout fails loudly.
 *
 * @param options - Timeout, warning window, callbacks, channel name, and activity events.
 * @returns The warning state and a `reset` function.
 */
export function useIdleLogout(options: UseIdleLogoutOptions): UseIdleLogoutResult {
  const {
    timeoutMs,
    warningMs = 0,
    onWarn,
    onLogout,
    channelName = IDLE_SYNC_CHANNEL,
    enabled = true,
    events = DEFAULT_ACTIVITY_EVENTS,
  } = options;
  const onWarnRef = useLatest(onWarn);
  const onLogoutRef = useLatest(onLogout);
  const [isWarning, setIsWarning] = useState(false);
  const resetRef = useRef<(() => void) | null>(null);
  const eventsKey = events.join(' ');

  if (enabled && !(Number.isFinite(timeoutMs) && timeoutMs > 0)) {
    throw new HopeUIError(
      'HUI-UI-HOOK-001',
      `useIdleLogout: timeoutMs must be a positive finite number, received ${String(timeoutMs)}`,
      { timeoutMs },
    );
  }

  useEffect(() => {
    if (!enabled || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      return undefined;
    }
    const warnLead = Number.isFinite(warningMs) ? Math.min(Math.max(warningMs, 0), timeoutMs) : 0;
    let warnTimer: ReturnType<typeof setTimeout> | undefined;
    let logoutTimer: ReturnType<typeof setTimeout> | undefined;
    let trailingTimer: ReturnType<typeof setTimeout> | undefined;
    let warningActive = false;
    let loggedOut = false;
    let lastBroadcastAt = Number.NEGATIVE_INFINITY;
    let channel: BroadcastChannel | null = null;

    const endWarning = () => {
      if (warningActive) {
        warningActive = false;
        setIsWarning(false);
      }
    };

    const clearTimers = () => {
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
      warnTimer = undefined;
      logoutTimer = undefined;
    };

    const startTimers = () => {
      clearTimers();
      if (warnLead > 0) {
        warnTimer = setTimeout(() => {
          warnTimer = undefined;
          warningActive = true;
          setIsWarning(true);
          onWarnRef.current?.(warnLead);
        }, timeoutMs - warnLead);
      }
      logoutTimer = setTimeout(() => {
        loggedOut = true;
        clearTimers();
        clearTimeout(trailingTimer);
        trailingTimer = undefined;
        endWarning();
        onLogoutRef.current();
      }, timeoutMs);
    };

    const restart = () => {
      if (loggedOut) {
        return;
      }
      endWarning();
      startTimers();
    };

    const postActivity = () => {
      lastBroadcastAt = Date.now();
      const message: IdleActivityMessage = { type: 'ACTIVITY', ts: lastBroadcastAt };
      try {
        channel?.postMessage(message);
      } catch {
        // A closed or failing channel degrades to local-only behavior.
      }
    };

    const broadcast = () => {
      if (!channel) {
        return;
      }
      const elapsed = Date.now() - lastBroadcastAt;
      if (elapsed >= IDLE_BROADCAST_INTERVAL_MS) {
        clearTimeout(trailingTimer);
        trailingTimer = undefined;
        postActivity();
        return;
      }
      if (trailingTimer === undefined) {
        trailingTimer = setTimeout(() => {
          trailingTimer = undefined;
          if (!loggedOut) {
            postActivity();
          }
        }, IDLE_BROADCAST_INTERVAL_MS - elapsed);
      }
    };

    const onLocalActivity = () => {
      if (loggedOut) {
        return;
      }
      restart();
      broadcast();
    };

    if (channelName !== null && typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(channelName);
        channel.onmessage = (event: MessageEvent) => {
          if (isIdleActivityMessage(event.data)) {
            restart();
          }
        };
      } catch {
        channel = null;
      }
    }

    const unsubscribe = subscribeToActivity(eventsKey.split(' ').filter(Boolean), onLocalActivity);
    resetRef.current = onLocalActivity;
    startTimers();

    return () => {
      clearTimers();
      clearTimeout(trailingTimer);
      unsubscribe();
      if (channel) {
        channel.onmessage = null;
        channel.close();
      }
      if (resetRef.current === onLocalActivity) {
        resetRef.current = null;
      }
      endWarning();
    };
  }, [enabled, timeoutMs, warningMs, channelName, eventsKey, onWarnRef, onLogoutRef]);

  const reset = useCallback(() => {
    resetRef.current?.();
  }, []);

  return useMemo(() => ({ isWarning, reset }), [isWarning, reset]);
}
