// SPDX-License-Identifier: MIT

import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Context provider controlling shared Tooltip hover delay and skip behavior. */
export const TooltipProvider = TooltipPrimitive.Provider;

/** Root Radix Tooltip state controller for an individual trigger and popup. */
export const Tooltip = TooltipPrimitive.Root;

/** Interactive element that reveals TooltipContent on hover or keyboard focus. */
export const TooltipTrigger = TooltipPrimitive.Trigger;

/** Portal-rendered accessible tooltip popup dismissed on blur or Escape. */
export const TooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(function TooltipContent({ className, sideOffset = 6, ...props }, ref) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-w-xs rounded-sm border border-line bg-panel px-2.5 py-1.5 text-xs font-medium text-fg shadow-md',
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
});
TooltipContent.displayName = 'TooltipContent';
