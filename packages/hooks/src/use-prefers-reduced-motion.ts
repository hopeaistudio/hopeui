// SPDX-License-Identifier: MIT
'use client';

import { useMediaQuery } from './use-media-query.js';

/**
 * Returns whether the user has requested reduced motion via the
 * `(prefers-reduced-motion: reduce)` media feature. Returns `false` on the server and during
 * hydration.
 *
 * @returns `true` when reduced motion is preferred.
 */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}
