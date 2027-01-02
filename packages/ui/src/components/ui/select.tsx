// SPDX-License-Identifier: MIT
'use client';

import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

interface SelectItemOption {
  value: string;
  label: React.ReactNode;
}

const SELECT_ITEM_TAG = Symbol.for('hopeui.select-item');

function collectSelectItems(
  nodes: React.ReactNode,
  out: SelectItemOption[] = [],
): SelectItemOption[] {
  React.Children.forEach(nodes, (child) => {
    if (!React.isValidElement(child)) {
      return;
    }
    const childType = child.type as unknown as Record<symbol, unknown> | undefined;
    const childProps = child.props as { value?: unknown; children?: React.ReactNode };
    if (childType && childType[SELECT_ITEM_TAG] === true && typeof childProps.value === 'string') {
      out.push({ value: childProps.value, label: childProps.children });
      return;
    }
    if (childProps.children !== undefined) {
      collectSelectItems(childProps.children, out);
    }
  });
  return out;
}

/** Props for the root Select component built on Base UI Select. */
export interface SelectProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  name?: string;
  required?: boolean;
  items?: readonly SelectItemOption[] | Record<string, React.ReactNode>;
  children?: React.ReactNode;
}

/** Root Base UI Select state provider for accessible custom dropdowns. */
export function Select({
  value,
  defaultValue,
  onValueChange,
  open,
  defaultOpen,
  onOpenChange,
  disabled,
  name,
  required,
  items,
  children,
}: SelectProps) {
  const resolvedItems = React.useMemo(() => {
    if (items !== undefined) {
      return items;
    }
    return collectSelectItems(children);
  }, [items, children]);

  return (
    <BaseSelect.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        if (next !== null && next !== undefined) {
          onValueChange?.(String(next));
        }
      }}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={(nextOpen) => onOpenChange?.(nextOpen)}
      disabled={disabled}
      name={name}
      required={required}
      items={resolvedItems}
    >
      {children}
    </BaseSelect.Root>
  );
}

/** Logical grouping wrapper for related SelectItem options. */
export const SelectGroup = BaseSelect.Group;

/** Props for SelectValue displaying the current selection or placeholder. */
export type SelectValueProps = React.ComponentPropsWithoutRef<typeof BaseSelect.Value>;

/** Displays the currently selected value or placeholder inside SelectTrigger. */
export const SelectValue = React.forwardRef<HTMLSpanElement, SelectValueProps>(function SelectValue(
  { placeholder, ...props },
  ref,
) {
  const { messages } = useHope();
  return (
    <BaseSelect.Value
      ref={ref}
      placeholder={placeholder ?? messages.select.placeholder}
      {...props}
    />
  );
});
SelectValue.displayName = 'SelectValue';

/** Interactive button trigger that toggles the Base UI Select listbox popover. */
export const SelectTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof BaseSelect.Trigger>
>(function SelectTrigger({ className, children, ...props }, ref) {
  return (
    <BaseSelect.Trigger
      ref={ref}
      className={cn(
        'inline-flex h-9 w-full items-center justify-between gap-2 rounded-sm border border-line bg-field px-3 py-2 text-sm text-fg transition-colors placeholder:text-fg-faint focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
      <BaseSelect.Icon className="flex shrink-0 items-center">
        <ChevronDown className="h-4 w-4 text-fg-muted" aria-hidden="true" />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
});
SelectTrigger.displayName = 'SelectTrigger';

/** Props for the portal-rendered SelectContent popup. */
export interface SelectContentProps extends React.ComponentPropsWithoutRef<
  typeof BaseSelect.Popup
> {
  position?: 'popper' | 'item-aligned';
  sideOffset?: number;
  align?: 'start' | 'center' | 'end';
}

/** Portal-rendered dropdown listbox container for Select options. */
export const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  function SelectContent(
    { className, children, position = 'popper', sideOffset = 4, align = 'start', ...props },
    ref,
  ) {
    const { portalContainer } = useHope();
    return (
      <BaseSelect.Portal container={portalContainer}>
        <BaseSelect.Positioner
          sideOffset={sideOffset}
          align={align}
          alignItemWithTrigger={position === 'item-aligned'}
          className="z-(--token-z-popover)"
        >
          <BaseSelect.Popup
            ref={ref}
            className={cn(
              'max-h-72 min-w-(--anchor-width) overflow-y-auto rounded-md border border-line bg-panel p-1 text-fg shadow-overlay focus-visible:outline-none',
              className,
            )}
            {...props}
          >
            <BaseSelect.List>{children}</BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    );
  },
);
SelectContent.displayName = 'SelectContent';

/** Non-interactive section label inside a SelectGroup. */
export const SelectLabel = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof BaseSelect.GroupLabel>
>(function SelectLabel({ className, ...props }, ref) {
  return (
    <BaseSelect.GroupLabel
      ref={ref}
      className={cn('px-2 py-1.5 text-xs font-semibold text-fg-muted', className)}
      {...props}
    />
  );
});
SelectLabel.displayName = 'SelectLabel';

/** Selectable option row with active checkmark indicator inside SelectContent. */
export const SelectItem = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof BaseSelect.Item>
>(function SelectItem({ className, children, ...props }, ref) {
  return (
    <BaseSelect.Item
      ref={ref}
      className={cn(
        'relative flex w-full cursor-pointer items-center rounded-sm py-1.5 pr-3 pl-8 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[highlighted]:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex h-4 w-4 items-center justify-center">
        <BaseSelect.ItemIndicator>
          <Check className="h-4 w-4 text-primary-text" aria-hidden="true" />
        </BaseSelect.ItemIndicator>
      </span>
      <BaseSelect.ItemText>{children}</BaseSelect.ItemText>
    </BaseSelect.Item>
  );
});
SelectItem.displayName = 'SelectItem';
Object.defineProperty(SelectItem, SELECT_ITEM_TAG, { value: true });
