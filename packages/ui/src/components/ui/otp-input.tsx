// SPDX-License-Identifier: MIT
'use client';

import { OTPField as BaseOTPField } from '@base-ui/react/otp-field';
import * as React from 'react';
import { formatMessage } from '../../i18n/messages.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the segmented one-time passcode OTPInput built on Base UI OTPField. */
export interface OTPInputProps {
  /** Number of passcode digit slots to render. Defaults to 6. */
  length?: number;
  /** Controlled passcode value string. */
  value?: string;
  /** Initial passcode value string when uncontrolled. */
  defaultValue?: string;
  /** Callback invoked whenever the passcode value changes. */
  onValueChange?: (value: string) => void;
  /** Callback invoked once all slots are filled or a complete code is pasted. */
  onComplete?: (value: string) => void;
  /** Disables all slot inputs when true. */
  disabled?: boolean;
  /** Accessible group label describing the verification code input. */
  label?: string;
  /** Element identifier applied to the first slot input. */
  id?: string;
  /** Form submission field name for the hidden full-value input. */
  name?: string;
  /** Additional CSS classes merged onto the slot group container. */
  className?: string;
}

/** Accessible multi-slot one-time passcode input with paste and keyboard navigation support. */
export const OTPInput = React.forwardRef<HTMLDivElement, OTPInputProps>(function OTPInput(
  {
    length = 6,
    value,
    defaultValue,
    onValueChange,
    onComplete,
    disabled,
    label,
    id,
    name,
    className,
  },
  ref,
) {
  const { messages } = useHope();
  const slotCount = Math.max(1, Math.floor(length));

  return (
    <BaseOTPField.Root
      ref={ref}
      length={slotCount}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange ? (nextValue) => onValueChange(nextValue) : undefined}
      onValueComplete={onComplete ? (completedValue) => onComplete(completedValue) : undefined}
      disabled={disabled}
      id={id}
      name={name}
      aria-label={label ?? messages.otpInput.label}
      className={cn('inline-flex items-center gap-2', className)}
    >
      {Array.from({ length: slotCount }, (_, index) => (
        <BaseOTPField.Input
          key={index}
          aria-label={formatMessage(messages.otpInput.digit, {
            index: index + 1,
            total: slotCount,
          })}
          className="h-10 w-10 rounded-sm border border-line bg-field text-center text-base font-medium text-fg tabular-nums transition-colors focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
        />
      ))}
    </BaseOTPField.Root>
  );
});
OTPInput.displayName = 'OTPInput';
