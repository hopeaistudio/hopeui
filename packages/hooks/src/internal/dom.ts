// SPDX-License-Identifier: MIT

import { getWindow } from '@hopeui/core';

export { getDocument, getWindow } from '@hopeui/core';

/**
 * A function that does nothing; used as an unsubscribe placeholder.
 */
export function noop(): void {}

/**
 * Default DOM events that count as user activity for idle detection.
 */
export const DEFAULT_ACTIVITY_EVENTS: readonly string[] = [
  'pointerdown',
  'pointermove',
  'keydown',
  'wheel',
  'touchstart',
  'scroll',
];

/**
 * Subscribes `listener` to every event in `events` on `window` (capture phase, passive) and returns
 * an unsubscribe function. Returns a no-op unsubscribe when no `window` is available.
 */
export function subscribeToActivity(events: readonly string[], listener: () => void): () => void {
  const win = getWindow();
  if (!win) {
    return noop;
  }
  const options: AddEventListenerOptions = { capture: true, passive: true };
  for (const eventName of events) {
    win.addEventListener(eventName, listener, options);
  }
  return () => {
    for (const eventName of events) {
      win.removeEventListener(eventName, listener, options);
    }
  };
}
