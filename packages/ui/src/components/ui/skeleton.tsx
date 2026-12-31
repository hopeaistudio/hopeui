// SPDX-License-Identifier: MIT

import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Props for the decorative Skeleton loading placeholder. */
export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

/** Decorative aria-hidden loading placeholder that halts animation under reduced motion. */
export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(function Skeleton(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        'rounded-sm bg-panel-2 motion-safe:animate-pulse motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  );
});
Skeleton.displayName = 'Skeleton';
