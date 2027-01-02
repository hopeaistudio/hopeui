'use client';
// SPDX-License-Identifier: MIT

import { Label, cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import {
  Controller,
  type Control,
  type ControllerFieldState,
  type ControllerProps,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import {
  FormFieldContext,
  useRequireFormContext,
  type FormFieldContextValue,
} from './form-context.js';

/** Props injected into the {@link FormField} render-prop control callback. */
export type FormFieldRenderProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = ControllerRenderProps<TFieldValues, TName> & {
  /** Stable control identifier matching `<Label htmlFor>`. */
  id: string;
  /** Label element identifier for composite or SSR controls supporting `aria-labelledby`. */
  'aria-labelledby'?: string;
  /** Accessible invalid state synchronized with validation errors. */
  'aria-invalid': boolean;
  /** Space-separated description and error element IDs, or `undefined` when neither is present. */
  'aria-describedby': string | undefined;
  /** Marks the control as required for assistive technologies when `required` is true. */
  'aria-required'?: boolean;
};

/** Props for the accessible {@link FormField} controller wrapper. */
export interface FormFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> {
  /** Field path registered on the enclosing `<Form>`. */
  name: TName;
  /** Optional explicit `control` overriding the enclosing `FormProvider` control. */
  control?: Control<TFieldValues>;
  /** Visible `<Label>` content linked via `htmlFor`. */
  label?: React.ReactNode;
  /** Optional helper copy linked to the control via `aria-describedby`. */
  description?: React.ReactNode;
  /** Displays a required indicator and forwards `aria-required` when true. */
  required?: boolean;
  /** Optional inline validation rules forwarded to `Controller`. */
  rules?: ControllerProps<TFieldValues, TName>['rules'];
  /** Disables the controlled field when true. */
  disabled?: boolean;
  /** Additional CSS classes merged onto the field wrapper. */
  className?: string;
  /** Render prop receiving controlled field bindings and accessibility attributes. */
  children: (
    field: FormFieldRenderProps<TFieldValues, TName>,
    fieldState: ControllerFieldState,
  ) => React.ReactNode;
}

/**
 * Controlled form field built on `react-hook-form`'s `Controller` that automatically links
 * `<Label>`, helper descriptions, and validation alerts via `React.useId()` and throws
 * `HopeUIError('HUI-SHELL-FORM-001')` if rendered outside `<Form>`.
 */
export function FormField<TFieldValues extends FieldValues, TName extends FieldPath<TFieldValues>>({
  name,
  control,
  label,
  description,
  required = false,
  rules,
  disabled,
  className,
  children,
}: FormFieldProps<TFieldValues, TName>) {
  const form = useRequireFormContext<TFieldValues>('FormField');
  const { messages } = useHope();
  const baseId = React.useId();
  const controlId = `${baseId}-control`;
  const labelId = `${baseId}-label`;
  const descriptionId = `${baseId}-description`;
  const errorId = `${baseId}-error`;
  const resolvedControl = control ?? form.control;
  const hasLabel = label !== undefined && label !== null && label !== false;
  const hasDescription = description !== undefined && description !== null && description !== false;

  return (
    <Controller
      control={resolvedControl}
      name={name}
      rules={rules}
      disabled={disabled}
      render={({ field, fieldState }) => {
        const hasError = Boolean(fieldState.error);
        const errorMessage =
          typeof fieldState.error?.message === 'string' ? fieldState.error.message.trim() : '';
        const hasErrorMessage = errorMessage.length > 0;
        const ariaDescribedBy =
          [hasDescription ? descriptionId : null, hasErrorMessage ? errorId : null]
            .filter(Boolean)
            .join(' ') || undefined;

        const fieldContextValue: FormFieldContextValue = {
          name,
          controlId,
          labelId,
          descriptionId,
          errorId,
          hasDescription,
          invalid: hasError,
          error: fieldState.error,
        };

        const renderProps: FormFieldRenderProps<TFieldValues, TName> = {
          ...field,
          id: controlId,
          ...(hasLabel ? { 'aria-labelledby': labelId } : {}),
          'aria-invalid': hasError,
          'aria-describedby': ariaDescribedBy,
          ...(required ? { 'aria-required': true } : {}),
        };

        return (
          <FormFieldContext.Provider value={fieldContextValue}>
            <div className={cn('flex flex-col gap-1.5', className)}>
              {hasLabel ? (
                <Label id={labelId} htmlFor={controlId}>
                  <span>{label}</span>
                  {required ? (
                    <>
                      <span aria-hidden="true" className="ml-1 text-destructive">
                        *
                      </span>
                      <span className="sr-only"> ({messages.form.requiredIndicator})</span>
                    </>
                  ) : null}
                </Label>
              ) : null}

              {children(renderProps, fieldState)}

              {hasDescription ? (
                <p id={descriptionId} className="text-xs text-fg-muted">
                  {description}
                </p>
              ) : null}

              {hasErrorMessage ? (
                <p id={errorId} role="alert" className="text-xs font-medium text-destructive">
                  {errorMessage}
                </p>
              ) : null}
            </div>
          </FormFieldContext.Provider>
        );
      }}
    />
  );
}
FormField.displayName = 'FormField';
