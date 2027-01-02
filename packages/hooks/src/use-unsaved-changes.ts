// SPDX-License-Identifier: MIT
'use client';

import { useEffect } from 'react';
import { getWindow } from './internal/dom.js';

/**
 * Asks the browser to show its native "leave site?" confirmation (via `beforeunload`) while
 * `hasUnsavedChanges` is `true`.
 *
 * Browsers display their own generic message; custom text is not supported. The listener is only
 * attached while there are unsaved changes, so pages stay eligible for the back/forward cache
 * otherwise. This hook does not intercept client-side router navigation.
 *
 * @param hasUnsavedChanges - Whether the page currently holds unsaved changes.
 */
export function useUnsavedChanges(hasUnsavedChanges: boolean): void {
  useEffect(() => {
    const win = getWindow();
    if (!hasUnsavedChanges || !win) {
      return undefined;
    }
    const listener = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Legacy browsers require a return value to show the prompt.
      event.returnValue = '';
    };
    win.addEventListener('beforeunload', listener);
    return () => win.removeEventListener('beforeunload', listener);
  }, [hasUnsavedChanges]);
}
