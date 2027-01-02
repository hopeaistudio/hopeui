'use client';
// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';
import * as React from 'react';
import {
  useFormContext,
  type FieldError,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form';

/** Internal marker context verifying that form primitives render inside a `<Form>` provider. */
export const FormOwnershipContext = React.createContext<boolean>(false);

/** Contextual accessibility and validation metadata exposed by {@link useFormField}. */
export interface FormFieldContextValue {
  /** Field path name registered with `react-hook-form`. */
  name: string;
  /** Unique element ID associated with the `<Label htmlFor>` and form control `id`. */
  controlId: string;
  /** Unique element ID attached to the optional `<Label>` for `aria-labelledby` linkage. */
  labelId: string;
  /** Unique element ID attached to the optional helper description paragraph. */
  descriptionId: string;
  /** Unique element ID attached to the validation error alert paragraph. */
  errorId: string;
  /** Indicates whether a helper description is currently rendered. */
  hasDescription: boolean;
  /** Indicates whether the field currently has a validation error. */
  invalid: boolean;
  /** Active `react-hook-form` field error object, if present. */
  error?: FieldError;
}

/** Internal context providing active field metadata to descendants of {@link FormField}. */
export const FormFieldContext = React.createContext<FormFieldContextValue | null>(null);

/**
 * Returns the enclosing `react-hook-form` context from an ancestor `<Form>`, or throws
 * `HopeUIError('HUI-SHELL-FORM-001')` when invoked outside `<Form>`.
 */
export function useRequireFormContext<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>(consumerName: string): UseFormReturn<TFieldValues, TContext, TTransformedValues> {
  const insideForm = React.useContext(FormOwnershipContext);
  const formContext = useFormContext<TFieldValues, TContext, TTransformedValues>();
  if (!insideForm || !formContext) {
    throw new HopeUIError(
      'HUI-SHELL-FORM-001',
      `${consumerName} must be used inside a <Form> component.`,
    );
  }
  return formContext;
}

/**
 * Reads accessibility identifiers and validation state from the nearest enclosing
 * `<FormField>` inside a `<Form>`. Throws `HopeUIError('HUI-SHELL-FORM-001')` if called
 * outside `<Form>` or `<FormField>`.
 */
export function useFormField(): FormFieldContextValue {
  useRequireFormContext('useFormField');
  const fieldContext = React.useContext(FormFieldContext);
  if (!fieldContext) {
    throw new HopeUIError(
      'HUI-SHELL-FORM-001',
      'useFormField() must be called inside a <FormField> component.',
    );
  }
  return fieldContext;
}
