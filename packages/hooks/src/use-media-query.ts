// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { getWindow, noop } from './internal/dom.js';

function getMediaQueryList(query: string): MediaQueryList | null {
  const win = getWindow();
  if (!win || typeof win.matchMedia !== 'function') {
    return null;
  }
  try {
    return win.matchMedia(query);
  } catch {
    return null;
  }
}

/**
 * Subscribes to a CSS media query and returns whether it currently matches.
 *
 * Built on `useSyncExternalStore`: the server render and the hydration render return
 * `serverFallback`, and the client re-renders with the real value right after hydration. When
 * `matchMedia` is unavailable or the query is invalid, the hook returns `serverFallback`.
 *
 * @param query - A media query string such as `(min-width: 1024px)`.
 * @param serverFallback - Value used on the server, during hydration, and when matching is not
 *   possible. Defaults to `false`.
 * @returns Whether the media query matches.
 */
export function useMediaQuery(query: string, serverFallback = false): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const mediaQueryList = getMediaQueryList(query);
      if (!mediaQueryList) {
        return noop;
      }
      mediaQueryList.addEventListener('change', onStoreChange);
      return () => mediaQueryList.removeEventListener('change', onStoreChange);
    },
    [query],
  );

  const getSnapshot = useCallback(
    () => getMediaQueryList(query)?.matches ?? serverFallback,
    [query, serverFallback],
  );
  const getServerSnapshot = useCallback(() => serverFallback, [serverFallback]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
