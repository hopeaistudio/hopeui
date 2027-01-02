'use client';
// SPDX-License-Identifier: MIT

import { useIsomorphicLayoutEffect } from '@hopeui/hooks';
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
  type ScrollToOptions,
  type VirtualItem,
} from '@tanstack/virtual-core';
import * as React from 'react';

const DEFAULT_OVERSCAN = 8;
const DEFAULT_INITIAL_ROW_COUNT = 20;

/** Immutable virtual viewport snapshot exposed via `useSyncExternalStore`. */
export interface VirtualRowSnapshot {
  /** Currently visible and overscanned virtual row descriptors. */
  readonly items: readonly VirtualItem[];
  /** Total estimated or measured height of all rows in pixels. */
  readonly totalSize: number;
  /** Indicates whether the scroll container is actively scrolling. */
  readonly isScrolling: boolean;
}

/** Configuration options for the React Compiler-safe {@link useVirtualRows} hook. */
export interface UseVirtualRowsOptions {
  /** Total number of rows in the virtualized dataset. */
  count: number;
  /** Getter returning the scrollable container `HTMLDivElement`, or `null` before mount. */
  getScrollElement: () => HTMLDivElement | null;
  /** Function returning the estimated row height in pixels for a given row index. */
  estimateSize: (index: number) => number;
  /** Extra rows rendered above and below the viewport. Defaults to `8`. */
  overscan?: number;
  /** Enables virtualization calculations and DOM observers when true. Defaults to `true`. */
  enabled?: boolean;
  /** Number of static initial rows synthesized during SSR. Defaults to `20`. */
  initialRowCount?: number;
}

/** Return value of {@link useVirtualRows} combining immutable snapshot state and stable row helpers. */
export interface UseVirtualRowsResult {
  /** Visible virtual rows for the current scroll viewport. */
  readonly items: readonly VirtualItem[];
  /** Total scrollable content height in pixels. */
  readonly totalSize: number;
  /** Whether the viewport is actively scrolling. */
  readonly isScrolling: boolean;
  /** Ref callback passed to each rendered `<tr>` to measure dynamic row height. */
  readonly measureElement: (node: HTMLTableRowElement | null) => void;
  /** Imperatively scrolls the viewport to a target row index. */
  readonly scrollToIndex: (index: number, options?: ScrollToOptions) => void;
}

const EMPTY_SNAPSHOT: VirtualRowSnapshot = Object.freeze({
  items: Object.freeze([]),
  totalSize: 0,
  isScrolling: false,
});

function areSnapshotsEqual(
  prev: VirtualRowSnapshot,
  nextItems: readonly VirtualItem[],
  nextTotalSize: number,
  nextIsScrolling: boolean,
): boolean {
  if (
    prev.totalSize !== nextTotalSize ||
    prev.isScrolling !== nextIsScrolling ||
    prev.items.length !== nextItems.length
  ) {
    return false;
  }
  for (let i = 0; i < nextItems.length; i += 1) {
    const a = prev.items[i];
    const b = nextItems[i];
    if (
      !a ||
      !b ||
      a.key !== b.key ||
      a.index !== b.index ||
      a.start !== b.start ||
      a.end !== b.end ||
      a.size !== b.size
    ) {
      return false;
    }
  }
  return true;
}

/**
 * React Compiler-safe virtual row hook wrapping `@tanstack/virtual-core` via
 * `useRef`, `useIsomorphicLayoutEffect`, and `useSyncExternalStore` with deterministic SSR output.
 */
