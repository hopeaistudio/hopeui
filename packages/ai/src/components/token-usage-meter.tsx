// SPDX-License-Identifier: MIT
'use client';

import { aggregateTokenUsage, type TokenUsage } from '@ag-ui/core';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  cn,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';

/** Props for the {@link TokenUsageMeter} component. */
export interface TokenUsageMeterProps {
  usage: readonly TokenUsage[];
  contextLimit?: number;
  className?: string;
}

interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cachedTokens: number;
  totalTokens: number;
}

function safeNonNegative(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function summarizeUsage(aggregated: readonly TokenUsage[]): UsageTotals {
  let inputTokens = 0;
  let outputTokens = 0;
  let reasoningTokens = 0;
  let cachedTokens = 0;
  let totalTokens = 0;

  for (const entry of aggregated) {
    const inp = safeNonNegative(entry.inputTokens);
    const out = safeNonNegative(entry.outputTokens);
    inputTokens += inp;
    outputTokens += out;
    reasoningTokens += safeNonNegative(entry.reasoningTokens);
    cachedTokens += safeNonNegative(entry.cachedInputTokens);
    totalTokens += entry.totalTokens !== undefined ? safeNonNegative(entry.totalTokens) : inp + out;
  }

  return { inputTokens, outputTokens, reasoningTokens, cachedTokens, totalTokens };
}

/**
 * Accessible token consumption meter aggregating `@ag-ui/core` `TokenUsage[]` entries via
 * `aggregateTokenUsage`. Declares `role="meter"` with `aria-valuemin/max/now` and opens a
 * {@link Popover} displaying input, output, reasoning, cached, and total token breakdowns.
 */
export function TokenUsageMeter({ usage, contextLimit, className }: TokenUsageMeterProps) {
  const { messages } = useHope();
  const aggregated = React.useMemo(() => aggregateTokenUsage([...usage]), [usage]);
  const totals = React.useMemo(() => summarizeUsage(aggregated), [aggregated]);

  const validContextLimit =
    typeof contextLimit === 'number' && Number.isFinite(contextLimit) && contextLimit > 0
      ? contextLimit
      : undefined;

  const maxTokens = validContextLimit ?? Math.max(totals.totalTokens, 1);
  const clampedNow = Math.min(maxTokens, Math.max(0, totals.totalTokens));
  const percent =
    validContextLimit !== undefined
      ? Math.max(0, Math.min(100, Math.round((totals.totalTokens / validContextLimit) * 100)))
      : totals.totalTokens > 0
        ? 100
        : 0;

  const valueText =
    validContextLimit !== undefined
      ? formatMessage(messages.ai.contextUsage, { percent })
      : `${totals.totalTokens.toLocaleString()} ${messages.ai.totalTokens}`;

  const barToneClass =
    validContextLimit !== undefined && percent >= 95
      ? 'bg-destructive'
      : validContextLimit !== undefined && percent >= 80
        ? 'bg-warning'
        : 'bg-primary';

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`${messages.ai.tokenUsage}: ${valueText}`}
        className={cn(
          'inline-flex flex-col gap-1.5 rounded-md border border-line bg-panel px-3 py-2 text-left text-xs text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          className,
        )}
      >
        <span className="flex w-full items-center justify-between gap-3">
          <span className="font-medium text-fg">{messages.ai.tokenUsage}</span>
          <span className="font-mono text-fg-muted">{valueText}</span>
        </span>
        <span
          role="meter"
          aria-label={messages.ai.tokenUsage}
          aria-valuemin={0}
          aria-valuemax={maxTokens}
          aria-valuenow={clampedNow}
          aria-valuetext={valueText}
          className="block h-2 w-44 overflow-hidden rounded-full border border-line bg-panel-2"
        >
          <span
            className={cn('block h-full rounded-full transition-all', barToneClass)}
            style={{ width: `${percent}%` }}
          />
        </span>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-72">
        <PopoverTitle>{messages.ai.tokenUsage}</PopoverTitle>
        <dl className="mt-3 mb-0 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          <dt className="text-fg-muted">{messages.ai.inputTokens}</dt>
          <dd className="m-0 text-right font-mono text-fg">
            {totals.inputTokens.toLocaleString()}
          </dd>

          <dt className="text-fg-muted">{messages.ai.outputTokens}</dt>
          <dd className="m-0 text-right font-mono text-fg">
            {totals.outputTokens.toLocaleString()}
          </dd>

          <dt className="text-fg-muted">{messages.ai.reasoningTokens}</dt>
          <dd className="m-0 text-right font-mono text-fg">
            {totals.reasoningTokens.toLocaleString()}
          </dd>

          <dt className="text-fg-muted">{messages.ai.cachedTokens}</dt>
          <dd className="m-0 text-right font-mono text-fg">
            {totals.cachedTokens.toLocaleString()}
          </dd>

          <dt className="border-t border-line pt-1.5 font-semibold text-fg">
            {messages.ai.totalTokens}
          </dt>
          <dd className="m-0 border-t border-line pt-1.5 text-right font-mono font-semibold text-fg">
            {totals.totalTokens.toLocaleString()}
          </dd>
        </dl>

        {aggregated.length > 1 ? (
          <ul className="mt-3 mb-0 flex list-none flex-col gap-1 border-t border-line pt-2 p-0 text-xs text-fg-muted">
            {aggregated.map((entry, index) => (
              <li
                key={`${entry.provider ?? 'provider'}-${entry.model ?? 'model'}-${index}`}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate font-mono">
                  {[entry.provider, entry.model].filter(Boolean).join(' / ') || `#${index + 1}`}
                </span>
                <span className="shrink-0 font-mono">
                  {(entry.totalTokens !== undefined
                    ? safeNonNegative(entry.totalTokens)
                    : safeNonNegative(entry.inputTokens) + safeNonNegative(entry.outputTokens)
                  ).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
TokenUsageMeter.displayName = 'TokenUsageMeter';
