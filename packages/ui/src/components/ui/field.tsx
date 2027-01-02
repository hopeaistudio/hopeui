// SPDX-License-Identifier: MIT
'use client';

import { Field as BaseField } from '@base-ui/react/field';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Props for the Field root wrapper supporting both shorthand props and compound composition. */
export interface FieldProps extends Omit<
  React.ComponentPropsWithoutRef<typeof BaseField.Root>,
  'name' | 'invalid' | 'disabled' | 'className' | 'children'
> {
  /** Form field name propagated to nested controls. */
  name?: string;
  /** Marks the field as invalid for validation styling and ARIA state. */
  invalid?: boolean;
  /** Disables nested field controls when true. */
  disabled?: boolean;
  /** Shorthand label content rendered above children via FieldLabel. */
  label?: React.ReactNode;
  /** Shorthand helper text rendered below children via FieldDescription. */
  description?: React.ReactNode;
  /** Shorthand validation error content rendered below children via FieldError. */
  error?: React.ReactNode;
  /** Additional CSS classes merged onto the field container. */
  className?: string;
  /** Control or compound Field sub-components rendered inside the root. */
  children?: React.ReactNode;
}

/** Accessible form field container coordinating label, description, error, and control state. */
export const Field = React.forwardRef<HTMLDivElement, FieldProps>(function Field(
  { name, invalid, disabled, label, description, error, className, children, ...props },
  ref,
) {
  const hasError = Boolean(error);
  const resolvedInvalid = invalid ?? (hasError ? true : undefined);

  return (
    <BaseField.Root
      ref={ref}
      name={name}
      invalid={resolvedInvalid}
      disabled={disabled}
      className={cn('flex flex-col gap-1.5', className)}
      {...props}
    >
      {label !== undefined && label !== null && label !== false ? (
        <FieldLabel>{label}</FieldLabel>
      ) : null}
      {children}
      {description !== undefined && description !== null && description !== false ? (
        <FieldDescription>{description}</FieldDescription>
      ) : null}
      {hasError ? <FieldError match={Boolean(invalid || error)}>{error}</FieldError> : null}
    </BaseField.Root>
  );
});
Field.displayName = 'Field';

function mergeClassName<State>(
  base: string,
  className: string | ((state: State) => string | undefined) | undefined,
): string | ((state: State) => string) {
  if (typeof className === 'function') {
    return (state: State) => cn(base, className(state));
  }
  return cn(base, className);
}

/** Props for the FieldLabel component built on Base UI Field.Label. */
export type FieldLabelProps = React.ComponentPropsWithoutRef<typeof BaseField.Label>;

/** Accessible label automatically linked to the control inside an enclosing Field. */
export const FieldLabel = React.forwardRef<HTMLElement, FieldLabelProps>(function FieldLabel(
  { className, ...props },
  ref,
) {
  return (
    <BaseField.Label
      ref={ref}
      className={mergeClassName(
        'text-sm font-medium text-fg data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    />
  );
});
FieldLabel.displayName = 'FieldLabel';

/** Props for the FieldControl input built on Base UI Field.Control. */
export type FieldControlProps = React.ComponentPropsWithoutRef<typeof BaseField.Control>;

/** Styled form input control integrated with Field validation and accessibility context. */
export const FieldControl = React.forwardRef<HTMLElement, FieldControlProps>(function FieldControl(
  { className, ...props },
  ref,
) {
  return (
    <BaseField.Control
      ref={ref}
      className={mergeClassName(
        'w-full rounded-sm border border-line bg-field px-3 py-2 text-sm text-fg placeholder:text-fg-faint transition-colors focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 data-[invalid]:border-destructive data-[invalid]:focus-visible:ring-destructive',
        className,
      )}
      {...props}
    />
  );
});
FieldControl.displayName = 'FieldControl';

/** Props for the FieldDescription helper text built on Base UI Field.Description. */
export type FieldDescriptionProps = React.ComponentPropsWithoutRef<typeof BaseField.Description>;

/** Secondary helper paragraph automatically referenced by aria-describedby on the Field control. */
export const FieldDescription = React.forwardRef<HTMLParagraphElement, FieldDescriptionProps>(
  function FieldDescription({ className, ...props }, ref) {
    return (
      <BaseField.Description
        ref={ref}
        className={mergeClassName('text-xs text-fg-muted', className)}
        {...props}
      />
    );
  },
);
FieldDescription.displayName = 'FieldDescription';

/** Props for the FieldError validation message built on Base UI Field.Error. */
export type FieldErrorProps = React.ComponentPropsWithoutRef<typeof BaseField.Error>;

/** Validation error message displayed when the enclosing Field fails validation. */
export const FieldError = React.forwardRef<HTMLDivElement, FieldErrorProps>(function FieldError(
  { className, role = 'alert', ...props },
  ref,
) {
  return (
    <BaseField.Error
      ref={ref}
      role={role}
      className={mergeClassName('text-xs font-medium text-destructive', className)}
      {...props}
    />
  );
});
FieldError.displayName = 'FieldError';
