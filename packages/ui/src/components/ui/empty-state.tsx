// SPDX-License-Identifier: MIT
'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the {@link EmptyState} placeholder region. */
export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Centered empty-state display with optional icon, configurable heading level, description, and actions. */
export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { icon, title, description, action, headingLevel = 2, className, children, ...props },
  ref,
) {
  const { messages } = useHope();
  const resolvedTitle = title ?? messages.emptyState.title;
  const headingClassName = 'text-base font-semibold text-fg';

  const headingNode =
    headingLevel === 3 ? (
      <h3 className={headingClassName}>{resolvedTitle}</h3>
    ) : headingLevel === 4 ? (
      <h4 className={headingClassName}>{resolvedTitle}</h4>
    ) : (
      <h2 className={headingClassName}>{resolvedTitle}</h2>
    );

  return (
    <div
      ref={ref}
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line bg-panel px-6 py-10 text-center text-fg',
        className,
      )}
      {...props}
    >
      {icon ? (
        <div
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-panel-2 text-fg-muted"
        >
          {icon}
        </div>
      ) : null}
      <div className="space-y-1">
        {headingNode}
        {description ? <div className="max-w-md text-sm text-fg-muted">{description}</div> : null}
      </div>
      {children}
      {action ? (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div>
      ) : null}
    </div>
  );
});
EmptyState.displayName = 'EmptyState';
