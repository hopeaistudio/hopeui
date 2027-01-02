'use client';
// SPDX-License-Identifier: MIT

import { useUnsavedChanges } from '@hopeui/hooks';
import { Alert, AlertTitle, cn, formatMessage, useHope } from '@hopeui/ui';
import * as React from 'react';
import {
  FormProvider,
  useFormState,
  type FieldErrors,
  type FieldValues,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormReturn,
} from 'react-hook-form';
import { FormOwnershipContext } from './form-context.js';

/** Props for the typed {@link Form} container integrating `FormProvider`, error summary, and unsaved-changes guard. */
export interface FormProps<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
> extends Omit<React.FormHTMLAttributes<HTMLFormElement>, 'onSubmit'> {
  /** `react-hook-form` controller returned by `useForm` or {@link useZodForm}. */
  form: UseFormReturn<TFieldValues, TContext, TTransformedValues>;
  /** Handler invoked with validated and transformed form values on successful submission. */
  onValidSubmit: SubmitHandler<TTransformedValues>;
  /** Optional handler invoked with validation errors when submission fails. */
  onInvalidSubmit?: SubmitErrorHandler<TFieldValues>;
  /** Renders a top destructive alert summarizing active validation error counts when true. */
  showErrorSummary?: boolean;
  /** Activates browser unsaved-changes leave protection while `formState.isDirty` is true. */
  warnOnUnsavedChanges?: boolean;
  /** Additional CSS classes merged onto the `<form>` element. */
  className?: string;
  /** Form fields and action controls. */
  children: React.ReactNode;
}

function countFieldErrors(errors: unknown): number {
  if (!errors || typeof errors !== 'object') {
    return 0;
  }
  if (Array.isArray(errors)) {
    const arrRecord = errors as unknown as Record<string, unknown>;
    let count = typeof arrRecord.message === 'string' || typeof arrRecord.type === 'string' ? 1 : 0;
    for (const item of errors) {
      count += countFieldErrors(item);
    }
    if (arrRecord.root) {
      count += countFieldErrors(arrRecord.root);
    }
    return count;
  }
  const record = errors as Record<string, unknown>;
  if (typeof record.message === 'string' || typeof record.type === 'string') {
    return 1;
  }
  let count = 0;
  for (const value of Object.values(record)) {
    if (value && typeof value === 'object') {
      count += countFieldErrors(value);
    }
  }
  return count;
}

/**
 * Strongly typed `<form noValidate>` wrapper providing `FormProvider`, optional top validation
 * error summary alerts, and automatic `useUnsavedChanges` leave protection when dirty.
 */
export function Form<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>({
  form,
  onValidSubmit,
  onInvalidSubmit,
  showErrorSummary = false,
  warnOnUnsavedChanges = false,
  className,
  children,
  ...rest
}: FormProps<TFieldValues, TContext, TTransformedValues>) {
  const { messages } = useHope();
  const { errors, isDirty } = useFormState({ control: form.control });

  useUnsavedChanges(Boolean(warnOnUnsavedChanges && isDirty));

  const errorCount = countFieldErrors(errors as FieldErrors<TFieldValues>);

  return (
    <FormOwnershipContext.Provider value={true}>
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(event) => {
            if (event.defaultPrevented) {
              return;
            }
            void form.handleSubmit(onValidSubmit, onInvalidSubmit)(event);
          }}
          className={cn('flex flex-col gap-4', className)}
          {...rest}
        >
          {warnOnUnsavedChanges && isDirty ? (
            <div role="status" aria-live="polite" className="sr-only">
              {messages.form.unsavedChangesWarning}
            </div>
          ) : null}

          {showErrorSummary && errorCount > 0 ? (
            <Alert variant="destructive">
              <AlertTitle>
                {formatMessage(messages.form.errorSummary, { count: errorCount })}
              </AlertTitle>
            </Alert>
          ) : null}

          {children}
        </form>
      </FormProvider>
    </FormOwnershipContext.Provider>
  );
}
Form.displayName = 'Form';
