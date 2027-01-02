// SPDX-License-Identifier: MIT

'use client';

import { Switch as BaseSwitch } from '@base-ui/react/switch';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Props for the accessible binary Switch control built on Base UI Switch. */
export interface SwitchProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'onChange' | 'defaultChecked'
> {
  /** Controlled checked state. */
  checked?: boolean;
  /** Initial checked state when uncontrolled. */
  defaultChecked?: boolean;
  /** Callback invoked when the checked state changes. */
  onCheckedChange?: (checked: boolean) => void;
  /** Disables pointer and keyboard interaction when true. */
  disabled?: boolean;
  /** Marks the switch as required for form submission. */
  required?: boolean;
  /** Form submission field name. */
  name?: string;
  /** Value submitted with the owning form when checked. */
  value?: string;
  /** Element identifier used for label association. */
  id?: string;
  /** Additional CSS classes merged onto the switch root button. */
  className?: string;
}

/** Accessible toggle switch built on Base UI Switch implementing role="switch" and aria-checked. */
export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  {
    checked,
    defaultChecked,
    onCheckedChange,
    disabled,
    required,
    name,
    value,
    id,
    type = 'button',
    className,
    ...props
  },
  ref,
) {
  return (
    <BaseSwitch.Root
      ref={ref as React.Ref<HTMLElement>}
      render={<button type={type} />}
      nativeButton
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={onCheckedChange ? (nextChecked) => onCheckedChange(nextChecked) : undefined}
      disabled={disabled}
      required={required}
      name={name}
      value={value}
      id={id}
      className={cn(
        'inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-line bg-panel-2 p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas data-[checked]:border-primary data-[checked]:bg-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...(props as React.HTMLAttributes<HTMLElement>)}
    >
      <BaseSwitch.Thumb className="pointer-events-none block h-4.5 w-4.5 translate-x-0 rounded-full bg-fg-muted transition-transform data-[checked]:translate-x-4 data-[checked]:bg-on-primary" />
    </BaseSwitch.Root>
  );
});
Switch.displayName = 'Switch';
