// SPDX-License-Identifier: MIT
'use client';

import { PreviewCard as BasePreviewCard } from '@base-ui/react/preview-card';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

interface HoverCardDelayContextValue {
  openDelay: number;
  closeDelay: number;
}

const HoverCardDelayContext = React.createContext<HoverCardDelayContextValue>({
  openDelay: 600,
  closeDelay: 300,
});

/** Props for the root HoverCard state provider with configurable open and close delays. */
export interface HoverCardProps extends BasePreviewCard.Root.Props {
  openDelay?: number;
  closeDelay?: number;
}

/** Root hover preview card controller built on Base UI PreviewCard. */
export function HoverCard({
  openDelay = 600,
  closeDelay = 300,
  children,
  ...props
}: HoverCardProps) {
  const delayConfig = React.useMemo(() => ({ openDelay, closeDelay }), [openDelay, closeDelay]);
  return (
    <HoverCardDelayContext.Provider value={delayConfig}>
      <BasePreviewCard.Root {...props}>{children}</BasePreviewCard.Root>
    </HoverCardDelayContext.Provider>
  );
}

/** Props for HoverCardTrigger supporting both `render` and legacy `asChild`. */
export interface HoverCardTriggerProps extends React.ComponentPropsWithoutRef<
  typeof BasePreviewCard.Trigger
> {
  asChild?: boolean;
}

/** Anchor link or custom element that reveals HoverCardContent on hover or keyboard focus. */
export const HoverCardTrigger = React.forwardRef<HTMLAnchorElement, HoverCardTriggerProps>(
  function HoverCardTrigger(
    { asChild = false, render, children, delay, closeDelay, ...props },
    ref,
  ) {
    const delayContext = React.useContext(HoverCardDelayContext);
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BasePreviewCard.Trigger
        ref={ref}
        render={resolved.render}
        delay={delay ?? delayContext.openDelay}
        closeDelay={closeDelay ?? delayContext.closeDelay}
        {...props}
      >
        {resolved.children}
      </BasePreviewCard.Trigger>
    );
  },
);
HoverCardTrigger.displayName = 'HoverCardTrigger';

/** Props for the portal-rendered HoverCardContent popup and anchor positioning. */
export interface HoverCardContentProps extends React.ComponentPropsWithoutRef<
  typeof BasePreviewCard.Popup
> {
  side?: BasePreviewCard.Positioner.Props['side'];
  align?: BasePreviewCard.Positioner.Props['align'];
  sideOffset?: BasePreviewCard.Positioner.Props['sideOffset'];
  alignOffset?: BasePreviewCard.Positioner.Props['alignOffset'];
  collisionPadding?: BasePreviewCard.Positioner.Props['collisionPadding'];
}

/** Portal-rendered supplementary preview card anchored to HoverCardTrigger. */
export const HoverCardContent = React.forwardRef<HTMLDivElement, HoverCardContentProps>(
  function HoverCardContent(
    {
      className,
      side = 'bottom',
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
      <BasePreviewCard.Portal container={portalContainer}>
        <BasePreviewCard.Positioner
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionPadding={collisionPadding}
          className="z-(--token-z-popover)"
        >
          <BasePreviewCard.Popup
            ref={ref}
            className={cn(
              'w-72 rounded-md border border-line bg-panel p-4 text-sm text-fg shadow-overlay focus-visible:outline-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
              className,
            )}
            {...props}
          />
        </BasePreviewCard.Positioner>
      </BasePreviewCard.Portal>
    );
  },
);
HoverCardContent.displayName = 'HoverCardContent';
