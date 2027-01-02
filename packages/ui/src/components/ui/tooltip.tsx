// SPDX-License-Identifier: MIT
'use client';

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for TooltipProvider with Radix-compatible delayDuration and skipDelayDuration aliases. */
export interface TooltipProviderProps {
  children?: React.ReactNode;
  delay?: number;
  closeDelay?: number;
  timeout?: number;
  delayDuration?: number;
  skipDelayDuration?: number;
}

/** Context provider controlling shared Tooltip hover delay and skip behavior. */
export function TooltipProvider({
  children,
  delay,
  closeDelay,
  timeout,
  delayDuration = 700,
  skipDelayDuration = 300,
}: TooltipProviderProps) {
  return (
    <BaseTooltip.Provider
      delay={delay ?? delayDuration}
      closeDelay={closeDelay}
      timeout={timeout ?? skipDelayDuration}
    >
      {children}
    </BaseTooltip.Provider>
  );
}

/** Root Base UI Tooltip state controller for an individual trigger and popup. */
export const Tooltip = BaseTooltip.Root;

/** Props for TooltipTrigger supporting both `render` and legacy `asChild`. */
export interface TooltipTriggerProps extends React.ComponentPropsWithoutRef<
  typeof BaseTooltip.Trigger
> {
  asChild?: boolean;
}

/** Interactive element that reveals TooltipContent on hover or keyboard focus. */
export const TooltipTrigger = React.forwardRef<HTMLButtonElement, TooltipTriggerProps>(
  function TooltipTrigger({ asChild = false, render, children, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BaseTooltip.Trigger ref={ref} render={resolved.render} {...props}>
        {resolved.children}
      </BaseTooltip.Trigger>
    );
  },
);
TooltipTrigger.displayName = 'TooltipTrigger';

/** Props for TooltipContent positioning and popup styling. */
export interface TooltipContentProps extends React.ComponentPropsWithoutRef<
  typeof BaseTooltip.Popup
> {
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  alignOffset?: number;
  collisionPadding?: number;
}

/** Portal-rendered accessible tooltip popup dismissed on blur or Escape. */
export const TooltipContent = React.forwardRef<HTMLDivElement, TooltipContentProps>(
  function TooltipContent(
    {
      className,
      side = 'top',
      align = 'center',
      sideOffset = 6,
      alignOffset,
      collisionPadding,
      ...props
    },
    ref,
  ) {
    const { portalContainer } = useHope();
    return (
      <BaseTooltip.Portal container={portalContainer}>
        <BaseTooltip.Positioner
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionPadding={collisionPadding}
          className="z-(--token-z-tooltip)"
        >
          <BaseTooltip.Popup
            ref={ref}
            role="tooltip"
            className={cn(
              'max-w-xs rounded-sm border border-line bg-panel px-2.5 py-1.5 text-xs font-medium text-fg shadow-overlay',
              className,
            )}
            {...props}
          />
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    );
  },
);
TooltipContent.displayName = 'TooltipContent';
