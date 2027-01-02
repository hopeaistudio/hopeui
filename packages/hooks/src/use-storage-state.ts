// SPDX-License-Identifier: MIT
'use client';

import { getStorage, type StorageKind as CoreStorageKind } from '@hopeui/core';
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { SetStateAction } from 'react';
import { getWindow, noop } from './internal/dom.js';

/**
 * Web Storage area used by {@link useStorageState}.
 */
export type StorageKind = CoreStorageKind;

/**
 * Options for {@link useStorageState}. `validate`, `serialize`, and `deserialize` are read on the
 * first render only, like the initial value of `useState`.
 */
export interface UseStorageStateOptions<T> {
  /** Storage area. Defaults to `'local'` (`localStorage`). */
  storage?: StorageKind;
  /**
   * Type guard applied to every deserialized value. Values that fail validation are ignored and
   * the initial value is used instead. Strongly recommended, because storage content is untrusted.
   */
  validate?: (value: unknown) => value is T;
  /** Converts a value to a string. Defaults to `JSON.stringify`. */
  serialize?: (value: T) => string;
  /** Converts a stored string back to a value. Defaults to `JSON.parse`. */
  deserialize?: (raw: string) => unknown;
}

/**
 * Tuple returned by {@link useStorageState}: the value, a setter, and a remove function.
 */
export type UseStorageStateResult<T> = [
  value: T,
  setValue: (next: SetStateAction<T>) => void,
  remove: () => void,
];

interface StorageConfig<T> {
  initialValue: T;
  validate: ((value: unknown) => value is T) | undefined;
  serialize: (value: T) => string;
  deserialize: (raw: string) => unknown;
}

type MemoryOverride<T> = { id: string; hasValue: true; value: T } | { id: string; hasValue: false };

/** Same-tab subscribers; bounded by the number of mounted hook instances. */
const sameTabListeners = new Set<() => void>();

function notifySameTab(): void {
  for (const listener of [...sameTabListeners]) {
    listener();
  }
}

function readRaw(kind: StorageKind, key: string): string | null {
  try {
    return getStorage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function decode<T>(raw: string | null, config: StorageConfig<T>): T {
  if (raw === null) {
    return config.initialValue;
  }
  try {
    const parsed = config.deserialize(raw);
    if (config.validate && !config.validate(parsed)) {
      return config.initialValue;
    }
    return parsed as T;
  } catch {
    return config.initialValue;
  }
}

function defaultSerialize<T>(value: T): string {
  return JSON.stringify(value);
}

function defaultDeserialize(raw: string): unknown {
  return JSON.parse(raw);
}

/**
 * Persists a value in `localStorage` or `sessionStorage` and keeps every hook instance using the
 * same key in sync, both within the tab and across tabs (via the `storage` event).
 *
 * Safety and SSR behavior:
 * - The server render and the hydration render return `initialValue`; the stored value is read
 *   right after hydration, so markup never mismatches.
 * - Storage access errors (privacy mode, disabled storage, quota exceeded), serialization errors,
 *   corrupted data, and values rejected by `validate` silently fall back and never throw.
 * - When a write or serialization fails, the new value is kept in memory for this hook instance so
 *   the UI still updates, and clears automatically on the next successful write or cross-tab
 *   `storage` event for the key.
 *
 * Only store non-sensitive data such as UI preferences; never store credentials or tokens.
 *
 * @param key - Storage key.
 * @param initialValue - Value used when nothing valid is stored (read on the first render only).
 * @param options - Storage area, validator, and custom serializers.
 * @returns The value, a setter accepting a value or updater, and a function that removes the key.
 */
export function useStorageState<T>(
  key: string,
  initialValue: T,
  options: UseStorageStateOptions<T> = {},
): UseStorageStateResult<T> {
  const { storage = 'local' } = options;
  const [config] = useState<StorageConfig<T>>(() => ({
    initialValue,
    validate: options.validate,
    serialize: options.serialize ?? defaultSerialize,
    deserialize: options.deserialize ?? defaultDeserialize,
  }));
  const [override, setOverrideState] = useState<MemoryOverride<T> | null>(null);
  const overrideRef = useRef<MemoryOverride<T> | null>(null);
  const id = `${storage}:${key}`;

  const setOverride = useCallback((next: MemoryOverride<T> | null) => {
    overrideRef.current = next;
    setOverrideState(next);
  }, []);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const win = getWindow();
      if (!win) {
        return noop;
      }
      const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === key) {
          if (overrideRef.current?.id === id) {
            setOverride(null);
          }
          onStoreChange();
        }
      };
      sameTabListeners.add(onStoreChange);
      win.addEventListener('storage', onStorage);
      return () => {
        sameTabListeners.delete(onStoreChange);
        win.removeEventListener('storage', onStorage);
      };
    },
    [id, key, setOverride],
  );
  const getSnapshot = useCallback(() => readRaw(storage, key), [storage, key]);
  const storedRaw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const decodedStored = useMemo(() => decode(storedRaw, config), [storedRaw, config]);
  const value =
    override !== null && override.id === id
      ? override.hasValue
        ? override.value
        : config.initialValue
      : decodedStored;

  const write = useCallback(
    (nextRaw: string | null, fallbackOverride: MemoryOverride<T>) => {
      const area = getStorage(storage);
      try {
        if (!area) {
          throw new Error('Storage is unavailable.');
        }
        if (nextRaw === null) {
          area.removeItem(key);
        } else {
          area.setItem(key, nextRaw);
        }
        setOverride(null);
      } catch {
        setOverride(fallbackOverride);
      }
      notifySameTab();
    },
    [storage, key, setOverride],
  );

  const setValue = useCallback(
    (next: SetStateAction<T>) => {
      const currentOverride = overrideRef.current;
      const previous =
        currentOverride !== null && currentOverride.id === id
          ? currentOverride.hasValue
            ? currentOverride.value
            : config.initialValue
          : decode(readRaw(storage, key), config);
      const resolved =
        typeof next === 'function' ? (next as (previousValue: T) => T)(previous) : next;
      let encoded: unknown;
      try {
        encoded = config.serialize(resolved);
      } catch {
        setOverride({ id, hasValue: true, value: resolved });
        return;
      }
      if (typeof encoded === 'string') {
        write(encoded, { id, hasValue: true, value: resolved });
      } else {
        write(null, { id, hasValue: false });
      }
    },
    [id, storage, key, config, setOverride, write],
  );

  const remove = useCallback(() => write(null, { id, hasValue: false }), [id, write]);

  return [value, setValue, remove];
}

function getServerSnapshot(): string | null {
  return null;
}
