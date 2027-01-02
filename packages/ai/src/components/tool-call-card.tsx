// SPDX-License-Identifier: MIT
'use client';

import type { Interrupt } from '@ag-ui/core';
import { useControllableState } from '@hopeui/hooks';
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Input,
  StatusPill,
  cn,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';
import { CodeBlock } from '../code/code-block.js';
import type { AiToolCallState, AiToolCallStatus } from '../runtime/store.js';

/** Approval or rejection decision emitted by {@link ToolCallCard}. */
export interface ToolCallApprovalDecision {
  approved: boolean;
  comment?: string;
}

/** Props for the collapsible {@link ToolCallCard} component. */
export interface ToolCallCardProps {
  toolCall: AiToolCallState;
  interrupt?: Interrupt;
  onApprove?: (decision: { approved: true; comment?: string }) => void;
  onReject?: (decision: { approved: false; comment?: string }) => void;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

function formatDurationMs(startedAt?: number, endedAt?: number): string | null {
  if (startedAt === undefined || endedAt === undefined) {
    return null;
  }
  const delta = Math.max(0, endedAt - startedAt);
  if (delta < 1000) {
    return `${Math.round(delta)}ms`;
  }
  return `${(delta / 1000).toFixed(1)}s`;
}

function formatPayloadForCodeBlock(
  value: unknown,
  fallbackText?: string,
): {
  code: string;
  language: string;
} | null {
  if (value !== undefined) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length === 0) {
        return null;
      }
      try {
        const parsed = JSON.parse(trimmed);
        return { code: JSON.stringify(parsed, null, 2), language: 'json' };
      } catch {
        return { code: value, language: 'text' };
      }
    }
    try {
      return { code: JSON.stringify(value, null, 2), language: 'json' };
    } catch {
      return { code: String(value), language: 'text' };
    }
  }
  if (fallbackText && fallbackText.trim().length > 0) {
    return { code: fallbackText, language: 'json' };
  }
  return null;
}

function resolveStatusDisplay(
  status: AiToolCallStatus,
  name: string,
  aiMessages: ReturnType<typeof useHope>['messages']['ai'],
): {
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  pulse: boolean;
} {
  switch (status) {
    case 'streaming':
      return {
        label: formatMessage(aiMessages.toolRunning, { name }),
        tone: 'info',
        pulse: true,
      };
    case 'pending':
      return {
        label: formatMessage(aiMessages.toolPending, { name }),
        tone: 'neutral',
        pulse: false,
      };
    case 'awaiting-approval':
      return {
        label: formatMessage(aiMessages.toolAwaitingApproval, { name }),
        tone: 'warning',
        pulse: true,
      };
    case 'done':
      return {
        label: formatMessage(aiMessages.toolCompleted, { name }),
        tone: 'success',
        pulse: false,
      };
    case 'error':
      return {
        label: formatMessage(aiMessages.toolFailed, { name }),
        tone: 'danger',
        pulse: false,
      };
  }
}

/**
 * Collapsible tool-call inspection card displaying localized execution status, elapsed duration,
 * incrementally repaired JSON arguments and structured results via {@link CodeBlock}, and
 * human-in-the-loop approval/rejection controls with an optional comment field.
 */
export function ToolCallCard({
  toolCall,
  interrupt,
  onApprove,
  onReject,
  defaultOpen,
  open,
  onOpenChange,
  className,
}: ToolCallCardProps) {
  const { messages } = useHope();
  const [comment, setComment] = React.useState('');

  const displayName = toolCall.name || toolCall.id;
  const awaitingApproval = toolCall.status === 'awaiting-approval' || Boolean(interrupt);
  const resolvedStatus: AiToolCallStatus = awaitingApproval ? 'awaiting-approval' : toolCall.status;
  const statusInfo = resolveStatusDisplay(resolvedStatus, displayName, messages.ai);
  const durationLabel = formatDurationMs(toolCall.startedAt, toolCall.endedAt);

  const [isOpen, setIsOpen] = useControllableState<boolean>({
    value: open,
    defaultValue: defaultOpen ?? awaitingApproval,
    onChange: onOpenChange,
  });

  const prevAwaitingRef = React.useRef(awaitingApproval);
  React.useEffect(() => {
    if (awaitingApproval && !prevAwaitingRef.current && open === undefined) {
      setIsOpen(true);
    }
    prevAwaitingRef.current = awaitingApproval;
  }, [awaitingApproval, open, setIsOpen]);

  const argsBlock = formatPayloadForCodeBlock(toolCall.args, toolCall.argsText);
  const resultBlock =
    toolCall.result !== undefined
      ? formatPayloadForCodeBlock(toolCall.result)
      : toolCall.resultText
        ? { code: toolCall.resultText, language: 'text' }
        : null;

  const handleDecision = (approved: boolean) => {
    const trimmed = comment.trim();
    if (approved) {
      onApprove?.({ approved: true, ...(trimmed ? { comment: trimmed } : {}) });
    } else {
      onReject?.({ approved: false, ...(trimmed ? { comment: trimmed } : {}) });
    }
    setComment('');
  };

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      data-tool-status={resolvedStatus}
      className={cn(
        'rounded-md border border-line bg-panel text-fg',
        resolvedStatus === 'error' ? 'border-destructive/40' : undefined,
        className,
      )}
    >
      <CollapsibleTrigger className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono font-medium text-tool">{displayName}</span>
          <StatusPill tone={statusInfo.tone} pulse={statusInfo.pulse}>
            {statusInfo.label}
          </StatusPill>
        </span>
        {durationLabel ? (
          <span className="shrink-0 font-mono text-xs text-fg-muted">{durationLabel}</span>
        ) : null}
      </CollapsibleTrigger>

      <CollapsibleContent className="border-t border-line px-3 py-3">
        <div className="flex flex-col gap-3">
          {argsBlock ? (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-fg-muted">{messages.ai.toolArguments}</span>
              <CodeBlock
                code={argsBlock.code}
                language={argsBlock.language}
                streaming={toolCall.status === 'streaming'}
                className="my-0"
              />
            </div>
          ) : null}

          {resultBlock ? (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-fg-muted">{messages.ai.toolResult}</span>
              <CodeBlock code={resultBlock.code} language={resultBlock.language} className="my-0" />
            </div>
          ) : null}

          {toolCall.truncated ? (
            <p data-truncated="true" className="m-0 text-xs text-fg-muted">
              {messages.ai.truncated}
            </p>
          ) : null}

          {awaitingApproval ? (
            <div
              role="group"
              aria-label={interrupt?.message ?? statusInfo.label}
              className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-2.5"
            >
              {interrupt?.message || interrupt?.reason ? (
                <p className="m-0 text-xs text-fg">{interrupt.message ?? interrupt.reason}</p>
              ) : null}
              <Input
                aria-label={messages.ai.approvalCommentPlaceholder}
                placeholder={messages.ai.approvalCommentPlaceholder}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                className="h-8 text-xs"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleDecision(false)}
                >
                  {messages.ai.reject}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => handleDecision(true)}
                >
                  {messages.ai.approve}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
ToolCallCard.displayName = 'ToolCallCard';
