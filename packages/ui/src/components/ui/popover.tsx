// SPDX-License-Identifier: MIT
'use client';

import { Popover as BasePopover } from '@base-ui/react/popover';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the root Popover state provider. */
export type PopoverProps = React.ComponentPropsWithoutRef<typeof BasePopover.Root>;

/** Root popover state provider built on Base UI Popover. */
export const Popover = BasePopover.Root;

/** Props for PopoverTrigger supporting both `render` and legacy `asChild`. */
export interface PopoverTriggerProps extends React.ComponentPropsWithoutRef<
  typeof BasePopover.Trigger
> {
  asChild?: boolean;
}

/** Interactive trigger element that opens an enclosing Popover. */
export const PopoverTrigger = React.forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  function PopoverTrigger({ asChild = false, render, children, nativeButton, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BasePopover.Trigger
        ref={ref}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        {...props}
      >
        {resolved.children}
      </BasePopover.Trigger>
    );
  },
);
PopoverTrigger.displayName = 'PopoverTrigger';

/** Props for the portal-rendered PopoverContent popup and anchor positioning. */
export interface PopoverContentProps extends React.ComponentPropsWithoutRef<
  typeof BasePopover.Popup
> {
  side?: BasePopover.Positioner.Props['side'];
  align?: BasePopover.Positioner.Props['align'];
  sideOffset?: BasePopover.Positioner.Props['sideOffset'];
  alignOffset?: BasePopover.Positioner.Props['alignOffset'];
  collisionPadding?: BasePopover.Positioner.Props['collisionPadding'];
}

/** Portal-rendered floating popover surface anchored to its PopoverTrigger. */
export const PopoverContent = React.forwardRef<HTMLDivElement, PopoverContentProps>(
  function PopoverContent(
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
      <BasePopover.Portal container={portalContainer}>
        <BasePopover.Positioner
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionPadding={collisionPadding}
          className="z-(--token-z-popover)"
        >
          <BasePopover.Popup
            ref={ref}
            className={cn(
              'w-72 rounded-md border border-line bg-panel p-4 text-sm text-fg shadow-overlay focus-visible:outline-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
              className,
            )}
            {...props}
          />
        </BasePopover.Positioner>
      </BasePopover.Portal>
    );
  },
);
PopoverContent.displayName = 'PopoverContent';

/** Props for an accessible PopoverTitle heading. */
export type PopoverTitleProps = React.ComponentPropsWithoutRef<typeof BasePopover.Title>;

/** Accessible heading automatically linked to PopoverContent via aria-labelledby. */
export const PopoverTitle = React.forwardRef<HTMLHeadingElement, PopoverTitleProps>(
  function PopoverTitle({ className, ...props }, ref) {
    return (
      <BasePopover.Title
        ref={ref}
        className={cn('text-sm font-semibold leading-tight text-fg', className)}
        {...props}
      />
    );
  },
);
PopoverTitle.displayName = 'PopoverTitle';

/** Props for an accessible PopoverDescription paragraph. */
export type PopoverDescriptionProps = React.ComponentPropsWithoutRef<
  typeof BasePopover.Description
>;

/** Accessible description automatically linked to PopoverContent via aria-describedby. */
export const PopoverDescription = React.forwardRef<HTMLParagraphElement, PopoverDescriptionProps>(
  function PopoverDescription({ className, ...props }, ref) {
    return (
      <BasePopover.Description
        ref={ref}
        className={cn('mt-1 text-sm text-fg-muted', className)}
        {...props}
      />
    );
  },
);
PopoverDescription.displayName = 'PopoverDescription';

/** Props for PopoverClose supporting both `render` and legacy `asChild`. */
export interface PopoverCloseProps extends React.ComponentPropsWithoutRef<
  typeof BasePopover.Close
> {
  asChild?: boolean;
}

/** Interactive control that dismisses an enclosing Popover. */
export const PopoverClose = React.forwardRef<HTMLButtonElement, PopoverCloseProps>(
  function PopoverClose({ asChild = false, render, children, nativeButton, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BasePopover.Close
        ref={ref}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        {...props}
      >
        {resolved.children}
      </BasePopover.Close>
    );
  },
);
PopoverClose.displayName = 'PopoverClose';
