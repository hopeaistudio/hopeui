// SPDX-License-Identifier: MIT

'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** CVA class generator for Spinner sizing variants. */
export const spinnerVariants = cva(
  'inline-block rounded-full border-2 border-panel-2 border-t-primary motion-safe:animate-spin motion-reduce:animate-none',
  {
    variants: {
      size: {
        sm: 'h-4 w-4',
        md: 'h-5 w-5',
        lg: 'h-7 w-7',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);

/** Props for the accessible Spinner loading indicator. */
export interface SpinnerProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof spinnerVariants> {
  label?: string;
}

/** Accessible loading spinner exposing role="status", customizable label, and reduced-motion support. */
export const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(function Spinner(
  { className, size, label, 'aria-label': ariaLabel, ...props },
  ref,
) {
  const { messages } = useHope();
  const accessibleLabel = ariaLabel ?? label ?? messages.common.loading;
  return (
    <span
      ref={ref}
      role="status"
      aria-label={accessibleLabel}
      className="inline-flex items-center justify-center"
      {...props}
    >
      <span aria-hidden="true" className={cn(spinnerVariants({ size }), className)} />
      <span className="sr-only">{accessibleLabel}</span>
    </span>
  );
});
Spinner.displayName = 'Spinner';
