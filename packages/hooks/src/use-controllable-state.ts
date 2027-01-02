// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useRef, useState, type SetStateAction } from 'react';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect.js';

/**
 * Options for {@link useControllableState}.
 */
export interface UseControllableStateOptions<T> {
  /** Controlled value. When it is not `undefined` the hook operates in controlled mode. */
  value?: T;
  /** Initial value used in uncontrolled mode. */
  defaultValue: T;
  /** Called whenever the setter produces a value different (by `Object.is`) from the current one. */
  onChange?: (value: T) => void;
}

/**
 * Tuple returned by {@link useControllableState}: the current value and a setter.
 */
export type UseControllableStateResult<T> = [value: T, setValue: (next: SetStateAction<T>) => void];

/**
 * Manages a value that can be either controlled by a parent (`value` + `onChange`) or kept as
 * internal state (`defaultValue`), following the common React component pattern.
 *
 * The setter accepts a value or an updater function, skips updates that are `Object.is` equal to
 * the current value, updates internal state only in uncontrolled mode, and always notifies
 * `onChange` for real changes.
 *
 * @param options - Controlled value, uncontrolled default value, and change callback.
 * @returns The current value and a stable setter.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: UseControllableStateOptions<T>): UseControllableStateResult<T> {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const isControlled = value !== undefined;
  const currentValue = isControlled ? (value as T) : internalValue;

  const currentRef = useRef(currentValue);
  const controlledRef = useRef(isControlled);
  const onChangeRef = useRef(onChange);
  useIsomorphicLayoutEffect(() => {
    currentRef.current = currentValue;
    controlledRef.current = isControlled;
    onChangeRef.current = onChange;
  });

  const setValue = useCallback((next: SetStateAction<T>) => {
    const previous = currentRef.current;
    const resolved =
      typeof next === 'function' ? (next as (previousValue: T) => T)(previous) : next;
    if (Object.is(resolved, previous)) {
      return;
    }
    if (!controlledRef.current) {
      currentRef.current = resolved;
      setInternalValue(resolved);
    }
    onChangeRef.current?.(resolved);
  }, []);

  return [currentValue, setValue];
}
