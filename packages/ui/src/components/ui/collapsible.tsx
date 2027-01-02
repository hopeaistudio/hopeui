// SPDX-License-Identifier: MIT
'use client';

import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';

/** Props for the root Collapsible disclosure container. */
export type CollapsibleProps = React.ComponentPropsWithoutRef<typeof BaseCollapsible.Root>;

/** Root disclosure state provider built on Base UI Collapsible. */
export const Collapsible = BaseCollapsible.Root;

/** Props for CollapsibleTrigger supporting both `render` and legacy `asChild`. */
export interface CollapsibleTriggerProps extends React.ComponentPropsWithoutRef<
  typeof BaseCollapsible.Trigger
> {
  asChild?: boolean;
}

/** Interactive button that toggles visibility of an enclosing Collapsible panel. */
export const CollapsibleTrigger = React.forwardRef<HTMLButtonElement, CollapsibleTriggerProps>(
  function CollapsibleTrigger({ asChild = false, render, children, nativeButton, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BaseCollapsible.Trigger
        ref={ref}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        {...props}
      >
        {resolved.children}
      </BaseCollapsible.Trigger>
    );
  },
);
CollapsibleTrigger.displayName = 'CollapsibleTrigger';

/** Props for the expandable CollapsibleContent panel. */
export type CollapsibleContentProps = React.ComponentPropsWithoutRef<typeof BaseCollapsible.Panel>;

/** Expandable disclosure panel animated smoothly via the collapsible panel height variable. */
export const CollapsibleContent = React.forwardRef<HTMLDivElement, CollapsibleContentProps>(
  function CollapsibleContent({ className, ...props }, ref) {
    return (
      <BaseCollapsible.Panel
        ref={ref}
        className={cn(
          'h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-standard data-[starting-style]:h-0 data-[ending-style]:h-0',
          className,
        )}
        {...props}
      />
    );
  },
);
CollapsibleContent.displayName = 'CollapsibleContent';
