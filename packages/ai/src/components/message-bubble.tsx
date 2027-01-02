// SPDX-License-Identifier: MIT
'use client';

import type { Interrupt } from '@ag-ui/core';
import { Button, cn, formatMessage, useHope, type HopeMessages } from '@hopeui/ui';
import type { MermaidRenderer } from '../markdown/mermaid.js';
import { StreamingMarkdown, type MathPluginPair } from '../markdown/streaming-markdown.js';
import type {
  AiInterruptDecision,
  AiMessage,
  AiReasoningState,
  AiToolCallState,
} from '../runtime/store.js';
import { ThoughtChain } from './thought-chain.js';

type AiMessagesWithStatus = HopeMessages['ai'] & {
  readonly truncated?: string;
  readonly cancelled?: string;
};

function formatToolPayload(value: unknown, fallbackText?: string): string | null {
  if (value !== undefined) {
    if (typeof value === 'string') {
      return value.trim().length > 0 ? value : null;
    }
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }
  if (fallbackText && fallbackText.trim().length > 0) {
    return fallbackText;
  }
  return null;
}

/** Props for internal tool-call status and payload previews. */
export interface ToolCallListProps {
  toolCalls: readonly AiToolCallState[];
  className?: string;
}

/**
 * Renders tool-call status indicators with collapsible `<details>` previews for formatted
 * tool arguments, completed or failed results, error cues, and truncation notices.
 */
