'use client';
// SPDX-License-Identifier: MIT

import {
  Avatar,
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Separator,
  cn,
  useHope,
} from '@hopeui/ui';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import * as React from 'react';

/** Descriptor for a selectable tenant or team workspace in {@link WorkspaceSwitcher}. */
export interface WorkspaceItem {
  /** Stable identifier of the workspace. */
  id: string;
  /** Display name of the workspace. */
  name: string;
  /** Optional short slug or subtitle shown below the workspace name. */
  slug?: string;
  /** Optional avatar image URL for the workspace. */
  avatarSrc?: string;
  /** Optional trailing badge such as plan tier or environment. */
  badge?: React.ReactNode;
  /** Disables selecting this workspace when true. */
  disabled?: boolean;
}

/** Props for the searchable {@link WorkspaceSwitcher} popover control. */
export interface WorkspaceSwitcherProps {
  /** Available workspaces to choose from. */
  workspaces: readonly WorkspaceItem[];
  /** Currently active workspace identifier. */
  value: string;
  /** Callback invoked when the user selects a workspace. */
  onValueChange: (workspaceId: string) => void;
  /** Displays a filter input inside the popover when true. Defaults to `true`. */
  searchable?: boolean;
  /** Optional action callback that renders a workspace creation button in the footer. */
  onCreateWorkspace?: () => void;
  /** Accessible label prefix for the trigger button; defaults to `messages.shell.switchWorkspace`. */
  label?: string;
  /** Placeholder and accessible label for the search input; defaults to `messages.shell.searchWorkspaces`. */
  searchPlaceholder?: string;
  /** Label for the create workspace footer button; defaults to `messages.shell.createWorkspace`. */
  createLabel?: string;
  /** Message displayed when no workspace matches the filter; defaults to `messages.shell.noWorkspaces`. */
  emptyLabel?: string;
  /** Disables opening the switcher popover when true. */
  disabled?: boolean;
  /** Additional CSS classes merged onto the trigger button. */
  className?: string;
}

/**
 * Accessible workspace switcher combining a Popover trigger, optional search filtering,
 * arrow-key roving focus, active `aria-current="true"` state, and optional workspace creation action.
 */
export function WorkspaceSwitcher({
  workspaces,
  value,
  onValueChange,
  searchable = true,
  onCreateWorkspace,
  label,
  searchPlaceholder,
  createLabel,
  emptyLabel,
  disabled = false,
  className,
}: WorkspaceSwitcherProps) {
  const { messages } = useHope();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const listRef = React.useRef<HTMLUListElement | null>(null);

  const resolvedLabel = label ?? messages.shell.switchWorkspace;
  const resolvedSearchPlaceholder = searchPlaceholder ?? messages.shell.searchWorkspaces;
  const resolvedCreateLabel = createLabel ?? messages.shell.createWorkspace;
  const resolvedEmptyLabel = emptyLabel ?? messages.shell.noWorkspaces;

  const activeWorkspace = workspaces.find((item) => item.id === value) ?? workspaces[0];

  const filtered = React.useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return workspaces;
    }
    return workspaces.filter(
      (item) =>
        item.name.toLowerCase().includes(normalized) ||
        (item.slug ? item.slug.toLowerCase().includes(normalized) : false),
    );
  }, [query, workspaces]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery('');
    }
  };

  const handleSelect = (workspaceId: string) => {
    onValueChange(workspaceId);
    setOpen(false);
    setQuery('');
  };

  const getEnabledButtons = (): HTMLButtonElement[] => {
    if (!listRef.current) {
      return [];
    }
    return Array.from(
      listRef.current.querySelectorAll<HTMLButtonElement>(
        'button[data-workspace-item]:not(:disabled)',
      ),
    );
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      const buttons = getEnabledButtons();
      if (buttons.length > 0) {
        event.preventDefault();
        buttons[0]?.focus();
      }
    } else if (event.key === 'Enter') {
      const firstEnabled = filtered.find((item) => !item.disabled);
      if (firstEnabled) {
        event.preventDefault();
        handleSelect(firstEnabled.id);
      }
    }
  };

  const handleItemKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const buttons = getEnabledButtons();
    if (buttons.length === 0) {
      return;
    }
    const activeIndex = buttons.findIndex((btn) => btn === event.currentTarget);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = activeIndex < 0 ? 0 : (activeIndex + 1) % buttons.length;
      buttons[next]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = activeIndex <= 0 ? buttons.length - 1 : activeIndex - 1;
      buttons[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      buttons[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      buttons[buttons.length - 1]?.focus();
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        disabled={disabled}
        className={cn(
          'inline-flex min-h-9 w-full items-center justify-between gap-2 rounded-sm border border-line bg-panel px-2.5 py-1.5 text-sm font-medium text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="sr-only">{resolvedLabel}: </span>
          {activeWorkspace ? (
            <>
              <Avatar
                size="sm"
                src={activeWorkspace.avatarSrc}
                alt={activeWorkspace.name}
                fallback={activeWorkspace.name.slice(0, 2).toUpperCase()}
              />
              <span className="truncate">{activeWorkspace.name}</span>
              {activeWorkspace.badge ? (
                <span className="shrink-0">{activeWorkspace.badge}</span>
              ) : null}
            </>
          ) : (
            <span className="truncate text-fg-muted">{resolvedLabel}</span>
          )}
        </span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
      </PopoverTrigger>

      <PopoverContent align="start" className="w-72 p-0">
        {searchable ? (
          <div className="border-b border-line p-2">
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={resolvedSearchPlaceholder}
              aria-label={resolvedSearchPlaceholder}
            />
          </div>
        ) : null}

        <ScrollArea className="max-h-64">
          {filtered.length === 0 ? (
            <div role="status" className="px-3 py-6 text-center text-sm text-fg-muted">
              {resolvedEmptyLabel}
            </div>
          ) : (
            <ul ref={listRef} className="flex flex-col gap-0.5 p-1.5">
              {filtered.map((workspace) => {
                const isSelected = workspace.id === value;
                return (
                  <li key={workspace.id}>
                    <button
                      type="button"
                      data-workspace-item={workspace.id}
                      disabled={workspace.disabled}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => handleSelect(workspace.id)}
                      onKeyDown={handleItemKeyDown}
                      className={cn(
                        'flex min-h-9 w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50',
                        isSelected
                          ? 'bg-panel-2 font-medium text-fg'
                          : 'text-fg hover:bg-panel-2/70',
                      )}
                    >
                      <Avatar
                        size="sm"
                        src={workspace.avatarSrc}
                        alt={workspace.name}
                        fallback={workspace.name.slice(0, 2).toUpperCase()}
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{workspace.name}</span>
                        {workspace.slug ? (
                          <span className="truncate text-xs text-fg-muted">{workspace.slug}</span>
                        ) : null}
                      </span>
                      {workspace.badge ? <span className="shrink-0">{workspace.badge}</span> : null}
                      {isSelected ? (
                        <Check className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>

        {onCreateWorkspace ? (
          <>
            <Separator />
            <div className="p-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2"
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                  onCreateWorkspace();
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{resolvedCreateLabel}</span>
              </Button>
            </div>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
WorkspaceSwitcher.displayName = 'WorkspaceSwitcher';
