'use client';
// SPDX-License-Identifier: MIT

import { Button, Drawer, DrawerContent, DrawerFooter, cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import {
  useFormState,
  type FieldValues,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormReturn,
} from 'react-hook-form';
import { Form } from './form.js';

/** Props for the slide-over {@link FormDrawer} component combining `Drawer` and `Form`. */
export interface FormDrawerProps<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
> {
  /** Controlled open state of the slide-over drawer. */
  open: boolean;
  /** Callback invoked when the drawer requests an open-state change. */
  onOpenChange: (open: boolean) => void;
  /** Required accessible heading displayed at the top of the drawer. */
  title: string;
  /** Optional description displayed below the drawer title. */
  description?: string;
  /** Edge from which the drawer slides in. Defaults to `'right'`. */
  side?: 'left' | 'right';
  /** `react-hook-form` controller returned by `useForm` or {@link useZodForm}. */
  form: UseFormReturn<TFieldValues, TContext, TTransformedValues>;
  /** Handler invoked with validated output data on submission. */
  onValidSubmit: SubmitHandler<TTransformedValues>;
  /** Optional handler invoked when validation fails. */
  onInvalidSubmit?: SubmitErrorHandler<TFieldValues>;
  /** Displays a Reset button in the sticky footer when true. Defaults to `false`. */
  showReset?: boolean;
  /** Custom submit button label; defaults to `messages.form.submit`. */
  submitLabel?: string;
  /** Custom label shown while submitting; defaults to `messages.form.submitting`. */
  submittingLabel?: string;
  /** Custom cancel button label; defaults to `messages.common.cancel`. */
  cancelLabel?: string;
  /** Custom reset button label; defaults to `messages.form.reset`. */
  resetLabel?: string;
  /** Displays the top validation error summary alert when true. */
  showErrorSummary?: boolean;
  /** Activates browser unsaved-changes protection while dirty. */
  warnOnUnsavedChanges?: boolean;
  /** Automatically closes the drawer after `onValidSubmit` resolves without throwing. */
  closeOnSubmitSuccess?: boolean;
  /** Additional CSS classes merged onto the `DrawerContent` panel. */
  className?: string;
  /** Form fields rendered inside the scrollable drawer body. */
  children: React.ReactNode;
}

/**
 * Slide-over form drawer combining `@hopeui/ui` `Drawer` (defaulting to `side="right"`)
 * with `<Form>` and a sticky Cancel / optional Reset / Submit footer bar.
 */
export function FormDrawer<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>({
  open,
  onOpenChange,
  title,
  description,
  side = 'right',
  form,
  onValidSubmit,
  onInvalidSubmit,
  showReset = false,
  submitLabel,
  submittingLabel,
  cancelLabel,
  resetLabel,
  showErrorSummary = false,
  warnOnUnsavedChanges = false,
  closeOnSubmitSuccess = false,
  className,
  children,
}: FormDrawerProps<TFieldValues, TContext, TTransformedValues>) {
  const { messages } = useHope();
  const { isSubmitting } = useFormState({ control: form.control });

  const handleValidSubmit: SubmitHandler<TTransformedValues> = async (data, event) => {
    await onValidSubmit(data, event);
    if (closeOnSubmitSuccess) {
      onOpenChange(false);
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side={side} title={title} description={description} className={cn(className)}>
        <Form
          form={form}
          onValidSubmit={handleValidSubmit}
          onInvalidSubmit={onInvalidSubmit}
          showErrorSummary={showErrorSummary}
          warnOnUnsavedChanges={warnOnUnsavedChanges}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto pb-4">{children}</div>
          <DrawerFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel ?? messages.common.cancel}
            </Button>
            {showReset ? (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => form.reset()}
              >
                {resetLabel ?? messages.form.reset}
              </Button>
            ) : null}
            <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting || undefined}>
              {isSubmitting
                ? (submittingLabel ?? messages.form.submitting)
                : (submitLabel ?? messages.form.submit)}
            </Button>
          </DrawerFooter>
        </Form>
      </DrawerContent>
    </Drawer>
  );
}
FormDrawer.displayName = 'FormDrawer';
