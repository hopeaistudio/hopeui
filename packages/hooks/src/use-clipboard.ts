// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Options for {@link useClipboard}.
 */
export interface UseClipboardOptions {
  /** How long `copied` stays `true` after a successful copy, in milliseconds. Defaults to `2000`. */
  resetAfterMs?: number;
}

/**
 * State and actions returned by {@link useClipboard}.
 */
export interface UseClipboardResult {
  /** Writes `text` to the clipboard. Resolves to `true` on success and `false` on failure. */
  copy: (text: string) => Promise<boolean>;
  /** Whether the most recent copy succeeded within the last `resetAfterMs` milliseconds. */
  copied: boolean;
  /** The error from the most recent failed copy, or `null`. */
  error: Error | null;
  /** Resets `copied` and `error`. */
  reset: () => void;
}

/**
 * Copies text with the asynchronous Clipboard API (`navigator.clipboard.writeText`).
 *
 * `copy` never throws: failures (missing API, insecure context, denied permission) resolve to
 * `false` and are exposed through `error`. The reset timer is cleared on unmount.
 *
 * @param options - Optional `resetAfterMs` duration.
 * @returns The `copy` function, `copied` flag, last `error`, and `reset`.
 */
export function useClipboard(options: UseClipboardOptions = {}): UseClipboardResult {
  const { resetAfterMs = 2000 } = options;
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  const clearTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      clearTimer();
    };
  }, [clearTimer]);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    clearTimer();
    setCopied(false);
    setError(null);
  }, [clearTimer]);

  const copy = useCallback(
    async (text: string) => {
      const requestId = ++requestIdRef.current;
      clearTimer();
      const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
      if (!clipboard || typeof clipboard.writeText !== 'function') {
        if (mountedRef.current) {
          setCopied(false);
          setError(new Error('The Clipboard API is not available in this environment.'));
        }
        return false;
      }
      try {
        await clipboard.writeText(text);
        if (!mountedRef.current || requestIdRef.current !== requestId) {
          return true;
        }
        setError(null);
        setCopied(true);
        timerRef.current = setTimeout(() => {
          timerRef.current = undefined;
          setCopied(false);
        }, resetAfterMs);
        return true;
      } catch (caught) {
        if (!mountedRef.current || requestIdRef.current !== requestId) {
          return false;
        }
        setCopied(false);
        setError(caught instanceof Error ? caught : new Error(String(caught)));
        return false;
      }
    },
    [clearTimer, resetAfterMs],
  );

  return useMemo(() => ({ copy, copied, error, reset }), [copy, copied, error, reset]);
}
