'use client';
// SPDX-License-Identifier: MIT

import {
  Button,
  Progress,
  StatusPill,
  Text,
  cn,
  useHope,
  type ProgressProps,
  type StatusPillProps,
} from '@hopeui/ui';
import * as React from 'react';

/** Lifecycle state of a tracked long-running operation in {@link AsyncOperationProgress}. */
export type AsyncOperationStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'cancelled';

/** Step descriptor rendered inside {@link AsyncOperationProgress}. */
export interface AsyncOperationStep {
  /** Stable identifier for the step. */
  id: string;
  /** Visible step label. */
  label: string;
  /** Current execution status of this step. */
  status: AsyncOperationStatus;
}

/** Props for the 5-state {@link AsyncOperationProgress} tracker. */
export interface AsyncOperationProgressProps {
  /** Overall lifecycle status of the asynchronous operation. */
  status: AsyncOperationStatus;
  /** Optional operation heading displayed beside the status pill. */
  title?: React.ReactNode;
  /** Progress percentage between 0 and 100, or `null` for an indeterminate bar. */
  progress?: number | null;
  /** Optional ordered breakdown of sub-steps. */
  steps?: readonly AsyncOperationStep[];
  /** Optional status detail or failure message announced to assistive technology. */
  message?: React.ReactNode;
  /** Callback invoked when the user cancels a running operation. */
  onCancel?: () => void;
  /** Callback invoked when the user retries a failed operation. */
  onRetry?: () => void;
  /** Custom label for the cancel button; defaults to `messages.security.cancelOperation`. */
  cancelLabel?: string;
  /** Custom label for the retry button; defaults to `messages.common.retry`. */
  retryLabel?: string;
  /** Additional CSS classes merged onto the outer panel. */
  className?: string;
}

const PILL_TONE_BY_STATUS: Record<AsyncOperationStatus, NonNullable<StatusPillProps['tone']>> = {
  pending: 'neutral',
  running: 'info',
  succeeded: 'success',
  failed: 'danger',
  cancelled: 'warning',
};

const PROGRESS_TONE_BY_STATUS: Record<AsyncOperationStatus, NonNullable<ProgressProps['tone']>> = {
  pending: 'default',
  running: 'default',
  succeeded: 'success',
  failed: 'destructive',
  cancelled: 'warning',
};

/**
 * Five-state asynchronous operation tracker pairing `StatusPill`, `Progress`, optional step
 * history, polite live-region announcements (switching to `role="alert"` on failure),
 * and contextual cancel/retry controls.
 */
export function AsyncOperationProgress({
  status,
  title,
  progress,
  steps,
  message,
  onCancel,
  onRetry,
  cancelLabel,
  retryLabel,
  className,
}: AsyncOperationProgressProps) {
  const { messages } = useHope();

  const statusText = (s: AsyncOperationStatus): string => {
    switch (s) {
      case 'pending':
        return messages.security.operationPending;
      case 'running':
        return messages.security.operationRunning;
      case 'succeeded':
        return messages.security.operationSucceeded;
      case 'failed':
        return messages.security.operationFailed;
      case 'cancelled':
        return messages.security.operationCancelled;
    }
  };

  const resolvedProgress =
    progress !== undefined
      ? progress
      : status === 'succeeded'
        ? 100
        : status === 'running'
          ? null
          : undefined;

  const isFailed = status === 'failed';

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md border border-line bg-panel p-4 text-fg',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role={isFailed ? 'alert' : 'status'}
          aria-live={isFailed ? undefined : 'polite'}
          className="flex flex-wrap items-center gap-2.5"
        >
          <StatusPill tone={PILL_TONE_BY_STATUS[status]} dot pulse={status === 'running'}>
            {statusText(status)}
          </StatusPill>
          {title ? <span className="text-sm font-semibold text-fg">{title}</span> : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {status === 'running' && onCancel ? (
            <Button type="button" variant="outline" size="sm" onClick={onCancel}>
              {cancelLabel ?? messages.security.cancelOperation}
            </Button>
          ) : null}
          {isFailed && onRetry ? (
            <Button type="button" variant="default" size="sm" onClick={onRetry}>
              {retryLabel ?? messages.common.retry}
            </Button>
          ) : null}
        </div>
      </div>

      {resolvedProgress !== undefined ? (
        <Progress value={resolvedProgress} tone={PROGRESS_TONE_BY_STATUS[status]} />
      ) : null}

      {message ? (
        <div role={isFailed ? 'alert' : 'status'} aria-live={isFailed ? undefined : 'polite'}>
          <Text size="sm" tone={isFailed ? 'danger' : 'muted'}>
            {message}
          </Text>
        </div>
      ) : null}

      {steps && steps.length > 0 ? (
        <ol className="flex flex-col gap-1.5 border-t border-line pt-3">
          {steps.map((step) => (
            <li key={step.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-fg">{step.label}</span>
              <StatusPill
                tone={PILL_TONE_BY_STATUS[step.status]}
                dot
                pulse={step.status === 'running'}
              >
                {statusText(step.status)}
              </StatusPill>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
AsyncOperationProgress.displayName = 'AsyncOperationProgress';
