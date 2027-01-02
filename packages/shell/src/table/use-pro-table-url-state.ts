'use client';
// SPDX-License-Identifier: MIT

import { getWindow } from '@hopeui/core';
import { useIsomorphicLayoutEffect } from '@hopeui/hooks';
import { useHope } from '@hopeui/ui';
import * as React from 'react';

const searchParamListeners = new Set<() => void>();
const customAdapterPendingParams = new WeakMap<
  (...args: never[]) => unknown,
  { committed: string; pending: string }
>();

function readSharedPendingParams(
  customHook: ((...args: never[]) => unknown) | undefined,
  fallback: string,
): string {
  if (!customHook) {
    return getWindowSearchSnapshot().replace(/^\?/, '');
  }
  const entry = customAdapterPendingParams.get(customHook);
  return entry ? entry.pending : fallback;
}

function writeSharedPendingParams(
  customHook: ((...args: never[]) => unknown) | undefined,
  nextSerialized: string,
): void {
  if (!customHook) {
    return;
  }
  const existing = customAdapterPendingParams.get(customHook);
  if (existing) {
    existing.pending = nextSerialized;
  } else {
    customAdapterPendingParams.set(customHook, {
      committed: nextSerialized,
      pending: nextSerialized,
    });
  }
}

function notifySearchParamListeners(): void {
  for (const listener of [...searchParamListeners]) {
    listener();
  }
}

function subscribeWindowSearch(onStoreChange: () => void): () => void {
  const win = getWindow();
  if (!win) {
    return () => undefined;
  }
  searchParamListeners.add(onStoreChange);
  win.addEventListener('popstate', onStoreChange);
  return () => {
    searchParamListeners.delete(onStoreChange);
    win.removeEventListener('popstate', onStoreChange);
  };
}

function getWindowSearchSnapshot(): string {
  return getWindow()?.location?.search ?? '';
}

function getServerSearchSnapshot(): string {
  return '';
}

function useWindowSearchParams(): [URLSearchParams, (next: URLSearchParams) => void] {
  const search = React.useSyncExternalStore(
    subscribeWindowSearch,
    getWindowSearchSnapshot,
    getServerSearchSnapshot,
  );

  const params = React.useMemo(() => new URLSearchParams(search), [search]);

  const setParams = React.useCallback((next: URLSearchParams) => {
    const win = getWindow();
    if (!win) {
      return;
    }
    const serialized = next.toString();
    const nextUrl = `${win.location.pathname}${serialized ? `?${serialized}` : ''}${win.location.hash}`;
    try {
      win.history.replaceState(win.history.state, '', nextUrl);
    } catch {
      // Ignore history mutation errors in restricted sandboxes.
    }
    notifySearchParamListeners();
  }, []);

  return [params, setParams];
}

/** Normalized URL query state synchronized by {@link useProTableUrlState}. */
export interface ProTableUrlState {
  /** Current 1-indexed page number. */
  page: number;
  /** Number of rows requested per page. */
  pageSize: number;
  /** Optional opaque cursor token for cursor-paginated queries. */
  cursor?: string;
  /** Optional sort descriptor string (for example `'name:asc'`). */
  sort?: string;
  /** Active search filter string. */
  q: string;
}

/** Configuration options for {@link useProTableUrlState}. */
export interface UseProTableUrlStateOptions {
  /** Default 1-indexed page number when absent from URL. Defaults to `1`. */
  defaultPage?: number;
  /** Default page size when absent from URL. Defaults to `20`. */
  defaultPageSize?: number;
  /** Default sort descriptor when absent from URL. */
  defaultSort?: string;
  /** Default search query string when absent from URL. Defaults to `''`. */
  defaultQuery?: string;
  /** Optional prefix prepended to query parameter keys to namespace multiple tables on one page. */
  paramPrefix?: string;
}

/** State and mutators returned by {@link useProTableUrlState}. */
export interface UseProTableUrlStateResult {
  /** Current parsed table view parameters. */
  state: ProTableUrlState;
  /** Updates the `page` query parameter. */
  setPage: (page: number) => void;
  /** Updates `pageSize` and resets `page` back to `defaultPage`. */
  setPageSize: (pageSize: number) => void;
  /** Updates or clears the `cursor` query parameter. */
  setCursor: (cursor: string | undefined) => void;
  /** Updates or clears the `sort` query parameter. */
  setSort: (sort: string | undefined) => void;
  /** Updates the `q` search query parameter and resets `page` to `defaultPage`. */
  setQuery: (q: string) => void;
  /** Applies a partial batch update to URL state in a single history update. */
  updateState: (patch: Partial<ProTableUrlState>) => void;
  /** Resets all managed table query parameters back to defaults. */
  resetState: () => void;
}

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

/**
 * Bidirectional URL search-parameter hook for {@link ProTable} state (`page`, `pageSize`,
 * `cursor`, `sort`, `q`). Delegates to `HopeProvider`'s `router.useSearchParams` when provided
 * and falls back unconditionally to an SSR-safe `window.history.replaceState` implementation.
 */
