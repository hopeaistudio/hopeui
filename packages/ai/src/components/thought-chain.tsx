// SPDX-License-Identifier: MIT
'use client';

import { cn, formatMessage, useHope } from '@hopeui/ui';
import * as React from 'react';

/** Props for the collapsible {@link ThoughtChain} reasoning disclosure component. */
export interface ThoughtChainProps {
  text: string;
  streaming?: boolean;
  truncated?: boolean;
  startedAt?: number;
  endedAt?: number;
  durationSeconds?: number;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/**
 * Collapsible disclosure displaying an agent's reasoning trace. Starts collapsed by default,
 * shows localized `ai.thinking` / `ai.thoughtFor` status, optional truncation notice, and
 * renders reasoning text with the semantic `text-reasoning` WCAG 2.1 AA token.
 */
export function ThoughtChain({
  text,
  streaming = false,
  truncated = false,
  startedAt,
  endedAt,
  durationSeconds,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
}: ThoughtChainProps) {
  const { messages } = useHope();
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const panelId = React.useId();

  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;

  const toggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  let headingText: string;
  if (streaming || (endedAt === undefined && durationSeconds === undefined)) {
    headingText = messages.ai.thinking;
  } else {
    const computedSeconds =
      durationSeconds !== undefined
        ? Math.max(0, Math.round(durationSeconds))
        : Math.max(1, Math.round(((endedAt ?? 0) - (startedAt ?? endedAt ?? 0)) / 1000));
    headingText = formatMessage(messages.ai.thoughtFor, { seconds: computedSeconds });
  }

  const toggleHint = isOpen ? messages.ai.hideReasoning : messages.ai.showReasoning;

  return (
    <div className={cn('mb-2 rounded-md border border-line bg-code', className)}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggle}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-reasoning transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span>{headingText}</span>
        <span>{toggleHint}</span>
      </button>
      {isOpen ? (
        <div
          id={panelId}
          className="border-t border-line px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap text-reasoning"
        >
          {text}
        </div>
      ) : null}
      {truncated ? (
        <p
          data-truncated="true"
          className="m-0 border-t border-line px-3 py-1.5 text-xs text-fg-muted"
        >
          {messages.ai.truncated}
        </p>
      ) : null}
    </div>
  );
}
ThoughtChain.displayName = 'ThoughtChain';
