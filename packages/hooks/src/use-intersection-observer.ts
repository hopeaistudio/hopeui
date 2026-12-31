// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useState, type RefCallback } from 'react';

/**
 * Options for {@link useIntersectionObserver}.
 */
export interface UseIntersectionObserverOptions {
  /** Intersection root. Defaults to the browser viewport. */
  root?: Element | Document | null;
  /** Margin around the root, using CSS margin syntax. */
  rootMargin?: string;
  /** Visibility ratio or ratios at which the observer reports. Defaults to `0`. */
  threshold?: number | readonly number[];
  /** Stop observing after the element becomes visible for the first time. Defaults to `false`. */
  once?: boolean;
}

/**
 * Result of {@link useIntersectionObserver}.
 */
export interface UseIntersectionObserverResult<T extends Element> {
  /** Callback ref to attach to the observed element. */
  ref: RefCallback<T>;
  /** The latest observer entry, or `null` before the first report. */
  entry: IntersectionObserverEntry | null;
  /** Whether the element currently intersects the root. */
  isIntersecting: boolean;
}

interface ObservedEntry<T extends Element> {
  node: T;
  entry: IntersectionObserverEntry;
}

/**
 * Observes the visibility of an element with `IntersectionObserver`.
 *
 * Attach the returned `ref` to the element. On the server and in environments without
 * `IntersectionObserver`, `entry` stays `null` and `isIntersecting` stays `false`. The observer is
 * disconnected when the element or options change and when the component unmounts.
 *
 * @param options - Root, root margin, thresholds, and the `once` flag.
 * @returns A callback ref, the latest entry, and the intersection state.
 */
export function useIntersectionObserver<T extends Element = HTMLElement>(
  options: UseIntersectionObserverOptions = {},
): UseIntersectionObserverResult<T> {
  const { root = null, rootMargin, threshold = 0, once = false } = options;
  const [node, setNode] = useState<T | null>(null);
  const [observed, setObserved] = useState<ObservedEntry<T> | null>(null);
  const thresholdKey = typeof threshold === 'number' ? String(threshold) : threshold.join(',');
  const activeEntry = observed?.node === node ? observed.entry : null;
  const frozen = once && activeEntry?.isIntersecting === true;

  const ref = useCallback<RefCallback<T>>((nextNode) => {
    setNode(nextNode);
    if (nextNode === null) {
      setObserved(null);
    }
  }, []);

  useEffect(() => {
    if (!node || frozen || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const thresholds = thresholdKey.split(',').map(Number);
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        if (latest && (latest.target == null || latest.target === node)) {
          setObserved({ node, entry: latest });
        }
      },
      { root, rootMargin, threshold: thresholds },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, frozen, root, rootMargin, thresholdKey]);

  return { ref, entry: activeEntry, isIntersecting: activeEntry?.isIntersecting ?? false };
}
