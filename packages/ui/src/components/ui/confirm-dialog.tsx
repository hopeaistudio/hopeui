// SPDX-License-Identifier: MIT

'use client';

import * as React from 'react';
import { useHope } from '../../provider.js';
import { Button } from './button.js';
import { Dialog, DialogContent, DialogFooter } from './dialog.js';

/** Props for the controlled ConfirmDialog modal component. */
export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  /** Optional error callback invoked if `onConfirm` throws or rejects. */
  onError?: (error: unknown) => void;
  /** External pending state that disables confirmation and marks the button busy. */
  loading?: boolean;
  destructive?: boolean;
  confirmDisabled?: boolean;
  children?: React.ReactNode;
}

/** Accessible confirmation modal with async re-entrancy guard, error handling, and destructive styling. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onError,
  loading = false,
  destructive = false,
  confirmDisabled = false,
  children,
}: ConfirmDialogProps) {
  const { messages } = useHope();
  const [isPending, setIsPending] = React.useState(false);
  const pendingRef = React.useRef(false);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const resolvedConfirmLabel = confirmLabel ?? messages.common.confirm;
  const resolvedCancelLabel = cancelLabel ?? messages.common.cancel;
  const isBusy = loading || isPending;
  const isConfirmDisabled = confirmDisabled || isBusy;

  const handleConfirm = async () => {
    if (pendingRef.current || isConfirmDisabled) {
      return;
    }
    pendingRef.current = true;
    setIsPending(true);
    try {
      await onConfirm();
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        {children}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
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
