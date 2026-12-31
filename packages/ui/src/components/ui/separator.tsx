// SPDX-License-Identifier: MIT
'use client';

import { Separator as BaseSeparator } from '@base-ui/react/separator';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Props for the accessible {@link Separator} visual or semantic divider. */
export interface SeparatorProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  'color' | 'defaultValue' | 'defaultChecked'
> {
  orientation?: 'horizontal' | 'vertical';
  decorative?: boolean;
  className?: string;
}

/** Horizontal or vertical divider rendered as decorative or semantic Base UI Separator. */
export const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(function Separator(
  { orientation = 'horizontal', decorative = true, className, ...props },
  ref,
) {
  const classes = cn(
    'shrink-0 bg-line',
    orientation === 'vertical' ? 'h-full w-px self-stretch' : 'h-px w-full',
    className,
  );

  if (decorative) {
    return (
      <div ref={ref} role="none" data-orientation={orientation} className={classes} {...props} />
    );
  }

  return <BaseSeparator ref={ref} orientation={orientation} className={classes} {...props} />;
});
Separator.displayName = 'Separator';
