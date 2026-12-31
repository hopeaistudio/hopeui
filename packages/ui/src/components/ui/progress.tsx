// SPDX-License-Identifier: MIT

'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** CVA class generator for Progress indicator bar tone variants. */
export const progressIndicatorVariants = cva('h-full rounded-full transition-all', {
  variants: {
    tone: {
      default: 'bg-primary',
      success: 'bg-ok',
      warning: 'bg-warning',
      destructive: 'bg-destructive',
    },
  },
  defaultVariants: {
    tone: 'default',
  },
});

/** Props for the accessible Progress meter supporting determinate and indeterminate modes. */
export interface ProgressProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof progressIndicatorVariants> {
  value?: number | null;
  min?: number;
  max?: number;
}

/** Accessible progressbar indicator with semantic tones and reduced-motion support. */
export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  {
    className,
    tone,
    value,
    min = 0,
    max = 100,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const isDeterminate = typeof value === 'number' && !Number.isNaN(value);
  const clamped = isDeterminate ? Math.min(max, Math.max(min, value)) : undefined;
  const range = max - min;
  const percent = clamped !== undefined && range > 0 ? ((clamped - min) / range) * 100 : undefined;

  return (
    <div
      ref={ref}
      role="progressbar"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={clamped}
      aria-label={!ariaLabel && !ariaLabelledby ? messages.progress.label : ariaLabel}
      aria-labelledby={ariaLabelledby}
      className={cn(
        'relative h-2.5 w-full overflow-hidden rounded-full border border-line bg-panel-2',
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          progressIndicatorVariants({ tone }),
          !isDeterminate ? 'w-1/3 motion-safe:animate-pulse motion-reduce:animate-none' : undefined,
        )}
        style={percent !== undefined ? { width: `${percent}%` } : undefined}
      />
    </div>
  );
});
Progress.displayName = 'Progress';
