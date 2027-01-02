// SPDX-License-Identifier: MIT
'use client';

import { useRef, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect.js';

/**
 * Returns a stable ref object whose `current` property always holds the value passed on the most
 * recent committed render.
 *
 * The ref is updated in a layout effect, so read it from effects, event handlers, or timers rather
 * than during render.
 *
 * @param value - The value to track.
 * @returns A read-only ref object that stays referentially stable for the component lifetime.
 */
export function useLatest<T>(value: T): Readonly<RefObject<T>> {
  const ref = useRef(value);
  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