export function useProTableUrlState({
  defaultPage = 1,
  defaultPageSize = 20,
  defaultSort,
  defaultQuery = '',
  paramPrefix = '',
}: UseProTableUrlStateOptions = {}): UseProTableUrlStateResult {
  const { router } = useHope();
  const customUseSearchParams = router.useSearchParams;
  const useActiveSearchParams = customUseSearchParams ?? useWindowSearchParams;
  const [searchParams, setSearchParams] = useActiveSearchParams();
  const committedSerialized = searchParams.toString();
  const latestParamsRef = React.useRef<string>(committedSerialized);

  useIsomorphicLayoutEffect(() => {
    latestParamsRef.current = committedSerialized;
    if (customUseSearchParams) {
      const existing = customAdapterPendingParams.get(customUseSearchParams);
      if (!existing || existing.committed !== committedSerialized) {
        customAdapterPendingParams.set(customUseSearchParams, {
          committed: committedSerialized,
          pending: committedSerialized,
        });
      }
    }
  }, [committedSerialized, customUseSearchParams]);

  const keys = React.useMemo(
    () => ({
      page: `${paramPrefix}page`,
      pageSize: `${paramPrefix}pageSize`,
      cursor: `${paramPrefix}cursor`,
      sort: `${paramPrefix}sort`,
      q: `${paramPrefix}q`,
    }),
    [paramPrefix],
  );

  const state = React.useMemo<ProTableUrlState>(() => {
    const page = parsePositiveInt(searchParams.get(keys.page), defaultPage);
    const pageSize = parsePositiveInt(searchParams.get(keys.pageSize), defaultPageSize);
    const rawCursor = searchParams.get(keys.cursor);
    const cursor = rawCursor && rawCursor.length > 0 ? rawCursor : undefined;
    const rawSort = searchParams.get(keys.sort);
    const sort = rawSort === null ? defaultSort : rawSort.length > 0 ? rawSort : undefined;
    const rawQuery = searchParams.get(keys.q);
    const q = rawQuery !== null ? rawQuery : defaultQuery;
    return { page, pageSize, cursor, sort, q };
  }, [searchParams, keys, defaultPage, defaultPageSize, defaultSort, defaultQuery]);

  const updateState = React.useCallback(
    (patch: Partial<ProTableUrlState>) => {
      const currentRaw = readSharedPendingParams(customUseSearchParams, latestParamsRef.current);
      const next = new URLSearchParams(currentRaw);

      if ('page' in patch) {
        const rawPage = patch.page;
        const flooredPage =
          typeof rawPage === 'number' && Number.isFinite(rawPage)
            ? Math.floor(rawPage)
            : defaultPage;
        if (flooredPage === defaultPage || flooredPage < 1) {
          next.delete(keys.page);
        } else {
          next.set(keys.page, String(flooredPage));
        }
      }

      if ('pageSize' in patch) {
        const rawSize = patch.pageSize;
        const flooredSize =
          typeof rawSize === 'number' && Number.isFinite(rawSize)
            ? Math.floor(rawSize)
            : defaultPageSize;
        if (flooredSize === defaultPageSize || flooredSize < 1) {
          next.delete(keys.pageSize);
        } else {
          next.set(keys.pageSize, String(flooredSize));
        }
      }

      if ('cursor' in patch) {
        if (!patch.cursor) {
          next.delete(keys.cursor);
        } else {
          next.set(keys.cursor, patch.cursor);
        }
      }

      if ('sort' in patch) {
        const nextSort = patch.sort && patch.sort.length > 0 ? patch.sort : undefined;
        if (nextSort === defaultSort) {
          next.delete(keys.sort);
        } else if (nextSort === undefined) {
          next.set(keys.sort, '');
        } else {
          next.set(keys.sort, nextSort);
        }
      }

      if ('q' in patch) {
        const nextQ = patch.q ?? defaultQuery;
        if (nextQ === defaultQuery) {
          next.delete(keys.q);
        } else {
          next.set(keys.q, nextQ);
        }
      }

      const serialized = next.toString();
      latestParamsRef.current = serialized;
      writeSharedPendingParams(customUseSearchParams, serialized);
      setSearchParams(next);
    },
    [
      customUseSearchParams,
      setSearchParams,
      keys,
      defaultPage,
      defaultPageSize,
      defaultSort,
      defaultQuery,
    ],
  );

  const setPage = React.useCallback((page: number) => updateState({ page }), [updateState]);
  const setPageSize = React.useCallback(
    (pageSize: number) => updateState({ pageSize, page: defaultPage }),
    [updateState, defaultPage],
  );
  const setCursor = React.useCallback(
    (cursor: string | undefined) => updateState({ cursor }),
    [updateState],
  );
  const setSort = React.useCallback(
    (sort: string | undefined) => updateState({ sort }),
    [updateState],
  );
  const setQuery = React.useCallback(
    (q: string) => updateState({ q, page: defaultPage }),
    [updateState, defaultPage],
  );

  const resetState = React.useCallback(() => {
    const currentRaw = readSharedPendingParams(customUseSearchParams, latestParamsRef.current);
    const next = new URLSearchParams(currentRaw);
    next.delete(keys.page);
    next.delete(keys.pageSize);
    next.delete(keys.cursor);
    next.delete(keys.sort);
    next.delete(keys.q);
    const serialized = next.toString();
    latestParamsRef.current = serialized;
    writeSharedPendingParams(customUseSearchParams, serialized);
    setSearchParams(next);
  }, [customUseSearchParams, setSearchParams, keys]);

  return {
    state,
    setPage,
    setPageSize,
    setCursor,
    setSort,
    setQuery,
    updateState,
    resetState,
  };
}
