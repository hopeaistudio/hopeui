// SPDX-License-Identifier: MIT
'use client';

import { useSyncExternalStore } from 'react';
import { getDocument, noop } from './internal/dom.js';

/**
 * Visibility state of the current document.
 */
export type DocumentVisibility = 'visible' | 'hidden';

function subscribe(onStoreChange: () => void): () => void {
  const doc = getDocument();
  if (!doc) {
    return noop;
  }
  doc.addEventListener('visibilitychange', onStoreChange);
  return () => doc.removeEventListener('visibilitychange', onStoreChange);
}

function getSnapshot(): DocumentVisibility {
  return getDocument()?.visibilityState === 'hidden' ? 'hidden' : 'visible';
}

function getServerSnapshot(): DocumentVisibility {
  return 'visible';
}

/**
 * Returns the document visibility state and re-renders on `visibilitychange`. Returns `'visible'`
 * on the server and during hydration.
 *
 * @returns `'hidden'` when the page is in the background, otherwise `'visible'`.
 */
export function useDocumentVisibility(): DocumentVisibility {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
