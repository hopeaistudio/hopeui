// SPDX-License-Identifier: MIT
'use client';

import { Autocomplete as BaseAutocomplete } from '@base-ui/react/autocomplete';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { useControllableState, useHotkeys } from '@hopeui/hooks';
import { Search, X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Single executable command entry displayed inside a {@link CommandPaletteGroup}. */
export interface CommandPaletteItem {
  id: string;
  label: string;
  keywords?: readonly string[];
  shortcut?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  onSelect: () => void;
}

/** Named section grouping related commands inside a {@link CommandPalette}. */
export interface CommandPaletteGroup {
  heading: string;
  items: readonly CommandPaletteItem[];
}

/** Props for the keyboard-driven {@link CommandPalette} modal. */
export interface CommandPaletteProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  groups: readonly CommandPaletteGroup[];
  hotkey?: string | false;
  title?: string;
  placeholder?: string;
  emptyText?: string;
  className?: string;
}

function matchesCommandQuery(item: CommandPaletteItem, rawQuery: string): boolean {
  const normalized = rawQuery.trim().toLowerCase();
  if (normalized === '') {
    return true;
  }
  if (item.label.toLowerCase().includes(normalized)) {
    return true;
  }
  return item.keywords?.some((keyword) => keyword.toLowerCase().includes(normalized)) ?? false;
}

function getCommandItemLabel(item: CommandPaletteItem): string {
  return item.label;
}

/**
 * Keyboard-first command palette modal built on Base UI Dialog and inline Autocomplete.
 * Supports global hotkey toggling, live keyword filtering, arrow navigation, and Escape dismissal.
 */
export function CommandPalette({
  open,
  defaultOpen = false,
  onOpenChange,
  groups,
  hotkey = 'mod+k',
  title,
  placeholder,
  emptyText,
  className,
}: CommandPaletteProps) {
  const { messages, portalContainer } = useHope();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useControllableState<boolean>({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  const hotkeyCombo = hotkey === false ? '' : hotkey;
  const hasModifier = /\b(?:mod|ctrl|control|meta|cmd|command|alt|option)\b/i.test(hotkeyCombo);

  useHotkeys(
    hotkeyCombo,
    () => {
      setIsOpen((prev) => !prev);
    },
    {
      enabled: hotkeyCombo !== '',
      ignoreInputs: !hasModifier,
    },
  );

  const resolvedTitle = title ?? messages.commandPalette.title;
  const resolvedPlaceholder = placeholder ?? messages.commandPalette.placeholder;
  const resolvedEmptyText = emptyText ?? messages.commandPalette.empty;

  const handleSelectItem = React.useCallback(
    (item: CommandPaletteItem) => {
      if (item.disabled) {
        return;
      }
      setIsOpen(false);
      item.onSelect();
    },
    [setIsOpen],
  );

  return (
    <BaseDialog.Root open={isOpen} onOpenChange={(nextOpen) => setIsOpen(nextOpen)}>
      <BaseDialog.Portal container={portalContainer}>
        <BaseDialog.Backdrop className="fixed inset-0 z-(--token-z-overlay) bg-canvas/75 backdrop-blur-xs transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <BaseDialog.Popup
          initialFocus={inputRef}
          className={cn(
            'fixed top-1/2 left-1/2 z-(--token-z-modal) w-full max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg border border-line bg-panel text-fg shadow-modal focus-visible:outline-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
            className,
          )}
        >
          <BaseDialog.Title className="sr-only">{resolvedTitle}</BaseDialog.Title>
          <BaseDialog.Description className="sr-only">{resolvedPlaceholder}</BaseDialog.Description>

          <BaseAutocomplete.Root
            items={groups}
            inline
            open
            autoHighlight="always"
            filter={matchesCommandQuery}
            itemToStringValue={getCommandItemLabel}
          >
            <div className="flex items-center gap-2 border-b border-line px-3">
              <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
              <BaseAutocomplete.Input
                ref={inputRef}
                aria-label={resolvedTitle}
                placeholder={resolvedPlaceholder}
                className="h-11 w-full bg-transparent text-sm text-fg placeholder:text-fg-faint focus:outline-none"
              />
              <BaseDialog.Close
                type="button"
                aria-label={messages.common.close}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </BaseDialog.Close>
            </div>

            <BaseAutocomplete.List
              aria-label={resolvedTitle}
              className="max-h-80 overflow-y-auto p-1.5 empty:p-0"
            >
              {(group: CommandPaletteGroup, groupIndex: number) => (
                <BaseAutocomplete.Group
                  key={`${group.heading}-${groupIndex}`}
                  items={group.items}
                  className="py-1 first:pt-0 last:pb-0"
                >
                  {group.heading ? (
                    <BaseAutocomplete.GroupLabel className="px-2.5 py-1.5 text-xs font-semibold text-fg-muted">
                      {group.heading}
                    </BaseAutocomplete.GroupLabel>
                  ) : null}
                  <BaseAutocomplete.Collection>
                    {(item: CommandPaletteItem) => (
                      <BaseAutocomplete.Item
                        key={item.id}
                        value={item}
                        disabled={item.disabled}
                        onClick={() => handleSelectItem(item)}
                        className="flex cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm text-fg outline-none select-none data-[highlighted]:bg-panel-2 data-[highlighted]:text-fg data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                      >
                        {item.icon ? (
                          <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center text-fg-muted"
                            aria-hidden="true"
                          >
                            {item.icon}
                          </span>
                        ) : null}
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.shortcut ? (
                          <kbd className="ml-auto rounded-sm border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-xs text-fg-muted">
                            {item.shortcut}
                          </kbd>
                        ) : null}
                      </BaseAutocomplete.Item>
                    )}
                  </BaseAutocomplete.Collection>
                </BaseAutocomplete.Group>
              )}
            </BaseAutocomplete.List>

            <BaseAutocomplete.Empty className="px-4 py-8 text-center text-sm text-fg-muted empty:p-0">
              {resolvedEmptyText}
            </BaseAutocomplete.Empty>
          </BaseAutocomplete.Root>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
