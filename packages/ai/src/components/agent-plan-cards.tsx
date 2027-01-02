// SPDX-License-Identifier: MIT
'use client';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Progress,
  StatusPill,
  cn,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import type { AiActivityState, AiStepState } from '../runtime/store.js';

/** Execution status for an individual plan step in {@link AgentPlanCards}. */
export type AgentPlanStepStatus = 'pending' | 'in-progress' | 'completed' | 'failed' | 'skipped';

/** Single structured plan step rendered inside {@link AgentPlanCards}. */
export interface AgentPlanStep {
  id: string;
  title: string;
  description?: string;
  status: AgentPlanStepStatus;
}

/** Props for {@link AgentPlanCards}. */
export interface AgentPlanCardsProps {
  title?: string;
  steps?: readonly AgentPlanStep[];
  storeSteps?: readonly AiStepState[];
  activities?: Readonly<Record<string, AiActivityState>>;
  className?: string;
}

function isPlanStatus(value: unknown): value is AgentPlanStepStatus {
  return (
    value === 'pending' ||
    value === 'in-progress' ||
    value === 'completed' ||
    value === 'failed' ||
    value === 'skipped'
  );
}

function deriveSteps(
  stepLabel: string,
  steps?: readonly AgentPlanStep[],
  storeSteps?: readonly AiStepState[],
  activities?: Readonly<Record<string, AiActivityState>>,
): readonly AgentPlanStep[] {
  if (steps) {
    return steps;
  }
  if (storeSteps && storeSteps.length > 0) {
    return storeSteps.map((s) => ({
      id: s.id,
      title: s.name,
      status: s.status === 'completed' ? 'completed' : 'in-progress',
    }));
  }
  if (activities) {
    for (const activity of Object.values(activities)) {
      const candidateSteps = activity.content.steps;
      if (Array.isArray(candidateSteps)) {
        const parsed: AgentPlanStep[] = [];
        for (let i = 0; i < candidateSteps.length; i += 1) {
          const item = candidateSteps[i] as Record<string, unknown> | null;
          if (!item || typeof item !== 'object') {
            continue;
          }
          const title =
            typeof item.title === 'string'
              ? item.title
              : typeof item.name === 'string'
                ? item.name
                : `${stepLabel} ${i + 1}`;
          parsed.push({
            id: typeof item.id === 'string' ? item.id : `${activity.messageId}-${i}`,
            title,
            ...(typeof item.description === 'string' ? { description: item.description } : {}),
            status: isPlanStatus(item.status) ? item.status : 'pending',
          });
        }
        if (parsed.length > 0) {
          return parsed;
        }
      }
    }
  }
  return [];
}

function resolveStepBadge(
  status: AgentPlanStepStatus,
  aiMessages: ReturnType<typeof useHope>['messages']['ai'],
): {
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  pulse: boolean;
} {
  switch (status) {
    case 'pending':
      return { label: aiMessages.stepPending, tone: 'neutral', pulse: false };
    case 'in-progress':
      return { label: aiMessages.stepInProgress, tone: 'info', pulse: true };
    case 'completed':
      return { label: aiMessages.stepCompleted, tone: 'success', pulse: false };
    case 'failed':
      return { label: aiMessages.stepFailed, tone: 'danger', pulse: false };
    case 'skipped':
      return { label: aiMessages.stepSkipped, tone: 'warning', pulse: false };
  }
}

/**
 * Displays an agent execution plan with a live completion progress bar and an ordered list
 * (`<ol>`) of 5-state step cards. Consumes explicit `steps`, `AiThreadState.steps`, or plan
 * `activities` seamlessly.
 */
export function AgentPlanCards({
  title,
  steps,
  storeSteps,
  activities,
  className,
}: AgentPlanCardsProps) {
  const { messages } = useHope();
  const resolvedSteps = deriveSteps(messages.ai.step, steps, storeSteps, activities);
  const total = resolvedSteps.length;
  const completed = resolvedSteps.filter((s) => s.status === 'completed').length;
  const progressText = formatMessage(messages.ai.planProgress, { completed, total });
  const resolvedTitle = title ?? messages.ai.planTitle;

  return (
    <Card className={cn('bg-panel text-fg', className)}>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{resolvedTitle}</CardTitle>
          <span className="text-xs text-fg-muted">{progressText}</span>
        </div>
        <Progress
          value={completed}
          max={total > 0 ? total : 1}
          aria-label={progressText}
          tone={total > 0 && completed === total ? 'success' : 'default'}
        />
      </CardHeader>

      <CardContent>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {resolvedSteps.map((step, idx) => {
            const badge = resolveStepBadge(step.status, messages.ai);
            return (
              <li
                key={step.id}
                data-step-status={step.status}
                className="flex items-start justify-between gap-3 rounded-md border border-line bg-panel-2/60 px-3 py-2"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span className="mt-0.5 shrink-0 font-mono text-xs text-fg-muted">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-medium text-fg">{step.title}</p>
                    {step.description ? (
                      <p className="mt-0.5 mb-0 text-xs text-fg-muted">{step.description}</p>
                    ) : null}
                  </div>
                </div>
                <StatusPill tone={badge.tone} pulse={badge.pulse} className="shrink-0">
                  {badge.label}
                </StatusPill>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
AgentPlanCards.displayName = 'AgentPlanCards';
