// SPDX-License-Identifier: MIT
'use client';

import { useMediaQuery } from './use-media-query.js';

/**
 * Operating system color scheme preference.
 */
export type ColorSchemePreference = 'light' | 'dark';

/**
 * Returns the user's preferred color scheme from the `(prefers-color-scheme: dark)` media feature.
 * Returns `'light'` on the server, during hydration, and when the preference cannot be read.
 *
 * @returns `'dark'` when a dark color scheme is preferred, otherwise `'light'`.
 */
export function usePrefersColorScheme(): ColorSchemePreference {
  return useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light';
}
