'use client';
// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  Input,
  Label,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';

/** Props for the exact-match destructive {@link NameConfirmDialog}. */
export interface NameConfirmDialogProps {
  /** Controlled open state of the confirmation dialog. */
  open: boolean;
  /** Callback invoked when the dialog requests an open-state transition. */
  onOpenChange: (open: boolean) => void;
  /** Exact non-empty target name that the user must type verbatim to unlock confirmation. */
  expectedName: string;
  /** Modal heading summarizing the destructive operation. */
  title: string;
  /** Optional supporting warning text describing consequences of confirmation. */
  description?: string;
  /** Custom label for the confirm button; defaults to `messages.common.confirm`. */
  confirmLabel?: string;
  /** Custom label for the cancel button; defaults to `messages.common.cancel`. */
  cancelLabel?: string;
  /** Async or synchronous handler invoked after exact-name verification succeeds. */
  onConfirm: () => void | Promise<void>;
  /** Optional error callback invoked if `onConfirm` throws or rejects. */
  onError?: (error: unknown) => void;
  /** External pending indicator disabling confirmation while in flight. */
  loading?: boolean;
  /** Renders destructive styling on the confirm button when true. Defaults to `true`. */
  destructive?: boolean;
  /** Optional supplementary details rendered above the confirmation input. */
  children?: React.ReactNode;
}

/**
 * High-risk destructive confirmation dialog that throws `HopeUIError('HUI-SHELL-CONFIRM-001')`
 * if `expectedName` is empty or whitespace-only, requires strict `===` matching (without trimming),
 * and clears typed confirmation text on close or unmount.
 */
export function NameConfirmDialog({
  open,
  onOpenChange,
  expectedName,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onError,
  loading = false,
  destructive = true,
  children,
}: NameConfirmDialogProps) {
  if (typeof expectedName !== 'string' || expectedName.trim().length === 0) {
    throw new HopeUIError(
      'HUI-SHELL-CONFIRM-001',
      'NameConfirmDialog requires a non-empty expectedName string.',
    );
  }

  const { messages } = useHope();
  const inputId = React.useId();
  const mismatchId = React.useId();
  const [inputValue, setInputValue] = React.useState('');
  const [isPending, setIsPending] = React.useState(false);
  const pendingRef = React.useRef(false);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      setInputValue('');
    };
  }, []);

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setInputValue('');
    }
  }

  const isExactMatch = inputValue === expectedName;
  const showMismatch = inputValue.length > 0 && !isExactMatch;
  const isBusy = loading || isPending;
  const isConfirmDisabled = !isExactMatch || isBusy;

  const resolvedConfirmLabel = confirmLabel ?? messages.common.confirm;
  const resolvedCancelLabel = cancelLabel ?? messages.common.cancel;
  const promptText = formatMessage(messages.security.confirmNamePrompt, { name: expectedName });
  const mismatchText = formatMessage(messages.security.confirmNameMismatch, {
    name: expectedName,
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && (isBusy || pendingRef.current)) {
      return;
    }
    if (!nextOpen) {
      setInputValue('');
    }
    onOpenChange(nextOpen);
  };

  const handleConfirm = async () => {
    if (pendingRef.current || isConfirmDisabled) {
      return;
    }
    pendingRef.current = true;
    setIsPending(true);
    try {
      await onConfirm();
      if (mountedRef.current) {
        setInputValue('');
      }
      onOpenChange(false);
    } catch (error) {
      onError?.(error);
    } finally {
      pendingRef.current = false;
      if (mountedRef.current) {
        setIsPending(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="flex flex-col gap-3">
          {children}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={inputId}>{promptText}</Label>
            <Input
              id={inputId}
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={messages.security.confirmNamePlaceholder}
              autoComplete="off"
              spellCheck={false}
              disabled={isBusy}
              aria-invalid={showMismatch || undefined}
              aria-describedby={showMismatch ? mismatchId : undefined}
            />
            {showMismatch ? (
              <p id={mismatchId} role="alert" className="text-xs font-medium text-destructive">
                {mismatchText}
              </p>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={() => handleOpenChange(false)}
          >
            {resolvedCancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            disabled={isConfirmDisabled}
            aria-busy={isBusy || undefined}
            onClick={() => void handleConfirm()}
          >
            {resolvedConfirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
NameConfirmDialog.displayName = 'NameConfirmDialog';
