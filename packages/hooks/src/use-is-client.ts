// SPDX-License-Identifier: MIT
'use client';

import { useSyncExternalStore } from 'react';

function subscribe(): () => void {
  return () => {};
}

function getClientSnapshot(): boolean {
  return true;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Returns `true` once the component is rendering on the client and `false` on the server and
 * during hydration.
 *
 * Implemented with `useSyncExternalStore`, so the hydration render matches the server output and
 * React re-renders with `true` immediately afterwards without a mismatch warning.
 *
 * @returns Whether the current render happens on the client after hydration.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
