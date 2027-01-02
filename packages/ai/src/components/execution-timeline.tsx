// SPDX-License-Identifier: MIT
'use client';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  StatusPill,
  cn,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';
import type {
  AiActivityState,
  AiStepState,
  AiSubagentState,
  AiToolCallState,
} from '../runtime/store.js';

/** Props for the hierarchical {@link ExecutionTimeline} component. */
export interface ExecutionTimelineProps {
  steps?: readonly AiStepState[];
  subagents?: Readonly<Record<string, AiSubagentState>>;
  toolCalls?: Readonly<Record<string, AiToolCallState>>;
  activities?: Readonly<Record<string, AiActivityState>>;
  className?: string;
}

type TimelineLeaf =
  | { kind: 'step'; id: string; timestamp: number; step: AiStepState }
  | { kind: 'tool'; id: string; timestamp: number; toolCall: AiToolCallState }
  | { kind: 'activity'; id: string; timestamp: number; activity: AiActivityState }
  | { kind: 'subagent'; id: string; timestamp: number; subagent: AiSubagentState };

function formatDuration(startedAt?: number, endedAt?: number): string | null {
  if (startedAt === undefined || endedAt === undefined) {
    return null;
  }
  const delta = Math.max(0, endedAt - startedAt);
  if (delta < 1000) {
    return `${Math.round(delta)}ms`;
  }
  return `${(delta / 1000).toFixed(1)}s`;
}

function resolveSubagentTone(
  status: AiSubagentState['status'],
): 'info' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'running':
      return 'info';
    case 'completed':
      return 'success';
    case 'suspended':
      return 'warning';
    case 'error':
      return 'danger';
  }
}

function resolveToolTone(
  status: AiToolCallState['status'],
): 'neutral' | 'info' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'streaming':
      return 'info';
    case 'pending':
      return 'neutral';
    case 'awaiting-approval':
      return 'warning';
    case 'done':
      return 'success';
    case 'error':
      return 'danger';
  }
}

/**
 * Chronological and hierarchical execution timeline aggregating `steps`, `subagents`, `toolCalls`,
 * and `activities` by `subagentRunId` parent-child linkage. Supports collapsible subagent
 * subtrees and isolated subagent error highlighting without blocking sibling or parent items.
 */
