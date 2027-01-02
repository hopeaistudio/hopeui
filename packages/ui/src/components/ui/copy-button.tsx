// SPDX-License-Identifier: MIT
'use client';

import { useClipboard } from '@hopeui/hooks';
import { Check, Copy } from 'lucide-react';
import * as React from 'react';
import { useHope } from '../../provider.js';
import { Button, type ButtonProps } from './button.js';

/** Props for the clipboard-copying {@link CopyButton} action control. */
export interface CopyButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'value'
> {
  value: string;
  timeoutMs?: number;
  onCopied?: (value: string) => void;
  copyLabel?: string;
  copiedLabel?: string;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  disabled?: boolean;
}

/** Accessible button that copies text to the clipboard and announces completion via a live region. */
export const CopyButton = React.forwardRef<HTMLButtonElement, CopyButtonProps>(function CopyButton(
  {
    value,
    timeoutMs = 2000,
    onCopied,
    copyLabel,
    copiedLabel,
    variant = 'outline',
    size = 'sm',
    type = 'button',
    className,
    disabled = false,
    onClick,
    children,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const { copy, copied } = useClipboard({ resetAfterMs: timeoutMs });
  const resolvedCopyLabel = copyLabel ?? messages.common.copy;
  const resolvedCopiedLabel = copiedLabel ?? messages.common.copied;

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || disabled) {
      return;
    }
    const ok = await copy(value);
    if (ok) {
      onCopied?.(value);
    }
  };

  return (
    <>
      <Button
        ref={ref}
        type={type}
        variant={variant}
        size={size}
        disabled={disabled}
        className={className}
        onClick={(event) => {
          void handleClick(event);
        }}
        {...props}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{children ?? (copied ? resolvedCopiedLabel : resolvedCopyLabel)}</span>
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? resolvedCopiedLabel : ''}
      </span>
    </>
  );
});
CopyButton.displayName = 'CopyButton';
