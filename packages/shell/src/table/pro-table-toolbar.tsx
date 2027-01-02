'use client';
// SPDX-License-Identifier: MIT

import {
  Button,
  ColumnChooser,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  useHope,
  type ColumnState,
} from '@hopeui/ui';
import { RefreshCw, Search, X } from 'lucide-react';
import * as React from 'react';

/** Row height density setting supported by {@link ProTable} and {@link ProTableToolbar}. */
export type ProTableDensity = 'compact' | 'default' | 'comfortable';

/** Props for the {@link ProTableToolbar} search, density, column visibility, and action bar. */
export interface ProTableToolbarProps {
  /** Controlled search filter query string. */
  searchValue?: string;
  /** Callback invoked whenever the search filter input changes. */
  onSearchChange?: (value: string) => void;
  /** Placeholder and accessible label for the search input; defaults to `messages.proTable.searchPlaceholder`. */
  searchPlaceholder?: string;
  /** Active table row density. */
  density?: ProTableDensity;
  /** Callback invoked when the user switches row density. */
  onDensityChange?: (density: ProTableDensity) => void;
  /** Optional column visibility state driving an inline {@link ColumnChooser}. */
  columnState?: ColumnState;
  /** Optional refresh handler that renders a refresh button. */
  onRefresh?: () => void;
  /** Disables the refresh button and spins its icon while data reloads. */
  refreshing?: boolean;
  /** Optional custom filter controls placed beside the search field. */
  filters?: React.ReactNode;
  /** Optional trailing toolbar action buttons. */
  actions?: React.ReactNode;
  /** Additional CSS classes merged onto the toolbar container. */
  className?: string;
}

/**
 * Toolbar for {@link ProTable} providing localized record search, custom filter slots,
 * row density switching, column chooser integration, and refresh/action controls.
 */
export function ProTableToolbar({
  searchValue = '',
  onSearchChange,
  searchPlaceholder,
  density = 'default',
  onDensityChange,
  columnState,
  onRefresh,
  refreshing = false,
  filters,
  actions,
  className,
}: ProTableToolbarProps) {
  const { messages } = useHope();
  const resolvedPlaceholder = searchPlaceholder ?? messages.proTable.searchPlaceholder;

  const densityItems = React.useMemo(
    () => [
      { value: 'compact', label: messages.themeSwitcher.compact },
      { value: 'default', label: messages.themeSwitcher.default },
      { value: 'comfortable', label: messages.themeSwitcher.comfortable },
    ],
    [
      messages.themeSwitcher.compact,
      messages.themeSwitcher.default,
      messages.themeSwitcher.comfortable,
    ],
  );

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-panel px-3 py-2.5',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {onSearchChange ? (
          <div className="relative flex min-w-48 flex-1 items-center sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 h-4 w-4 text-fg-faint"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={resolvedPlaceholder}
              aria-label={resolvedPlaceholder}
              className="pl-8 pr-8"
            />
            {searchValue.length > 0 ? (
              <button
                type="button"
                aria-label={messages.common.clear}
                onClick={() => onSearchChange('')}
                className="absolute right-2 inline-flex h-5 w-5 items-center justify-center rounded-sm text-fg-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
        {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {onDensityChange ? (
          <Select
            value={density}
            onValueChange={(next) => onDensityChange(next as ProTableDensity)}
            items={densityItems}
          >
            <SelectTrigger aria-label={messages.proTable.density} className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {densityItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {columnState ? <ColumnChooser state={columnState} /> : null}

        {onRefresh ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={onRefresh}
            aria-label={messages.proTable.refresh}
            className="gap-1.5"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{messages.proTable.refresh}</span>
          </Button>
        ) : null}

        {actions}
      </div>
    </div>
  );
}
ProTableToolbar.displayName = 'ProTableToolbar';
