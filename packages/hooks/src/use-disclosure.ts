// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useMemo } from 'react';
import { useControllableState } from './use-controllable-state.js';

/**
 * Options for {@link useDisclosure}.
 */
export interface UseDisclosureOptions {
  /** Initial open state in uncontrolled mode. Defaults to `false`. */
  defaultOpen?: boolean;
  /** Controlled open state. */
  open?: boolean;
  /** Called whenever the open state changes. */
  onOpenChange?: (open: boolean) => void;
}

/**
 * State and stable actions returned by {@link useDisclosure}.
 */
export interface UseDisclosureResult {
  /** Whether the disclosure is currently open. */
  isOpen: boolean;
  /** Opens the disclosure. */
  open: () => void;
  /** Closes the disclosure. */
  close: () => void;
  /** Toggles the disclosure. */
  toggle: () => void;
  /** Sets the open state explicitly. */
  setOpen: (open: boolean) => void;
}

/**
 * Manages the open state of dialogs, drawers, popovers, and other disclosure widgets. Supports
 * both uncontrolled (`defaultOpen`) and controlled (`open` + `onOpenChange`) usage.
 *
 * @param options - Initial or controlled open state and change callback.
 * @returns The open state and stable `open`, `close`, `toggle`, and `setOpen` actions.
 */
export function useDisclosure(options: UseDisclosureOptions = {}): UseDisclosureResult {
  const { defaultOpen = false, open: controlledOpen, onOpenChange } = options;
  const [isOpen, setIsOpen] = useControllableState<boolean>({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  const open = useCallback(() => setIsOpen(true), [setIsOpen]);
  const close = useCallback(() => setIsOpen(false), [setIsOpen]);
  const toggle = useCallback(() => setIsOpen((previous) => !previous), [setIsOpen]);
  const setOpen = useCallback((next: boolean) => setIsOpen(next), [setIsOpen]);

  return useMemo(
    () => ({ isOpen, open, close, toggle, setOpen }),
    [isOpen, open, close, toggle, setOpen],
  );
}
