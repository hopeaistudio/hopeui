// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';

/**
 * Tuple returned by {@link useToggle}: the value, a stable toggle function, and a stable setter.
 */
export type UseToggleResult = [
  value: boolean,
  toggle: () => void,
  setValue: Dispatch<SetStateAction<boolean>>,
];

/**
 * Manages a boolean value with a stable toggle function.
 *
 * @param initialValue - Initial value. Defaults to `false`.
 * @returns The current value, a function that flips it, and a setter.
 */
export function useToggle(initialValue = false): UseToggleResult {
  const [value, setValue] = useState(initialValue);
  const toggle = useCallback(() => setValue((previous) => !previous), []);
  return [value, toggle, setValue];
}
