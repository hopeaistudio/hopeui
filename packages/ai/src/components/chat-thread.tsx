// SPDX-License-Identifier: MIT
'use client';

import type { Interrupt } from '@ag-ui/core';
import { Button, cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import type { MermaidRenderer } from '../markdown/mermaid.js';
import type { MathPluginPair } from '../markdown/streaming-markdown.js';
import type {
  AiInterruptDecision,
  AiMessage,
  AiReasoningState,
  AiThreadError,
  AiThreadState,
  AiThreadStatus,
  AiThreadStore,
  AiToolCallState,
} from '../runtime/store.js';
import type { ResilienceStatus } from '../transport/types.js';
import { MessageBubble, ToolCallList } from './message-bubble.js';
import { PromptComposer } from './prompt-composer.js';
import { ThoughtChain } from './thought-chain.js';

const NOOP_SUBSCRIBE = () => () => undefined;
const GET_NULL_STATE = (): AiThreadState | null => null;

/** Props for the {@link ChatThread} conversation view. */
export interface ChatThreadProps {
  store?: AiThreadStore;
  messages?: readonly AiMessage[];
  reasoning?: Readonly<Record<string, AiReasoningState>>;
  toolCalls?: Readonly<Record<string, AiToolCallState>>;
  interrupts?: readonly Interrupt[];
  status?: AiThreadStatus;
  connectionStatus?: ResilienceStatus;
  error?: AiThreadError;
  onSend?: (content: string) => void | Promise<void>;
  onStop?: () => void;
  onRegenerate?: () => void | Promise<void>;
  onRetry?: () => void;
  onResolveInterrupt?: (interruptId: string, decision: AiInterruptDecision) => void | Promise<void>;
  onAttach?: () => void;
  showComposer?: boolean;
  composerPlaceholder?: string;
  mathPlugins?: MathPluginPair | null;
  mermaidRenderer?: MermaidRenderer | null;
  'aria-label'?: string;
  className?: string;
}

/**
 * Accessible AI conversation thread supporting both store-driven (`store`) and controlled modes.
 * Uses `role="log"` with `aria-live="polite"` while suppressing per-token announcements on
 * actively streaming assistant bubbles, preserves independent reasoning chains and orphan tool
 * calls, and surfaces reconnection, retry, cancellation, and interruption recovery UI.
 */
export function ChatThread({
  store,
  messages: controlledMessages,
  reasoning: controlledReasoning,
  toolCalls: controlledToolCalls,
  interrupts: controlledInterrupts,
  status: controlledStatus,
  connectionStatus: controlledConnectionStatus,
  error: controlledError,
  onSend,
  onStop,
  onRegenerate,
  onRetry,
  onResolveInterrupt,
  onAttach,
  showComposer = true,
  composerPlaceholder,
  mathPlugins,
  mermaidRenderer,
  'aria-label': ariaLabel,
  className,
}: ChatThreadProps) {
  const { messages: uiMessages } = useHope();

  const storeState = React.useSyncExternalStore(
    store ? store.subscribe : NOOP_SUBSCRIBE,
    store ? store.getState : GET_NULL_STATE,
    store ? store.getState : GET_NULL_STATE,
  );

  const threadMessages = controlledMessages ?? storeState?.messages ?? [];
  const reasoningMap = controlledReasoning ?? storeState?.reasoning ?? {};
  const toolCallsMap = controlledToolCalls ?? storeState?.toolCalls ?? {};
  const interrupts = controlledInterrupts ?? storeState?.interrupts ?? [];
  const status: AiThreadStatus = controlledStatus ?? storeState?.status ?? 'idle';
  const connectionStatus: ResilienceStatus =
    controlledConnectionStatus ?? storeState?.connectionStatus ?? 'idle';
  const error = controlledError ?? storeState?.error;

  const resolvedSend = onSend ?? (store ? (text: string) => store.send(text) : undefined);
  const resolvedStop = onStop ?? (store ? () => store.stop() : undefined);
  const resolvedRegenerate = onRegenerate ?? (store ? () => store.regenerate() : undefined);
  const resolvedResolveInterrupt =
    onResolveInterrupt ??
    (store
      ? (id: string, decision: AiInterruptDecision) => store.resolveInterrupt(id, decision)
      : undefined);

  const isRunning = status === 'running';
  const isReconnecting =
    connectionStatus === 'reconnecting' ||
    connectionStatus === 'polling' ||
    connectionStatus === 'refreshing';

  const assistantMessageIds = new Set<string>();
  let lastUserIndex = -1;
  let lastAssistantIndex = -1;
  for (let i = 0; i < threadMessages.length; i += 1) {
    const msg = threadMessages[i];
    if (msg.role === 'user') {
      lastUserIndex = i;
    } else if (msg.role === 'assistant') {
      assistantMessageIds.add(msg.id);
      lastAssistantIndex = i;
    }
  }
  const hasLatestAssistantAfterUser = lastAssistantIndex > lastUserIndex;

  const unmatchedReasoningEntries = Object.entries(reasoningMap).filter(
    ([key, entry]) => !assistantMessageIds.has(key) && entry.text.length > 0,
  );

  const fallbackReasoningByMsgId = new Map<string, AiReasoningState>();
  let standaloneReasoningEntries: Array<[string, AiReasoningState]> = [];
  if (unmatchedReasoningEntries.length > 0) {
    const reservedTrailing = !hasLatestAssistantAfterUser
      ? unmatchedReasoningEntries.slice(-1)
      : [];
    const pool = !hasLatestAssistantAfterUser
      ? unmatchedReasoningEntries.slice(0, -1)
      : unmatchedReasoningEntries;

    const candidateAssistantIds: string[] = [];
    for (const msg of threadMessages) {
      if (
        msg.role === 'assistant' &&
        (!reasoningMap[msg.id] || reasoningMap[msg.id].text.length === 0)
      ) {
        candidateAssistantIds.push(msg.id);
      }
    }

    let poolIdx = pool.length - 1;
    let candIdx = candidateAssistantIds.length - 1;
    while (poolIdx >= 0 && candIdx >= 0) {
      fallbackReasoningByMsgId.set(candidateAssistantIds[candIdx], pool[poolIdx][1]);
      poolIdx -= 1;
      candIdx -= 1;
    }

    standaloneReasoningEntries = [...pool.slice(0, poolIdx + 1), ...reservedTrailing];
  }

  const allToolCalls = Object.values(toolCallsMap);
  const orphanToolCalls = allToolCalls.filter(
    (tc) => !tc.parentMessageId || !assistantMessageIds.has(tc.parentMessageId),
  );
  const standaloneToolCalls = hasLatestAssistantAfterUser ? [] : orphanToolCalls;
  const showStandaloneCancelled = status === 'cancelled' && !hasLatestAssistantAfterUser;
  const showErrorAlert = status === 'error' || Boolean(error?.message);

  return (
    <section
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-line bg-canvas p-4 text-fg',
        className,
      )}
    >
      {isReconnecting ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-line bg-panel-2 px-3 py-2 text-xs text-fg-muted"
        >
          {uiMessages.ai.reconnecting}
        </div>
      ) : null}

      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-busy={isRunning}
        aria-label={ariaLabel ?? uiMessages.ai.messageList}
        className="flex flex-col gap-3"
      >
        {threadMessages.map((msg, idx) => {
          const isLastAssistant = idx === lastAssistantIndex;
          const attachOrphans = isLastAssistant && hasLatestAssistantAfterUser;
          const attachedToolCalls = allToolCalls.filter(
            (tc) =>
              tc.parentMessageId === msg.id ||
              (attachOrphans &&
                (!tc.parentMessageId || !assistantMessageIds.has(tc.parentMessageId))),
          );
          const attachedInterrupts = attachOrphans ? interrupts : undefined;
          const directReasoning = reasoningMap[msg.id];
          const msgReasoning =
            directReasoning && directReasoning.text.length > 0
              ? directReasoning
              : fallbackReasoningByMsgId.get(msg.id);
          return (
            <MessageBubble
              key={msg.id}
              message={msg}
              reasoning={msgReasoning}
              toolCalls={attachedToolCalls.length > 0 ? attachedToolCalls : undefined}
              interrupts={attachedInterrupts}
              cancelled={attachOrphans && status === 'cancelled'}
              onRegenerate={
                attachOrphans && resolvedRegenerate
                  ? () => {
                      void resolvedRegenerate();
                    }
                  : undefined
              }
              onResolveInterrupt={
                resolvedResolveInterrupt
                  ? (id, decision) => {
                      void resolvedResolveInterrupt(id, decision);
                    }
                  : undefined
              }
              mathPlugins={mathPlugins}
              mermaidRenderer={mermaidRenderer}
            />
          );
        })}

        {standaloneReasoningEntries.length > 0 || standaloneToolCalls.length > 0 ? (
          <div className="mr-auto w-full max-w-[92%] rounded-lg border border-line bg-panel px-4 py-3 text-sm text-fg">
            {standaloneReasoningEntries.map(([key, entry]) => (
              <ThoughtChain
                key={key}
                text={entry.text}
                startedAt={entry.startedAt}
                endedAt={entry.endedAt}
                streaming={entry.endedAt === undefined && isRunning}
                truncated={entry.truncated}
              />
            ))}
            {standaloneToolCalls.length > 0 ? (
              <ToolCallList toolCalls={standaloneToolCalls} className="mb-0" />
            ) : null}
          </div>
        ) : null}

        {showStandaloneCancelled ? (
          <div
            role="status"
            data-cancelled="true"
            className="rounded-md border border-line bg-panel-2 px-3 py-2 text-xs text-fg-muted"
          >
            {uiMessages.ai.cancelled}
          </div>
        ) : null}
      </div>

      {!hasLatestAssistantAfterUser && interrupts.length > 0 ? (
        <div className="flex flex-col gap-2">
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
                  onClick={() => void resolvedResolveInterrupt?.(intr.id, { approved: true })}
                >
                  {uiMessages.ai.approve}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void resolvedResolveInterrupt?.(intr.id, { approved: false })}
                >
                  {uiMessages.ai.reject}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {showErrorAlert ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-panel-2 px-3 py-2 text-sm text-destructive"
        >
          <span>{error?.message || uiMessages.ai.interrupted}</span>
          {onRetry || resolvedRegenerate ? (
            <div className="flex items-center gap-2">
              {onRetry ? (
                <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                  {uiMessages.common.retry}
                </Button>
              ) : null}
              {resolvedRegenerate ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void resolvedRegenerate();
                  }}
                >
                  {uiMessages.ai.regenerate}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {showComposer && resolvedSend ? (
        <PromptComposer
          running={isRunning}
          onSend={(text) => {
            void resolvedSend(text);
          }}
          onStop={resolvedStop}
          onAttach={onAttach}
          placeholder={composerPlaceholder}
        />
      ) : null}
    </section>
  );
}
ChatThread.displayName = 'ChatThread';