export function useVirtualRows({
  count,
  getScrollElement,
  estimateSize,
  overscan = DEFAULT_OVERSCAN,
  enabled = true,
  initialRowCount = DEFAULT_INITIAL_ROW_COUNT,
}: UseVirtualRowsOptions): UseVirtualRowsResult {
  const virtualizerRef = React.useRef<Virtualizer<HTMLDivElement, HTMLTableRowElement> | null>(
    null,
  );
  const listenersRef = React.useRef<Set<() => void>>(new Set());
  const snapshotRef = React.useRef<VirtualRowSnapshot | null>(null);

  const safeCount = enabled && count > 0 ? Math.floor(count) : 0;
  const safeInitialCount = Math.max(0, Math.min(safeCount, Math.floor(initialRowCount)));

  const serverSnapshot = React.useMemo<VirtualRowSnapshot>(() => {
    if (safeCount === 0) {
      return EMPTY_SNAPSHOT;
    }
    const items: VirtualItem[] = [];
    let offset = 0;
    for (let i = 0; i < safeInitialCount; i += 1) {
      const size = Math.max(1, estimateSize(i));
      items.push({
        key: i,
        index: i,
        start: offset,
        end: offset + size,
        size,
        lane: 0,
      });
      offset += size;
    }
    let totalSize = offset;
    for (let i = safeInitialCount; i < safeCount; i += 1) {
      totalSize += Math.max(1, estimateSize(i));
    }
    return {
      items,
      totalSize,
      isScrolling: false,
    };
  }, [safeCount, safeInitialCount, estimateSize]);

  const notify = React.useCallback(() => {
    for (const listener of [...listenersRef.current]) {
      listener();
    }
  }, []);

  const subscribe = React.useCallback((listener: () => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const getSnapshot = React.useCallback((): VirtualRowSnapshot => {
    if (!enabled || safeCount === 0) {
      return EMPTY_SNAPSHOT;
    }
    const instance = virtualizerRef.current;
    if (!instance) {
      return serverSnapshot;
    }
    const nextItems = instance.getVirtualItems();
    const nextTotalSize = instance.getTotalSize();
    const nextIsScrolling = instance.isScrolling;

    if (
      nextItems.length === 0 &&
      safeCount > 0 &&
      (instance.scrollRect === null || instance.scrollRect.height === 0)
    ) {
      return serverSnapshot;
    }

    const prev = snapshotRef.current;
    if (prev && areSnapshotsEqual(prev, nextItems, nextTotalSize, nextIsScrolling)) {
      return prev;
    }

    const next: VirtualRowSnapshot = {
      items: nextItems.slice(),
      totalSize: nextTotalSize,
      isScrolling: nextIsScrolling,
    };
    snapshotRef.current = next;
    return next;
  }, [enabled, safeCount, serverSnapshot]);

  const getServerSnapshot = React.useCallback(
    () => (enabled ? serverSnapshot : EMPTY_SNAPSHOT),
    [enabled, serverSnapshot],
  );

  useIsomorphicLayoutEffect(() => {
    if (!enabled || safeCount === 0) {
      virtualizerRef.current = null;
      snapshotRef.current = EMPTY_SNAPSHOT;
      notify();
      return undefined;
    }

    const initialHeight = Math.max(1, safeInitialCount) * Math.max(1, estimateSize(0));
    const options = {
      count: safeCount,
      getScrollElement,
      estimateSize,
      overscan,
      enabled,
      initialRect: { width: 0, height: initialHeight },
      observeElementRect,
      observeElementOffset,
      scrollToFn: elementScroll,
      onChange: () => {
        notify();
      },
    };

    let instance = virtualizerRef.current;
    if (!instance) {
      instance = new Virtualizer<HTMLDivElement, HTMLTableRowElement>(options);
      virtualizerRef.current = instance;
    } else {
      instance.setOptions(options);
    }

    const cleanup = instance._didMount();
    instance._willUpdate();
    notify();

    return () => {
      cleanup();
    };
  }, [enabled, safeCount, safeInitialCount, getScrollElement, estimateSize, overscan, notify]);

  const snapshot = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const measureElement = React.useCallback((node: HTMLTableRowElement | null) => {
    virtualizerRef.current?.measureElement(node);
  }, []);

  const scrollToIndex = React.useCallback((index: number, options?: ScrollToOptions) => {
    virtualizerRef.current?.scrollToIndex(index, options);
  }, []);

  return {
    items: snapshot.items,
    totalSize: snapshot.totalSize,
    isScrolling: snapshot.isScrolling,
    measureElement,
    scrollToIndex,
  };
}
