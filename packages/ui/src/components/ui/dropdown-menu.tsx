// SPDX-License-Identifier: MIT
'use client';

import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Check, ChevronRight } from 'lucide-react';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the root DropdownMenu state provider. */
export type DropdownMenuProps = React.ComponentPropsWithoutRef<typeof BaseMenu.Root>;

/** Root dropdown menu state provider built on Base UI Menu. */
export const DropdownMenu = BaseMenu.Root;

/** Props for DropdownMenuTrigger supporting both `render` and legacy `asChild`. */
export interface DropdownMenuTriggerProps extends React.ComponentPropsWithoutRef<
  typeof BaseMenu.Trigger
> {
  asChild?: boolean;
}

/** Interactive trigger button that toggles an enclosing DropdownMenu. */
export const DropdownMenuTrigger = React.forwardRef<HTMLButtonElement, DropdownMenuTriggerProps>(
  function DropdownMenuTrigger({ asChild = false, render, children, nativeButton, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BaseMenu.Trigger
        ref={ref}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        {...props}
      >
        {resolved.children}
      </BaseMenu.Trigger>
    );
  },
);
DropdownMenuTrigger.displayName = 'DropdownMenuTrigger';

/** Props for the portal-rendered DropdownMenuContent popup and anchor positioning. */
export interface DropdownMenuContentProps extends React.ComponentPropsWithoutRef<
  typeof BaseMenu.Popup
> {
  side?: BaseMenu.Positioner.Props['side'];
  align?: BaseMenu.Positioner.Props['align'];
  sideOffset?: BaseMenu.Positioner.Props['sideOffset'];
  alignOffset?: BaseMenu.Positioner.Props['alignOffset'];
  collisionPadding?: BaseMenu.Positioner.Props['collisionPadding'];
}

/** Portal-rendered dropdown menu surface with keyboard roving focus and Escape dismissal. */
export const DropdownMenuContent = React.forwardRef<HTMLDivElement, DropdownMenuContentProps>(
  function DropdownMenuContent(
    {
      className,
      side = 'bottom',
      align = 'start',
      sideOffset = 4,
      alignOffset,
      collisionPadding,
      ...props
    },
    ref,
  ) {
    const { portalContainer } = useHope();
    return (
      <BaseMenu.Portal container={portalContainer}>
        <BaseMenu.Positioner
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionPadding={collisionPadding}
          className="z-(--token-z-popover)"
        >
          <BaseMenu.Popup
            ref={ref}
            className={cn(
              'min-w-44 rounded-md border border-line bg-panel p-1 text-fg shadow-overlay focus-visible:outline-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
              className,
            )}
            {...props}
          />
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    );
  },
);
DropdownMenuContent.displayName = 'DropdownMenuContent';

/** Props for an interactive DropdownMenuItem row. */
export type DropdownMenuItemProps = React.ComponentPropsWithoutRef<typeof BaseMenu.Item>;

/** Actionable menu item row supporting keyboard highlighting and disabled states. */
export const DropdownMenuItem = React.forwardRef<HTMLDivElement, DropdownMenuItemProps>(
  function DropdownMenuItem({ className, ...props }, ref) {
    return (
      <BaseMenu.Item
        ref={ref}
        className={cn(
          'relative flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[highlighted]:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          className,
        )}
        {...props}
      />
    );
  },
);
DropdownMenuItem.displayName = 'DropdownMenuItem';

/** Props for a checkable DropdownMenuCheckboxItem row. */
export type DropdownMenuCheckboxItemProps = React.ComponentPropsWithoutRef<
  typeof BaseMenu.CheckboxItem
>;

/** Toggleable checkbox menu item rendering a checkmark indicator when checked. */
export const DropdownMenuCheckboxItem = React.forwardRef<
  HTMLDivElement,
  DropdownMenuCheckboxItemProps
