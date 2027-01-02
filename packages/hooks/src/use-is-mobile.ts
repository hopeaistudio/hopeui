// SPDX-License-Identifier: MIT
'use client';

import { useMediaQuery } from './use-media-query.js';

/**
 * Default mobile viewport media query: viewports narrower than 768px.
 */
export const MOBILE_QUERY = '(max-width: 767px)';

/**
 * Returns whether the viewport is in the mobile range (narrower than 768px by default). Returns
 * `false` on the server and during hydration.
 *
 * @param query - Media query to evaluate. Defaults to {@link MOBILE_QUERY}.
 * @returns `true` when the viewport matches the mobile query.
 */
export function useIsMobile(query: string = MOBILE_QUERY): boolean {
  return useMediaQuery(query);
}
