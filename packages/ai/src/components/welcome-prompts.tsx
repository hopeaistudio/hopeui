// SPDX-License-Identifier: MIT
'use client';

import { Card, cn, useHope } from '@hopeui/ui';
import * as React from 'react';

/** Single suggested starter prompt displayed by {@link WelcomePrompts}. */
export interface WelcomePromptItem {
  id: string;
  title: string;
  description?: string;
  prompt: string;
  icon?: React.ReactNode;
}

/** Props for {@link WelcomePrompts}. */
export interface WelcomePromptsProps {
  title?: string;
  description?: string;
  prompts: readonly WelcomePromptItem[];
  onSelectPrompt: (item: WelcomePromptItem) => void;
  className?: string;
}

/**
 * Empty-conversation starter grid presenting localized headings and keyboard-accessible
 * suggested prompt cards that trigger `onSelectPrompt` on activation.
 */
export function WelcomePrompts({
  title,
  description,
  prompts,
  onSelectPrompt,
  className,
}: WelcomePromptsProps) {
  const { messages } = useHope();
  const resolvedTitle = title ?? messages.ai.welcomeTitle;

  return (
    <section
      aria-label={messages.ai.welcomePrompts}
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-line bg-panel p-5 text-fg',
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-base font-semibold text-fg">{resolvedTitle}</h2>
        {description ? <p className="m-0 text-sm text-fg-muted">{description}</p> : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {prompts.map((item) => (
          <Card
            key={item.id}
            className="overflow-hidden border-line bg-panel-2/60 p-0 shadow-none transition-colors hover:border-primary/50 hover:bg-panel-2"
          >
            <button
              type="button"
              onClick={() => onSelectPrompt(item)}
              className="flex h-full w-full flex-col items-start gap-1.5 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-fg">
                {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                <span>{item.title}</span>
              </span>
              {item.description ? (
                <span className="text-xs leading-relaxed text-fg-muted">{item.description}</span>
              ) : null}
            </button>
          </Card>
        ))}
      </div>
    </section>
  );
}
WelcomePrompts.displayName = 'WelcomePrompts';
