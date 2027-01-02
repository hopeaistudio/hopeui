// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useLayoutEffect } from 'react';

/**
 * Runs `useLayoutEffect` in the browser and falls back to `useEffect` when no DOM is available
 * (for example during server rendering), so layout-synchronous work never runs on the server.
 *
 * The implementation is chosen once when the module is evaluated by checking `typeof window`,
 * which is safe in every JavaScript environment.
 */
export const useIsomorphicLayoutEffect: typeof useLayoutEffect =
  typeof window !== 'undefined' && typeof window.document !== 'undefined'
    ? useLayoutEffect
    : useEffect;
