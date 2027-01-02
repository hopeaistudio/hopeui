// SPDX-License-Identifier: MIT
'use client';

import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Check, Minus } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Props for the accessible Checkbox control built on Base UI Checkbox. */
export interface CheckboxProps extends Omit<
  React.ComponentPropsWithoutRef<typeof BaseCheckbox.Root>,
  | 'checked'
  | 'defaultChecked'
  | 'onCheckedChange'
  | 'indeterminate'
  | 'disabled'
  | 'required'
  | 'name'
  | 'value'
  | 'id'
  | 'className'
> {
  /** Controlled checked state. */
  checked?: boolean;
  /** Initial checked state when uncontrolled. */
  defaultChecked?: boolean;
  /** Callback invoked when the checked state changes. */
  onCheckedChange?: (checked: boolean) => void;
  /** Renders the mixed indeterminate state instead of checked or unchecked. */
  indeterminate?: boolean;
  /** Disables pointer and keyboard interaction when true. */
  disabled?: boolean;
  /** Marks the checkbox as required for form submission. */
  required?: boolean;
  /** Form submission field name. */
  name?: string;
  /** Value submitted with the owning form when checked. */
  value?: string;
  /** Element identifier used for label association. */
  id?: string;
  /** Additional CSS classes merged onto the checkbox root. */
  className?: string;
}

/** Accessible binary and indeterminate checkbox primitive built on Base UI Checkbox. */
export const Checkbox = React.forwardRef<HTMLElement, CheckboxProps>(function Checkbox(
  {
    checked,
    defaultChecked,
    onCheckedChange,
    indeterminate,
    disabled,
    required,
    name,
    value,
    id,
    className,
    ...props
  },
  ref,
) {
  return (
    <BaseCheckbox.Root
      ref={ref}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={onCheckedChange ? (nextChecked) => onCheckedChange(nextChecked) : undefined}
      indeterminate={indeterminate}
      disabled={disabled}
      required={required}
      name={name}
      value={value}
      id={id}
      className={cn(
        'inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-line bg-field text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas data-[checked]:bg-primary data-[checked]:border-primary data-[checked]:text-on-primary data-[indeterminate]:bg-primary data-[indeterminate]:border-primary data-[indeterminate]:text-on-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <BaseCheckbox.Indicator className="flex items-center justify-center text-current">
        {indeterminate ? (
          <Minus className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Check className="h-3 w-3" aria-hidden="true" />
        )}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
});
Checkbox.displayName = 'Checkbox';
