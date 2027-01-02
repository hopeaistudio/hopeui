'use client';
// SPDX-License-Identifier: MIT

import { useControllableState } from '@hopeui/hooks';
import { Button, cn, formatMessage, useHope } from '@hopeui/ui';
import * as React from 'react';
import {
  useFormState,
  type FieldPath,
  type FieldValues,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormReturn,
} from 'react-hook-form';
import { Form } from './form.js';

/** Step descriptor rendered by {@link FormWizard}. */
export interface FormWizardStep<TFieldValues extends FieldValues> {
  /** Stable identifier for the step. */
  id: string;
  /** Visible step title shown in the ordered step indicator. */
  title: string;
  /** Optional description rendered beneath the step title. */
  description?: string;
  /** Subset of field paths validated via `form.trigger(fields)` before advancing to the next step. */
  fields?: readonly FieldPath<TFieldValues>[];
  /** Step form fields rendered while this step is active. */
  content: React.ReactNode;
}

/** Props for the multi-step {@link FormWizard} component. */
export interface FormWizardProps<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
> {
  /** `react-hook-form` controller returned by `useForm` or {@link useZodForm}. */
  form: UseFormReturn<TFieldValues, TContext, TTransformedValues>;
  /** Ordered sequence of wizard steps. */
  steps: readonly FormWizardStep<TFieldValues>[];
  /** Handler invoked with validated output values on final step submission. */
  onValidSubmit: SubmitHandler<TTransformedValues>;
  /** Optional handler invoked if final submission fails validation. */
  onInvalidSubmit?: SubmitErrorHandler<TFieldValues>;
  /** Controlled 0-based active step index. */
  step?: number;
  /** Initial 0-based step index when uncontrolled. Defaults to `0`. */
  initialStep?: number;
  /** Callback invoked whenever the active step index changes. */
  onStepChange?: (stepIndex: number) => void;
  /** Custom previous button label; defaults to `messages.form.previousStep`. */
  previousLabel?: string;
  /** Custom next button label; defaults to `messages.form.nextStep`. */
  nextLabel?: string;
  /** Custom finish button label; defaults to `messages.form.finish`. */
  finishLabel?: string;
  /** Displays the top validation error summary alert when true. */
  showErrorSummary?: boolean;
  /** Activates browser unsaved-changes leave protection while dirty. */
  warnOnUnsavedChanges?: boolean;
  /** Additional CSS classes merged onto the outer `<Form>` element. */
  className?: string;
}

/**
 * Multi-step form wizard featuring an accessible `<ol>` progress indicator (`aria-current="step"`),
 * per-step validation via `form.trigger(currentStep.fields)` prior to advancing, and final
 * submission on the last step.
 */
export function FormWizard<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>({
  form,
  steps,
  onValidSubmit,
  onInvalidSubmit,
  step,
  initialStep = 0,
  onStepChange,
  previousLabel,
  nextLabel,
  finishLabel,
  showErrorSummary = false,
  warnOnUnsavedChanges = false,
  className,
}: FormWizardProps<TFieldValues, TContext, TTransformedValues>) {
  const { messages } = useHope();
  const { isSubmitting } = useFormState({ control: form.control });
  const [validatingStep, setValidatingStep] = React.useState(false);

  const clampedInitial = Math.max(0, Math.min(initialStep, Math.max(0, steps.length - 1)));
  const [rawStep, setRawStep] = useControllableState<number>({
    value: step,
    defaultValue: clampedInitial,
    onChange: onStepChange,
  });

  if (steps.length === 0) {
    return null;
  }

  const currentIndex = Math.max(0, Math.min(rawStep, steps.length - 1));
  const currentStep = steps[currentIndex];
  if (!currentStep) {
    return null;
  }

  const isFirst = currentIndex === 0;
  const isLast = currentIndex === steps.length - 1;
  const stepOfText = formatMessage(messages.form.stepOf, {
    current: currentIndex + 1,
    total: steps.length,
  });

  const handlePrevious = () => {
    if (!isFirst) {
      setRawStep(currentIndex - 1);
    }
  };

  const handleNext = async () => {
    if (isLast || validatingStep) {
      return;
    }
    setValidatingStep(true);
    try {
      const ok =
        currentStep.fields === undefined
          ? await form.trigger()
          : currentStep.fields.length === 0
            ? true
            : await form.trigger(currentStep.fields as FieldPath<TFieldValues>[]);
      if (ok) {
        setRawStep(currentIndex + 1);
      }
    } finally {
      setValidatingStep(false);
    }
  };

  const isBusy = isSubmitting || validatingStep;

  return (
    <Form
      form={form}
      onValidSubmit={onValidSubmit}
      onInvalidSubmit={onInvalidSubmit}
      showErrorSummary={showErrorSummary}
      warnOnUnsavedChanges={warnOnUnsavedChanges}
      onSubmitCapture={(event) => {
        if (!isLast) {
          event.preventDefault();
          void handleNext();
        }
      }}
      className={cn('gap-6', className)}
    >
      <div className="flex flex-col gap-2">
        <div className="text-xs font-medium text-fg-muted">{stepOfText}</div>
        <ol
          aria-label={stepOfText}
          className="flex flex-wrap items-center gap-2 border-b border-line pb-3"
        >
          {steps.map((item, index) => {
            const isActive = index === currentIndex;
            const isCompleted = index < currentIndex;
            return (
              <li
                key={item.id}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'inline-flex items-center gap-2 rounded-sm px-2.5 py-1 text-sm',
                  isActive
                    ? 'bg-primary font-semibold text-on-primary'
                    : isCompleted
                      ? 'bg-panel-2 font-medium text-fg'
                      : 'text-fg-muted',
                )}
              >
                <span aria-hidden="true" className="text-xs font-semibold">
                  {index + 1}.
                </span>
                <span>{item.title}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="flex flex-col gap-4">
        {currentStep.description ? (
          <p className="text-sm text-fg-muted">{currentStep.description}</p>
        ) : null}
        {currentStep.content}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={isFirst || isBusy}
          onClick={handlePrevious}
        >
          {previousLabel ?? messages.form.previousStep}
        </Button>

        {isLast ? (
          <Button type="submit" disabled={isBusy} aria-busy={isBusy || undefined}>
            {isSubmitting ? messages.form.submitting : (finishLabel ?? messages.form.finish)}
          </Button>
        ) : (
          <Button
            type="button"
            disabled={isBusy}
            aria-busy={validatingStep || undefined}
            onClick={() => void handleNext()}
          >
            {nextLabel ?? messages.form.nextStep}
          </Button>
        )}
      </div>
    </Form>
  );
}
FormWizard.displayName = 'FormWizard';
