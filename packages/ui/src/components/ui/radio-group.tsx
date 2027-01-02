// SPDX-License-Identifier: MIT
'use client';

import {
  Radio as BaseRadio,
  type RadioRootProps as BaseRadioRootProps,
} from '@base-ui/react/radio';
import {
  RadioGroup as BaseRadioGroup,
  type RadioGroupProps as BaseRadioGroupProps,
} from '@base-ui/react/radio-group';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Props for the RadioGroup container built on Base UI RadioGroup. */
export interface RadioGroupProps extends Omit<
  BaseRadioGroupProps<string>,
  'ref' | 'value' | 'defaultValue' | 'onValueChange' | 'disabled' | 'name' | 'className'
> {
  /** Controlled selected radio value. */
  value?: string;
  /** Initial selected radio value when uncontrolled. */
  defaultValue?: string;
  /** Callback invoked when the selected radio value changes. */
  onValueChange?: (value: string) => void;
  /** Visual and ARIA layout orientation for the group items. */
  orientation?: 'horizontal' | 'vertical';
  /** Disables all radio items within the group when true. */
  disabled?: boolean;
  /** Form submission field name shared by items in the group. */
  name?: string;
  /** Additional CSS classes merged onto the radio group container. */
  className?: string;
}

/** Accessible radio button group managing single selection and arrow-key navigation. */
export const RadioGroup = React.forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
  {
    value,
    defaultValue,
    onValueChange,
    orientation = 'vertical',
    disabled,
    name,
    className,
    ...props
  },
  ref,
) {
  return (
    <BaseRadioGroup<string>
      ref={ref}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange ? (nextValue) => onValueChange(nextValue) : undefined}
      disabled={disabled}
      name={name}
      aria-orientation={orientation}
      className={cn(
        orientation === 'horizontal'
          ? 'flex flex-row flex-wrap items-center gap-4'
          : 'flex flex-col gap-2',
        className,
      )}
      {...props}
    />
  );
});
RadioGroup.displayName = 'RadioGroup';

/** Props for an individual RadioGroupItem option built on Base UI Radio. */
export interface RadioGroupItemProps extends Omit<
  BaseRadioRootProps<string>,
  'ref' | 'value' | 'disabled' | 'id' | 'className'
> {
  /** Unique string value identifying this option inside its RadioGroup. */
  value: string;
  /** Disables this individual radio option when true. */
  disabled?: boolean;
  /** Element identifier used for label association. */
  id?: string;
  /** Additional CSS classes merged onto the radio indicator button. */
  className?: string;
}

/** Individual selectable radio option rendered inside a RadioGroup. */
export const RadioGroupItem = React.forwardRef<HTMLSpanElement, RadioGroupItemProps>(
  function RadioGroupItem({ value, disabled, id, className, ...props }, ref) {
    return (
      <BaseRadio.Root<string>
        ref={ref}
        value={value}
        disabled={disabled}
        id={id}
        className={cn(
          'inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-field transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas data-[checked]:border-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
          className,
        )}
        {...props}
      >
        <BaseRadio.Indicator className="flex items-center justify-center">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
        </BaseRadio.Indicator>
      </BaseRadio.Root>
    );
  },
);
RadioGroupItem.displayName = 'RadioGroupItem';
