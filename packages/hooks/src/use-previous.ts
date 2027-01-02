// SPDX-License-Identifier: MIT
'use client';

import { useState } from 'react';

interface PreviousState<T> {
  current: T;
  previous: T | undefined;
}

/**
 * Returns the previous distinct value of `value`.
 *
 * The result is `undefined` until `value` changes for the first time. Afterwards it holds the
 * value that was current before the most recent change (compared with `Object.is`). Re-renders
 * that do not change `value` keep returning the same previous value. The hook derives its result
 * from state rather than reading a ref during render, so it is safe under concurrent rendering.
 *
 * @param value - The value to track.
 * @returns The value before the most recent change, or `undefined`.
 */
export function usePrevious<T>(value: T): T | undefined {
  const [state, setState] = useState<PreviousState<T>>({ current: value, previous: undefined });
  if (!Object.is(state.current, value)) {
    setState({ current: value, previous: state.current });
    return state.current;
  }
  return state.previous;
}
