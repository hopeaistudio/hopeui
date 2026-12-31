// SPDX-License-Identifier: MIT
'use client';

import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { useIsomorphicLayoutEffect } from '@hopeui/hooks';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';

const TabsActivationContext = React.createContext<'automatic' | 'manual'>('automatic');

/** Props for the root Tabs container supporting automatic or manual keyboard activation. */
export interface TabsProps extends React.ComponentPropsWithoutRef<typeof BaseTabs.Root> {
  activationMode?: 'automatic' | 'manual';
}

/** Root Base UI Tabs container managing active tab state and keyboard navigation. */
export const Tabs = React.forwardRef<HTMLDivElement, TabsProps>(function Tabs(
  { activationMode = 'automatic', ...props },
  ref,
) {
  return (
    <TabsActivationContext.Provider value={activationMode}>
      <BaseTabs.Root ref={ref} {...props} />
    </TabsActivationContext.Provider>
  );
});
Tabs.displayName = 'Tabs';

/** Horizontal container holding TabsTrigger controls. */
export const TabsList = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof BaseTabs.List>
>(function TabsList({ className, activateOnFocus, ...props }, ref) {
  const activationMode = React.useContext(TabsActivationContext);
  return (
    <BaseTabs.List
      ref={ref}
      activateOnFocus={activateOnFocus ?? activationMode === 'automatic'}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-line bg-panel-2 p-1 text-fg-muted',
        className,
      )}
      {...props}
    />
  );
});
TabsList.displayName = 'TabsList';

/** Props for TabsTrigger supporting both `render` and legacy `asChild`. */
export interface TabsTriggerProps extends React.ComponentPropsWithoutRef<typeof BaseTabs.Tab> {
  asChild?: boolean;
}

/** Individual selectable tab button supporting arrow-key navigation and aria-selected. */
export const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  function TabsTrigger(
    { className, asChild = false, render, children, nativeButton, disabled, ...props },
    ref,
  ) {
    const resolved = resolveRenderProps({ asChild, render, children });
    const localRef = React.useRef<HTMLButtonElement | null>(null);
    const mergedRef = React.useCallback(
      (node: HTMLButtonElement | null) => {
        localRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref],
    );

    useIsomorphicLayoutEffect(() => {
      if (localRef.current instanceof HTMLButtonElement) {
        localRef.current.disabled = Boolean(disabled);
      }
    }, [disabled]);

    return (
      <BaseTabs.Tab
        ref={mergedRef}
        disabled={disabled}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        className={cn(
          'inline-flex items-center justify-center rounded-sm px-3 py-1.5 text-sm font-medium whitespace-nowrap text-fg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[active]:bg-panel data-[active]:text-fg data-[active]:shadow-xs',
          className,
        )}
        {...props}
      >
        {resolved.children}
      </BaseTabs.Tab>
    );
  },
);
TabsTrigger.displayName = 'TabsTrigger';

/** Panel region associated with an active TabsTrigger. */
export const TabsContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof BaseTabs.Panel>
>(function TabsContent({ className, ...props }, ref) {
  return (
    <BaseTabs.Panel
      ref={ref}
      className={cn(
        'mt-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
      {...props}
    />
  );
});
TabsContent.displayName = 'TabsContent';
