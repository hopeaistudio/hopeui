// SPDX-License-Identifier: MIT
'use client';

import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Custom scrollbar track and draggable thumb rendered inside {@link ScrollArea}. */
export const ScrollAreaScrollbar = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof BaseScrollArea.Scrollbar>
>(function ScrollAreaScrollbar({ className, orientation = 'vertical', ...props }, ref) {
  const baseClasses = cn(
    'flex touch-none select-none rounded-full bg-panel-2/60 p-0.5 transition-opacity',
    orientation === 'vertical' ? 'my-1 mr-1 w-2 flex-col' : 'mx-1 mb-1 h-2 flex-row',
  );

  return (
    <BaseScrollArea.Scrollbar
      ref={ref}
      orientation={orientation}
      className={
        typeof className === 'function'
          ? (state) => cn(baseClasses, className(state))
          : cn(baseClasses, className)
      }
      {...props}
    >
      <BaseScrollArea.Thumb className="relative flex-1 rounded-full bg-fg-faint/60 transition-colors hover:bg-fg-muted" />
    </BaseScrollArea.Scrollbar>
  );
});
ScrollAreaScrollbar.displayName = 'ScrollAreaScrollbar';

/** Props for the accessible {@link ScrollArea} container built on Base UI Scroll Area. */
export interface ScrollAreaProps extends Omit<
  React.ComponentPropsWithoutRef<typeof BaseScrollArea.Root>,
  'className' | 'children'
> {
  orientation?: 'vertical' | 'horizontal' | 'both';
  viewportClassName?: string;
  className?: string;
  viewportTabIndex?: number;
  'aria-label'?: string;
  children?: React.ReactNode;
}

/** Keyboard-scrollable viewport container with custom Base UI scrollbars and corner support. */
export const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea(
  {
    orientation = 'vertical',
    viewportClassName,
    className,
    viewportTabIndex = 0,
    'aria-label': ariaLabel,
    children,
    ...props
  },
  ref,
) {
  const showVertical = orientation === 'vertical' || orientation === 'both';
  const showHorizontal = orientation === 'horizontal' || orientation === 'both';

  return (
    <BaseScrollArea.Root ref={ref} className={cn('relative overflow-hidden', className)} {...props}>
      <BaseScrollArea.Viewport
        tabIndex={viewportTabIndex}
        role={ariaLabel ? 'region' : undefined}
        aria-label={ariaLabel}
        className={cn(
          'h-full w-full rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          viewportClassName,
        )}
      >
        <BaseScrollArea.Content className="min-w-full">{children}</BaseScrollArea.Content>
      </BaseScrollArea.Viewport>
      {showVertical ? <ScrollAreaScrollbar orientation="vertical" /> : null}
      {showHorizontal ? <ScrollAreaScrollbar orientation="horizontal" /> : null}
      {showVertical && showHorizontal ? <BaseScrollArea.Corner className="bg-panel-2" /> : null}
    </BaseScrollArea.Root>
  );
});
ScrollArea.displayName = 'ScrollArea';
