// SPDX-License-Identifier: MIT

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

/**
 * Default localStorage key prefix used to persist hidden table column keys.
 */
export const COLUMNS_STORAGE_KEY = 'hopeui-columns';

/**
 * Media query matching mobile viewport breakpoints (< 768px).
 */
export const MOBILE_QUERY = '(max-width: 767px)';

/**
 * Metadata describing a toggleable table column.
 */
export interface ColumnSpec {
  key: string;
  label: string;
  phone?: boolean;
  locked?: boolean;
}

/**
 * Runtime column visibility state and controls.
 */
export interface ColumnState {
  specs: readonly ColumnSpec[];
  hidden: ReadonlySet<string>;
  isMobile: boolean;
  isVisible: (key: string) => boolean;
  toggle: (key: string) => void;
  reset: () => void;
  hiddenCount: number;
  visibleCount: number;
  storageKey: string;
}

/**
 * Compute default hidden columns for narrow viewports.
 * Columns marked locked or phone remain visible by default.
 */
export function defaultMobileHidden(specs: readonly ColumnSpec[]): Set<string> {
  const hidden = new Set<string>();
  for (const spec of specs) {
    if (!spec.locked && !spec.phone) {
      hidden.add(spec.key);
    }
  }
  return hidden;
}

function buildEntryKey(tableId: string, storageKey: string): string {
  return `${storageKey}:${tableId}`;
}

/**
 * Read persisted hidden column keys for a table.
 * Returns null if storage is unavailable, unset, or corrupted.
 */
export function readHiddenColumns(
  tableId: string,
  specs: readonly ColumnSpec[],
  storageKey = COLUMNS_STORAGE_KEY,
): Set<string> | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(buildEntryKey(tableId, storageKey));
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    const allowed = new Set(specs.filter((s) => !s.locked).map((s) => s.key));
    const hidden = new Set<string>();
    for (const item of parsed) {
      if (typeof item === 'string' && allowed.has(item)) {
        hidden.add(item);
      }
    }
    return hidden;
  } catch {
    return null;
  }
}

function writeHiddenColumns(
  tableId: string,
  hidden: ReadonlySet<string> | null,
  storageKey: string,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const key = buildEntryKey(tableId, storageKey);
    if (hidden === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify([...hidden]));
    }
  } catch {
    // Ignore storage quota or privacy mode errors.
  }
}

function getMatches(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

/**
 * Subscribe to a media query indicating whether the viewport is in mobile range.
 */
export function useIsMobile(query = MOBILE_QUERY): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return () => {};
      }
      let mql: MediaQueryList;
      try {
        mql = window.matchMedia(query);
      } catch {
        return () => {};
      }
      mql.addEventListener('change', onStoreChange);
      return () => mql.removeEventListener('change', onStoreChange);
    },
    [query],
  );

  const getSnapshot = useCallback(() => getMatches(query), [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** Options for configuring useTableColumns storage persistence. */
export interface UseTableColumnsOptions {
  storageKey?: string;
}

/**
 * Manage responsive and persisted table column visibility.
 */
export function useTableColumns(
  tableId: string,
  specs: readonly ColumnSpec[],
  options?: UseTableColumnsOptions,
): ColumnState {
  const storageKey = options?.storageKey ?? COLUMNS_STORAGE_KEY;
  const isMobile = useIsMobile();

  const [storedHidden, setStoredHidden] = useState<Set<string> | null>(() =>
    readHiddenColumns(tableId, specs, storageKey),
  );

  const hidden = useMemo<ReadonlySet<string>>(() => {
    if (storedHidden !== null) {
      return storedHidden;
    }
    return isMobile ? defaultMobileHidden(specs) : new Set<string>();
  }, [storedHidden, isMobile, specs]);

  const lockedSet = useMemo(
    () => new Set(specs.filter((spec) => spec.locked).map((spec) => spec.key)),
    [specs],
  );

  const isVisible = useCallback(
    (key: string) => lockedSet.has(key) || !hidden.has(key),
    [hidden, lockedSet],
  );

  const toggle = useCallback(
    (key: string) => {
      if (lockedSet.has(key)) {
        return;
      }
      setStoredHidden((prev) => {
        const base = prev ?? (isMobile ? defaultMobileHidden(specs) : new Set<string>());
        const next = new Set(base);
        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        writeHiddenColumns(tableId, next, storageKey);
        return next;
      });
    },
    [isMobile, lockedSet, specs, storageKey, tableId],
  );

  const reset = useCallback(() => {
    setStoredHidden(null);
    writeHiddenColumns(tableId, null, storageKey);
  }, [storageKey, tableId]);

  const hiddenCount = useMemo(
    () => specs.filter((spec) => !spec.locked && hidden.has(spec.key)).length,
    [hidden, specs],
  );

  const visibleCount = Math.max(1, specs.length - hiddenCount);

  return {
    specs,
    hidden,
    isMobile,
    isVisible,
    toggle,
    reset,
    hiddenCount,
    visibleCount,
    storageKey,
  };
}