>(function DropdownMenuCheckboxItem({ className, children, ...props }, ref) {
  return (
    <BaseMenu.CheckboxItem
      ref={ref}
      className={cn(
        'relative flex cursor-pointer items-center rounded-sm py-1.5 pr-3 pl-8 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[highlighted]:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex h-4 w-4 items-center justify-center">
        <BaseMenu.CheckboxItemIndicator>
          <Check className="h-4 w-4 text-primary-text" aria-hidden="true" />
        </BaseMenu.CheckboxItemIndicator>
      </span>
      {children}
    </BaseMenu.CheckboxItem>
  );
});
DropdownMenuCheckboxItem.displayName = 'DropdownMenuCheckboxItem';

/** Props for a DropdownMenuRadioGroup managing mutually exclusive radio items. */
export type DropdownMenuRadioGroupProps<Value = string> = BaseMenu.RadioGroup.Props<Value>;

/** Logical radio group controlling single selection across child DropdownMenuRadioItem entries. */
export const DropdownMenuRadioGroup = BaseMenu.RadioGroup;

/** Props for a selectable DropdownMenuRadioItem row. */
export type DropdownMenuRadioItemProps = React.ComponentPropsWithoutRef<typeof BaseMenu.RadioItem>;

/** Single-choice radio menu item displaying a selection indicator inside DropdownMenuRadioGroup. */
export const DropdownMenuRadioItem = React.forwardRef<HTMLDivElement, DropdownMenuRadioItemProps>(
  function DropdownMenuRadioItem({ className, children, ...props }, ref) {
    return (
      <BaseMenu.RadioItem
        ref={ref}
        className={cn(
          'relative flex cursor-pointer items-center rounded-sm py-1.5 pr-3 pl-8 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[highlighted]:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          className,
        )}
        {...props}
      >
        <span className="absolute left-2 flex h-4 w-4 items-center justify-center">
          <BaseMenu.RadioItemIndicator>
            <Check className="h-4 w-4 text-primary-text" aria-hidden="true" />
          </BaseMenu.RadioItemIndicator>
        </span>
        {children}
      </BaseMenu.RadioItem>
    );
  },
);
DropdownMenuRadioItem.displayName = 'DropdownMenuRadioItem';

/** Props for a semantic DropdownMenuGroup container. */
export type DropdownMenuGroupProps = React.ComponentPropsWithoutRef<typeof BaseMenu.Group>;

/** Semantic container grouping related menu items with an associated label. */
export const DropdownMenuGroup = BaseMenu.Group;

/** Props for a non-interactive DropdownMenuGroupLabel heading. */
export type DropdownMenuGroupLabelProps = React.ComponentPropsWithoutRef<
  typeof BaseMenu.GroupLabel
>;

/** Non-interactive section label associated with an enclosing DropdownMenuGroup or RadioGroup. */
export const DropdownMenuGroupLabel = React.forwardRef<HTMLDivElement, DropdownMenuGroupLabelProps>(
  function DropdownMenuGroupLabel({ className, ...props }, ref) {
    return (
      <BaseMenu.GroupLabel
        ref={ref}
        className={cn('px-2.5 py-1.5 text-xs font-semibold text-fg-muted', className)}
        {...props}
      />
    );
  },
);
DropdownMenuGroupLabel.displayName = 'DropdownMenuGroupLabel';

/** Alias props type for {@link DropdownMenuLabel}. */
export type DropdownMenuLabelProps = DropdownMenuGroupLabelProps;

/** Convenience alias for {@link DropdownMenuGroupLabel}. */
export const DropdownMenuLabel = DropdownMenuGroupLabel;

/** Props for a visual divider inside a DropdownMenu. */
export type DropdownMenuSeparatorProps = React.ComponentPropsWithoutRef<typeof BaseMenu.Separator>;

/** Horizontal divider separating logical groups inside a DropdownMenu. */
export const DropdownMenuSeparator = React.forwardRef<HTMLDivElement, DropdownMenuSeparatorProps>(
  function DropdownMenuSeparator({ className, ...props }, ref) {
    return (
      <BaseMenu.Separator
        ref={ref}
        className={cn('my-1 h-0 border-t border-line', className)}
        {...props}
      />
    );
  },
);
DropdownMenuSeparator.displayName = 'DropdownMenuSeparator';

/** Props for a nested DropdownMenuSub submenu controller. */
export type DropdownMenuSubProps = React.ComponentPropsWithoutRef<typeof BaseMenu.SubmenuRoot>;

/** Nested submenu root provider built on Base UI Menu.SubmenuRoot. */
export const DropdownMenuSub = BaseMenu.SubmenuRoot;

/** Props for the trigger row that opens a nested DropdownMenuSub. */
export type DropdownMenuSubTriggerProps = React.ComponentPropsWithoutRef<
  typeof BaseMenu.SubmenuTrigger
>;

/** Interactive menu row with a trailing chevron that opens a nested submenu. */
export const DropdownMenuSubTrigger = React.forwardRef<HTMLDivElement, DropdownMenuSubTriggerProps>(
  function DropdownMenuSubTrigger({ className, children, ...props }, ref) {
    return (
      <BaseMenu.SubmenuTrigger
        ref={ref}
        className={cn(
          'relative flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[popup-open]:bg-panel-2 data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          className,
        )}
        {...props}
      >
        {children}
        <ChevronRight className="ml-auto h-4 w-4 text-fg-muted" aria-hidden="true" />
      </BaseMenu.SubmenuTrigger>
    );
  },
);
DropdownMenuSubTrigger.displayName = 'DropdownMenuSubTrigger';

/** Props for the portal-rendered DropdownMenuSubContent popup. */
export interface DropdownMenuSubContentProps extends React.ComponentPropsWithoutRef<
  typeof BaseMenu.Popup
> {
  side?: BaseMenu.Positioner.Props['side'];
  align?: BaseMenu.Positioner.Props['align'];
  sideOffset?: BaseMenu.Positioner.Props['sideOffset'];
  alignOffset?: BaseMenu.Positioner.Props['alignOffset'];
  collisionPadding?: BaseMenu.Positioner.Props['collisionPadding'];
}

/** Portal-rendered submenu surface anchored beside its DropdownMenuSubTrigger. */
export const DropdownMenuSubContent = React.forwardRef<HTMLDivElement, DropdownMenuSubContentProps>(
  function DropdownMenuSubContent(
    {
      className,
      side = 'inline-end',
      align = 'start',
      sideOffset = 2,
      alignOffset = -4,
      collisionPadding,
      ...props
    },
    ref,
  ) {
    const { portalContainer } = useHope();
    return (
      <BaseMenu.Portal container={portalContainer}>
        <BaseMenu.Positioner
          side={side}
          align={align}
          sideOffset={sideOffset}
          alignOffset={alignOffset}
          collisionPadding={collisionPadding}
          className="z-(--token-z-popover)"
        >
          <BaseMenu.Popup
            ref={ref}
            className={cn(
              'min-w-44 rounded-md border border-line bg-panel p-1 text-fg shadow-overlay focus-visible:outline-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
              className,
            )}
            {...props}
          />
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    );
  },
);
DropdownMenuSubContent.displayName = 'DropdownMenuSubContent';