export function ExecutionTimeline({
  steps = [],
  subagents = {},
  toolCalls = {},
  activities = {},
  className,
}: ExecutionTimelineProps) {
  const { messages } = useHope();

  const knownSubagentIds = React.useMemo(() => new Set(Object.keys(subagents)), [subagents]);

  const buildItemsForParent = React.useCallback(
    (parentSubagentId: string | undefined): TimelineLeaf[] => {
      const items: TimelineLeaf[] = [];

      const matchesParent = (subagentRunId?: string): boolean => {
        if (parentSubagentId === undefined) {
          return !subagentRunId || !knownSubagentIds.has(subagentRunId);
        }
        return subagentRunId === parentSubagentId;
      };

      for (const step of steps) {
        if (matchesParent(step.subagentRunId)) {
          items.push({ kind: 'step', id: `step:${step.id}`, timestamp: step.startedAt, step });
        }
      }

      for (const tc of Object.values(toolCalls)) {
        if (matchesParent(tc.subagentRunId)) {
          items.push({
            kind: 'tool',
            id: `tool:${tc.id}`,
            timestamp: tc.startedAt ?? 0,
            toolCall: tc,
          });
        }
      }

      for (const act of Object.values(activities)) {
        if (matchesParent(act.subagentRunId)) {
          items.push({
            kind: 'activity',
            id: `act:${act.messageId}`,
            timestamp: act.updatedAt,
            activity: act,
          });
        }
      }

      for (const sub of Object.values(subagents)) {
        const subParent =
          sub.parentSubagentRunId && knownSubagentIds.has(sub.parentSubagentRunId)
            ? sub.parentSubagentRunId
            : undefined;
        if (subParent === parentSubagentId) {
          items.push({
            kind: 'subagent',
            id: `sub:${sub.id}`,
            timestamp: sub.startedAt,
            subagent: sub,
          });
        }
      }

      items.sort((a, b) => a.timestamp - b.timestamp);
      return items;
    },
    [activities, knownSubagentIds, steps, subagents, toolCalls],
  );

  const renderList = (
    parentId: string | undefined,
    visited: ReadonlySet<string>,
  ): React.ReactNode => {
    const items = buildItemsForParent(parentId);
    if (items.length === 0) {
      return null;
    }
    return (
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((item) => {
          if (item.kind === 'step') {
            const duration = formatDuration(item.step.startedAt, item.step.endedAt);
            return (
              <li
                key={item.id}
                data-timeline-kind="step"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-panel-2/60 px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2">
                  <span className="font-semibold text-fg-muted">{messages.ai.step}</span>
                  <span className="font-medium text-fg">{item.step.name}</span>
                </span>
                <span className="flex items-center gap-2">
                  {duration ? <span className="font-mono text-fg-muted">{duration}</span> : null}
                  <StatusPill
                    tone={item.step.status === 'completed' ? 'success' : 'info'}
                    pulse={item.step.status === 'running'}
                  >
                    {item.step.status === 'completed'
                      ? messages.ai.stepCompleted
                      : messages.ai.stepInProgress}
                  </StatusPill>
                </span>
              </li>
            );
          }

          if (item.kind === 'tool') {
            const tc = item.toolCall;
            const duration = formatDuration(tc.startedAt, tc.endedAt);
            const name = tc.name || tc.id;
            return (
              <li
                key={item.id}
                data-timeline-kind="tool"
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-code px-3 py-2 text-xs',
                  tc.status === 'error' ? 'border-destructive/40' : undefined,
                )}
              >
                <span className="font-mono font-medium text-tool">{name}</span>
                <span className="flex items-center gap-2">
                  {duration ? <span className="font-mono text-fg">{duration}</span> : null}
                  <StatusPill tone={resolveToolTone(tc.status)} pulse={tc.status === 'streaming'}>
                    {tc.status === 'done'
                      ? formatMessage(messages.ai.toolCompleted, { name })
                      : tc.status === 'error'
                        ? formatMessage(messages.ai.toolFailed, { name })
                        : tc.status === 'awaiting-approval'
                          ? formatMessage(messages.ai.toolAwaitingApproval, { name })
                          : tc.status === 'pending'
                            ? formatMessage(messages.ai.toolPending, { name })
                            : formatMessage(messages.ai.toolRunning, { name })}
                  </StatusPill>
                </span>
              </li>
            );
          }

          if (item.kind === 'activity') {
            const act = item.activity;
            return (
              <li
                key={item.id}
                data-timeline-kind="activity"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-panel-2/40 px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2">
                  <span className="font-semibold text-fg-muted">{messages.ai.activity}</span>
                  <span className="font-mono text-fg">{act.activityType}</span>
                </span>
                <span className="text-fg-muted">{act.messageId}</span>
              </li>
            );
          }

          const sub = item.subagent;
          if (visited.has(sub.id)) {
            return null;
          }
          const nextVisited = new Set(visited);
          nextVisited.add(sub.id);
          const nested = renderList(sub.id, nextVisited);
          const duration = formatDuration(sub.startedAt, sub.endedAt);
          const subLabel = formatMessage(messages.ai.subagent, { name: sub.name });

          return (
            <li key={item.id} data-timeline-kind="subagent" data-subagent-status={sub.status}>
              <Collapsible
                defaultOpen={sub.status === 'running' || sub.status === 'error'}
                className={cn(
                  'rounded-md border border-line bg-panel',
                  sub.status === 'error' ? 'border-destructive/50' : undefined,
                )}
              >
                <CollapsibleTrigger className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-fg">{subLabel}</span>
                    {sub.description ? (
                      <span className="truncate text-fg-muted">{sub.description}</span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-2">
                    {duration ? <span className="font-mono text-fg-muted">{duration}</span> : null}
                    <StatusPill
                      tone={resolveSubagentTone(sub.status)}
                      pulse={sub.status === 'running'}
                    >
                      {sub.status === 'completed'
                        ? messages.ai.stepCompleted
                        : sub.status === 'error'
                          ? messages.ai.stepFailed
                          : sub.status === 'suspended'
                            ? messages.ai.stepPending
                            : messages.ai.stepInProgress}
                    </StatusPill>
                  </span>
                </CollapsibleTrigger>

                <CollapsibleContent className="border-t border-line px-3 py-2.5">
                  <div className="flex flex-col gap-2">
                    {sub.status === 'error' && sub.error ? (
                      <p role="alert" className="m-0 text-xs text-destructive">
                        {sub.error.message}
                      </p>
                    ) : null}
                    {nested ? <div className="pl-3 border-l border-line">{nested}</div> : null}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </li>
          );
        })}
      </ol>
    );
  };

  const rootItems = renderList(undefined, new Set());

  return (
    <section
      aria-label={messages.ai.timeline}
      className={cn(
        'flex flex-col gap-2.5 rounded-lg border border-line bg-panel p-4 text-fg',
        className,
      )}
    >
      <h2 className="m-0 text-sm font-semibold text-fg">{messages.ai.timeline}</h2>
      {rootItems ?? <p className="m-0 text-xs text-fg-muted">{messages.common.noData}</p>}
    </section>
  );
}
ExecutionTimeline.displayName = 'ExecutionTimeline';
