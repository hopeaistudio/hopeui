// SPDX-License-Identifier: MIT
'use client';

import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import { Minus, Plus } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the numeric stepper NumberInput built on Base UI NumberField. */
export interface NumberInputProps {
  /** Controlled numeric value, or null when empty. */
  value?: number | null;
  /** Initial numeric value when uncontrolled. */
  defaultValue?: number;
  /** Callback invoked when the numeric value changes. */
  onValueChange?: (value: number | null) => void;
  /** Minimum permitted numeric value. */
  min?: number;
  /** Maximum permitted numeric value. */
  max?: number;
  /** Increment and decrement step amount. */
  step?: number;
  /** Optional Intl.NumberFormat options for display formatting. */
  format?: Intl.NumberFormatOptions;
  /** Disables the input and stepper buttons when true. */
  disabled?: boolean;
  /** Prevents modifying the numeric value while preserving focusability. */
  readOnly?: boolean;
  /** Marks the field as required for form submission. */
  required?: boolean;
  /** Element identifier applied to the input for label association. */
  id?: string;
  /** Form submission field name. */
  name?: string;
  /** Accessible name applied directly to the numeric input. */
  'aria-label'?: string;
  /** Element ID reference naming the numeric input. */
  'aria-labelledby'?: string;
  /** Element ID reference describing the numeric input. */
  'aria-describedby'?: string;
  /** Additional CSS classes merged onto the number input wrapper. */
  className?: string;
}

/** Accessible numeric input with increment and decrement stepper buttons. */
export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      value,
      defaultValue,
      onValueChange,
      min,
      max,
      step,
      format,
      disabled,
      readOnly,
      required,
      id,
      name,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      className,
    },
    ref,
  ) {
    const { messages } = useHope();

    return (
      <BaseNumberField.Root
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange ? (nextValue) => onValueChange(nextValue) : undefined}
        min={min}
        max={max}
        step={step}
        format={format}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        id={id}
        name={name}
        className={cn('inline-flex flex-col', className)}
      >
        <BaseNumberField.Group className="inline-flex h-9 w-full items-center overflow-hidden rounded-sm border border-line bg-field transition-colors focus-within:border-primary focus-within:bg-field-focus focus-within:ring-2 focus-within:ring-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50">
          <BaseNumberField.Decrement
            aria-label={messages.numberInput.decrement}
            className="inline-flex h-full w-9 shrink-0 cursor-pointer items-center justify-center border-r border-line bg-panel-2 text-fg transition-colors hover:bg-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </BaseNumberField.Decrement>
          <BaseNumberField.Input
            ref={ref}
            {...(ariaLabel !== undefined ? { 'aria-label': ariaLabel } : {})}
            {...(ariaLabelledBy !== undefined ? { 'aria-labelledby': ariaLabelledBy } : {})}
            {...(ariaDescribedBy !== undefined ? { 'aria-describedby': ariaDescribedBy } : {})}
            className="h-full min-w-0 flex-1 bg-transparent px-3 py-1 text-center text-sm text-fg tabular-nums focus:outline-none disabled:cursor-not-allowed"
          />
          <BaseNumberField.Increment
            aria-label={messages.numberInput.increment}
            className="inline-flex h-full w-9 shrink-0 cursor-pointer items-center justify-center border-l border-line bg-panel-2 text-fg transition-colors hover:bg-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </BaseNumberField.Increment>
        </BaseNumberField.Group>
      </BaseNumberField.Root>
    );
  },
);
NumberInput.displayName = 'NumberInput';
