// SPDX-License-Identifier: MIT
'use client';

import { useEffect, type RefObject } from 'react';
import { getDocument } from './internal/dom.js';
import { useLatest } from './use-latest.js';

/**
 * One ref or a list of refs whose elements count as "inside" for {@link useClickOutside}.
 */
export type ClickOutsideRefs = RefObject<Element | null> | ReadonlyArray<RefObject<Element | null>>;

/**
 * Options for {@link useClickOutside}.
 */
export interface UseClickOutsideOptions {
  /** Whether the listener is active. Defaults to `true`. */
  enabled?: boolean;
}

/**
 * Calls `handler` when a pointer is pressed outside every element referenced by `refs`.
 *
 * Listens to `pointerdown` on `document` in the capture phase, so clicks inside children that stop
 * propagation are still classified correctly. Pass several refs when the logical component spans
 * multiple DOM subtrees (for example a trigger and a portalled popover). The latest `refs` and
 * `handler` are always used, and the listener is removed on unmount.
 *
 * @param refs - A ref or list of refs considered inside.
 * @param handler - Called with the originating event for outside presses.
 * @param options - Optional `enabled` flag.
 */
export function useClickOutside(
  refs: ClickOutsideRefs,
  handler: (event: PointerEvent) => void,
  options: UseClickOutsideOptions = {},
): void {
  const { enabled = true } = options;
  const refsRef = useLatest(refs);
  const handlerRef = useLatest(handler);

  useEffect(() => {
    const doc = getDocument();
    if (!enabled || !doc) {
      return undefined;
    }
    const listener = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      const current = refsRef.current;
      const list: ReadonlyArray<RefObject<Element | null>> = Array.isArray(current)
        ? current
        : [current as RefObject<Element | null>];
      const inside = list.some((ref) => ref.current?.contains(target) === true);
      if (!inside) {
        handlerRef.current(event);
      }
    };
    doc.addEventListener('pointerdown', listener, true);
    return () => doc.removeEventListener('pointerdown', listener, true);
  }, [enabled, refsRef, handlerRef]);
}
