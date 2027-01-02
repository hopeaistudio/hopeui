// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState, type RefCallback } from 'react';

/**
 * Width and height of an element in CSS pixels.
 */
export interface ElementSize {
  /** Content box width. */
  width: number;
  /** Content box height. */
  height: number;
}

/**
 * Result of {@link useElementSize}: a callback ref plus the measured size.
 */
export interface UseElementSizeResult<T extends Element> extends ElementSize {
  /** Callback ref to attach to the element that should be measured. */
  ref: RefCallback<T>;
}

/**
 * Measures the content box of an element with `ResizeObserver`.
 *
 * Attach the returned `ref` to the element. The size is `0 x 0` on the server, before the element
 * mounts, and in environments without `ResizeObserver`. The observer is disconnected when the
 * element changes or the component unmounts.
 *
 * @returns A callback ref and the latest `width` and `height`.
 */
export function useElementSize<T extends Element = HTMLElement>(): UseElementSizeResult<T> {
  const [node, setNode] = useState<T | null>(null);
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });

  useEffect(() => {
    if (!node || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      const { width, height } = entry.contentRect;
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return { ref: setNode, width: size.width, height: size.height };
}