export function ToolCallList({ toolCalls, className }: ToolCallListProps) {
  const { messages } = useHope();
  const aiMessages = messages.ai as AiMessagesWithStatus;
  const truncatedLabel = aiMessages.truncated ?? 'Message truncated at 2 MiB limit.';

  return (
    <div className={cn('mb-2 flex flex-wrap gap-2', className)}>
      {toolCalls.map((tc) => {
        const isError = tc.status === 'error';
        const label =
          tc.status === 'streaming' || tc.status === 'pending'
            ? formatMessage(messages.ai.toolRunning, { name: tc.name || tc.id })
            : tc.name || tc.id;
        const argsPreview = formatToolPayload(tc.args, tc.argsText);
        const resultPreview =
          (tc.status === 'done' || isError) && tc.result !== undefined
            ? formatToolPayload(tc.result)
            : null;

        if (!argsPreview && !resultPreview && !tc.truncated) {
          return (
            <span
              key={tc.id}
              data-tool-status={tc.status}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs',
                isError
                  ? 'border-destructive/40 bg-panel-2 text-destructive'
                  : 'border-line bg-code text-tool',
              )}
            >
              <span>{label}</span>
              {isError ? (
                <span data-tool-error="true" className="font-sans">
                  ({messages.ai.interrupted})
                </span>
              ) : null}
            </span>
          );
        }

        return (
          <details
            key={tc.id}
            data-tool-status={tc.status}
            className={cn(
              'max-w-full rounded-sm border text-xs',
              isError
                ? 'border-destructive/40 bg-panel-2 text-destructive'
                : 'border-line bg-code text-tool',
            )}
          >
            <summary className="cursor-pointer select-none px-2.5 py-1 font-mono">
              {label}
              {isError ? (
                <span data-tool-error="true" className="ml-1.5 font-sans">
                  ({messages.ai.interrupted})
                </span>
              ) : null}
            </summary>
            <div className="flex flex-col gap-1.5 border-t border-line px-2.5 py-2 font-mono text-xs text-fg">
              {argsPreview ? (
                <pre
                  data-tool-args="true"
                  className="m-0 max-h-40 overflow-auto whitespace-pre-wrap break-words"
                >
                  {argsPreview}
                </pre>
              ) : null}
              {resultPreview ? (
                <pre
                  data-tool-result="true"
                  className={cn(
                    'm-0 max-h-40 overflow-auto border-t border-line pt-1.5 whitespace-pre-wrap break-words',
                    isError ? 'text-destructive' : 'text-fg-muted',
                  )}
                >
                  {resultPreview}
                </pre>
              ) : null}
              {tc.truncated ? (
                <p
                  data-truncated="true"
                  className="m-0 border-t border-line pt-1.5 font-sans text-xs text-fg-muted"
                >
                  {truncatedLabel}
                </p>
              ) : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}
ToolCallList.displayName = 'ToolCallList';

/** Props for {@link MessageBubble}. */
export interface MessageBubbleProps {
  message: AiMessage;
  reasoning?: AiReasoningState;
  toolCalls?: readonly AiToolCallState[];
  interrupts?: readonly Interrupt[];
  cancelled?: boolean;
  onRegenerate?: () => void;
  onResolveInterrupt?: (interruptId: string, decision: AiInterruptDecision) => void;
  mathPlugins?: MathPluginPair | null;
  mermaidRenderer?: MermaidRenderer | null;
  className?: string;
}

/**
 * Renders an individual AI conversation message with role-aware styling, optional
 * collapsible {@link ThoughtChain}, active tool status previews, sanitized {@link StreamingMarkdown},
 * truncation and cancellation notices, HITL interrupt approval actions, and quiet live-region
 * behavior while streaming.
 */
export function MessageBubble({
  message,
  reasoning,
  toolCalls,
  interrupts,
  cancelled = false,
  onRegenerate,
  onResolveInterrupt,
  mathPlugins,
  mermaidRenderer,
  className,
}: MessageBubbleProps) {
  const { messages } = useHope();
  const aiMessages = messages.ai as AiMessagesWithStatus;
  const truncatedLabel = aiMessages.truncated ?? 'Message truncated at 2 MiB limit.';
  const cancelledLabel = aiMessages.cancelled ?? 'Generation stopped.';

  if (message.role === 'user') {
    return (
      <article
        data-role="user"
        data-message-id={message.id}
        className={cn(
          'ml-auto max-w-[85%] rounded-lg bg-primary px-4 py-2.5 text-sm text-on-primary',
          className,
        )}
      >
        <p className="m-0 whitespace-pre-wrap leading-relaxed">{message.content}</p>
        {message.truncated ? (
          <p data-truncated="true" className="mt-1.5 mb-0 text-xs text-on-primary">
            {truncatedLabel}
          </p>
        ) : null}
      </article>
    );
  }

  if (message.role === 'system' || message.role === 'developer') {
    return (
      <article
        data-role={message.role}
        data-message-id={message.id}
        className={cn(
          'mx-auto max-w-[90%] rounded-md border border-line bg-panel-2 px-3 py-2 text-xs text-fg-muted',
          className,
        )}
      >
        <p className="m-0 whitespace-pre-wrap">{message.content}</p>
        {message.truncated ? (
          <p data-truncated="true" className="mt-1.5 mb-0 text-xs text-fg-muted">
            {truncatedLabel}
          </p>
        ) : null}
      </article>
    );
  }

  if (message.role === 'tool') {
    return (
      <article
        data-role="tool"
        data-message-id={message.id}
        className={cn(
          'mr-auto max-w-[85%] rounded-md border border-line bg-code px-3 py-2 font-mono text-xs text-tool',
          className,
        )}
      >
        <p className="m-0 whitespace-pre-wrap">{message.content}</p>
        {message.truncated ? (
          <p data-truncated="true" className="mt-1.5 mb-0 font-sans text-xs text-fg-muted">
            {truncatedLabel}
          </p>
        ) : null}
      </article>
    );
  }

  const isStreaming = message.streaming === true;

  return (
    <article
      data-role="assistant"
      data-message-id={message.id}
      data-streaming={isStreaming ? 'true' : undefined}
      aria-live={isStreaming ? 'off' : undefined}
      className={cn(
        'mr-auto w-full max-w-[92%] rounded-lg border border-line bg-panel px-4 py-3 text-sm text-fg',
        className,
      )}
    >
      {reasoning && reasoning.text.length > 0 ? (
        <ThoughtChain
          text={reasoning.text}
          startedAt={reasoning.startedAt}
          endedAt={reasoning.endedAt}
          streaming={reasoning.endedAt === undefined && isStreaming}
          truncated={reasoning.truncated}
        />
      ) : null}

      {toolCalls && toolCalls.length > 0 ? <ToolCallList toolCalls={toolCalls} /> : null}

      {message.content.length > 0 ? (
        <StreamingMarkdown
          content={message.content}
          streaming={isStreaming}
          mathPlugins={mathPlugins}
          mermaidRenderer={mermaidRenderer}
        />
      ) : null}

      {message.truncated ? (
        <p data-truncated="true" className="mt-2 mb-0 text-xs text-fg-muted">
          {truncatedLabel}
        </p>
      ) : null}

      {cancelled && !isStreaming ? (
        <p data-cancelled="true" className="mt-2 mb-0 text-xs text-fg-muted">
          {cancelledLabel}
        </p>
      ) : null}

      {interrupts && interrupts.length > 0 ? (
        <div className="mt-3 flex flex-col gap-2">
          {interrupts.map((intr) => (
            <div
              key={intr.id}
              role="group"
              aria-label={intr.message ?? intr.reason}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-panel-2 px-3 py-2 text-xs text-fg"
            >
              <span>{intr.message ?? intr.reason}</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => onResolveInterrupt?.(intr.id, { approved: true })}
                >
                  {messages.ai.approve}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onResolveInterrupt?.(intr.id, { approved: false })}
                >
                  {messages.ai.reject}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {!isStreaming && onRegenerate ? (
        <div className="mt-2 flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onRegenerate}>
            {messages.ai.regenerate}
          </Button>
        </div>
      ) : null}
    </article>
  );
}
MessageBubble.displayName = 'MessageBubble';
