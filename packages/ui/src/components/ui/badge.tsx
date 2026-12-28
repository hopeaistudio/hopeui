// SPDX-License-Identifier: MIT

import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** CVA class generator for Badge status variants. */
export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-line bg-panel-2 text-fg',
        ok: 'border-ok/40 bg-panel-2 text-ok',
        danger: 'border-destructive/40 bg-panel-2 text-destructive',
        warn: 'border-warning/40 bg-panel-2 text-warning',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/** Props for the Badge inline status label component. */
export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

/** Compact inline status badge with high-contrast semantic variants. */
export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { className, variant, ...props },
  ref,
) {
  return <span ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />;
});
Badge.displayName = 'Badge';
