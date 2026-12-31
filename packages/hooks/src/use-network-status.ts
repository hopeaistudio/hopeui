// SPDX-License-Identifier: MIT
'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { getWindow, noop } from './internal/dom.js';

/**
 * Network status returned by {@link useNetworkStatus}.
 */
export interface NetworkStatus {
  /** Whether the browser reports network connectivity (`navigator.onLine`). */
  online: boolean;
}

function subscribe(onStoreChange: () => void): () => void {
  const win = getWindow();
  if (!win) {
    return noop;
  }
  win.addEventListener('online', onStoreChange);
  win.addEventListener('offline', onStoreChange);
  return () => {
    win.removeEventListener('online', onStoreChange);
    win.removeEventListener('offline', onStoreChange);
  };
}

function getSnapshot(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

function getServerSnapshot(): boolean {
  return true;
}

/**
 * Tracks browser connectivity through `navigator.onLine` and the `online` / `offline` events.
 * Reports `online: true` on the server and during hydration.
 *
 * Note that `navigator.onLine === true` only means a network interface is available, not that a
 * particular server is reachable.
 *
 * @returns The current network status.
 */
export function useNetworkStatus(): NetworkStatus {
  const online = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => ({ online }), [online]);
}
