// SPDX-License-Identifier: MIT
'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** CVA class generator for {@link StatusPill} semantic tone variants. */
export const statusPillVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border bg-panel-2 px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      tone: {
        neutral: 'border-line text-fg',
        info: 'border-primary/40 text-primary-text',
        success: 'border-ok/40 text-ok',
        warning: 'border-warning/40 text-warning',
        danger: 'border-destructive/40 text-destructive',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

type StatusPillTone = NonNullable<VariantProps<typeof statusPillVariants>['tone']>;

const DOT_TONE_CLASSES: Record<StatusPillTone, string> = {
  neutral: 'bg-fg-muted',
  info: 'bg-primary',
  success: 'bg-ok',
  warning: 'bg-warning',
  danger: 'bg-destructive',
};

/** Props for the inline {@link StatusPill} status indicator component. */
export interface StatusPillProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof statusPillVariants> {
  dot?: boolean;
  pulse?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Accessible inline status indicator pairing semantic text with an optional pulsing dot. */
export const StatusPill = React.forwardRef<HTMLSpanElement, StatusPillProps>(function StatusPill(
  { tone = 'neutral', dot = true, pulse = false, className, children, ...props },
  ref,
) {
  const resolvedTone: StatusPillTone = tone ?? 'neutral';
  const dotColorClass = DOT_TONE_CLASSES[resolvedTone];

  return (
    <span
      ref={ref}
      className={cn(statusPillVariants({ tone: resolvedTone }), className)}
      {...props}
    >
      {dot ? (
        <span aria-hidden="true" className="relative flex h-2 w-2 shrink-0">
          {pulse ? (
            <span
              className={cn(
                'absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping motion-reduce:animate-none',
                dotColorClass,
              )}
            />
          ) : null}
          <span className={cn('relative inline-flex h-2 w-2 rounded-full', dotColorClass)} />
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
});
StatusPill.displayName = 'StatusPill';
