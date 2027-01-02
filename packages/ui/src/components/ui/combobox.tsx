// SPDX-License-Identifier: MIT
'use client';

import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { Check, ChevronDown, X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Option descriptor accepted by the Combobox items list. */
export interface ComboboxOption {
  /** Stable string value emitted when the option is selected. */
  value: string;
  /** Human-readable display label used for rendering and filtering. */
  label: string;
  /** Prevents selecting this option when true. */
  disabled?: boolean;
}

/** Props for the searchable Combobox control built on Base UI Combobox. */
export interface ComboboxProps {
  /** Available options rendered and filtered in the popup list. */
  items: readonly ComboboxOption[];
  /** Controlled selected value (string in single mode, string array in multiple mode). */
  value?: string | string[] | null;
  /** Initial selected value when uncontrolled. */
  defaultValue?: string | string[] | null;
  /** Callback invoked when the selection changes. */
  onValueChange?: (value: string | string[] | null) => void;
  /** Enables selecting multiple options simultaneously when true. */
  multiple?: boolean;
  /** Placeholder text displayed when the input is empty. */
  placeholder?: string;
  /** Message displayed when no options match the current query. */
  emptyText?: string;
  /** Renders a clear button inside the input group when true. */
  clearable?: boolean;
  /** Accessible label applied to the clear button. Defaults to `messages.common.clear`. */
  clearLabel?: string;
  /** Disables the combobox input and trigger when true. */
  disabled?: boolean;
  /** Accessible name applied to the combobox input and trigger button. */
  ariaLabel?: string;
  /** Element identifier applied to the combobox input for label association. */
  id?: string;
  /** Additional CSS classes merged onto the combobox input group container. */
  className?: string;
}

function toSingleValue(input: string | string[] | null | undefined): string | null | undefined {
  if (input === undefined || input === null) {
    return input;
  }
  return Array.isArray(input) ? (input[0] ?? null) : input;
}

function toMultipleValue(
  input: string | string[] | null | undefined,
): readonly string[] | null | undefined {
  if (input === undefined || input === null) {
    return input;
  }
  return Array.isArray(input) ? input : [input];
}

/** Accessible searchable combobox supporting single and multiple selection modes. */
export const Combobox = React.forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  {
    items,
    value,
    defaultValue,
    onValueChange,
    multiple = false,
    placeholder,
    emptyText,
    clearable = false,
    clearLabel,
    disabled,
    ariaLabel,
    id,
    className,
  },
  ref,
) {
  const { messages, portalContainer } = useHope();
  const resolvedPlaceholder = placeholder ?? messages.select.placeholder;
  const resolvedEmptyText = emptyText ?? messages.combobox.empty;
  const resolvedClearLabel = clearLabel ?? messages.common.clear;
  const triggerAriaLabel = ariaLabel ?? resolvedPlaceholder;
  const inputAriaLabel = ariaLabel ?? (id ? undefined : resolvedPlaceholder);

  const collection = React.useMemo(
    () =>
      BaseCombobox.createItems(items, {
        getValue: (item) => item.value,
        getLabel: (item) => item.label,
      }),
    [items],
  );

  const content = (
    <>
      <BaseCombobox.InputGroup className={cn('relative flex w-full items-center', className)}>
        <BaseCombobox.Input
          ref={ref}
          placeholder={resolvedPlaceholder}
          disabled={disabled}
          {...(inputAriaLabel !== undefined ? { 'aria-label': inputAriaLabel } : {})}
          className={cn(
            'h-9 w-full rounded-sm border border-line bg-field py-2 pl-3 text-sm text-fg placeholder:text-fg-faint transition-colors focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50',
            clearable ? 'pr-16' : 'pr-9',
          )}
        />
        {clearable ? (
          <BaseCombobox.Clear
            type="button"
            disabled={disabled}
            keepMounted={multiple}
            aria-label={resolvedClearLabel}
            className="absolute right-8 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </BaseCombobox.Clear>
        ) : null}
        <BaseCombobox.Trigger
          type="button"
          disabled={disabled}
          aria-label={triggerAriaLabel}
          className="absolute right-1 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </BaseCombobox.Trigger>
      </BaseCombobox.InputGroup>
      <BaseCombobox.Portal container={portalContainer}>
        <BaseCombobox.Positioner sideOffset={4} className="z-(--token-z-popover)">
          <BaseCombobox.Popup className="max-h-72 min-w-(--anchor-width) overflow-y-auto rounded-md border border-line bg-panel p-1 text-fg shadow-overlay focus-visible:outline-none">
            <BaseCombobox.Empty className="px-3 py-2 text-center text-sm text-fg-muted empty:p-0">
              {resolvedEmptyText}
            </BaseCombobox.Empty>
            <BaseCombobox.List>
              {(item: ComboboxOption) => (
                <BaseCombobox.Item
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled}
                  className="relative flex w-full cursor-pointer items-center rounded-sm py-1.5 pr-3 pl-8 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[highlighted]:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                >
                  <span className="absolute left-2 flex h-4 w-4 items-center justify-center">
                    <BaseCombobox.ItemIndicator>
                      <Check className="h-4 w-4 text-primary-text" aria-hidden="true" />
                    </BaseCombobox.ItemIndicator>
                  </span>
                  <span>{item.label}</span>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </>
  );

  if (multiple) {
    return (
      <BaseCombobox.Root<string, true, ComboboxOption>
        multiple
        id={id}
        items={collection}
        value={toMultipleValue(value)}
        defaultValue={toMultipleValue(defaultValue)}
        onValueChange={onValueChange ? (nextValue) => onValueChange(nextValue) : undefined}
        disabled={disabled}
      >
        {content}
      </BaseCombobox.Root>
    );
  }

  return (
    <BaseCombobox.Root<string, false, ComboboxOption>
      multiple={false}
      id={id}
      items={collection}
      value={toSingleValue(value)}
      defaultValue={toSingleValue(defaultValue)}
      onValueChange={onValueChange ? (nextValue) => onValueChange(nextValue) : undefined}
      disabled={disabled}
    >
      {content}
    </BaseCombobox.Root>
  );
});
Combobox.displayName = 'Combobox';
