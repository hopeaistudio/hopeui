'use client';
// SPDX-License-Identifier: MIT

import { Button, cn, formatMessage, useHope } from '@hopeui/ui';
import * as React from 'react';

/** Props for the contextual {@link ProTableBatchBar} bulk-action region. */
export interface ProTableBatchBarProps {
  /** Number of currently selected rows. Renders `null` when `0` or less. */
  selectedCount: number;
  /** Callback invoked to clear all selected rows. */
  onClearSelection: () => void;
  /** Custom bulk actions rendered alongside the selection count and clear button. */
  actions?: React.ReactNode;
  /** Additional CSS classes merged onto the batch bar region. */
  className?: string;
}

/**
 * Accessible bulk-action bar displayed when one or more rows are selected in {@link ProTable},
 * announcing the selected count via a named `role="region"`.
 */
export function ProTableBatchBar({
  selectedCount,
  onClearSelection,
  actions,
  className,
}: ProTableBatchBarProps) {
  const { messages } = useHope();

  if (selectedCount <= 0) {
    return null;
  }

  const countLabel = formatMessage(messages.proTable.selectedCount, { count: selectedCount });

  return (
    <div
      role="region"
      aria-label={countLabel}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/40 bg-panel-2 px-3 py-2 text-sm text-fg',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="font-medium text-fg">{countLabel}</span>
        <Button type="button" variant="ghost" size="sm" onClick={onClearSelection}>
          {messages.proTable.clearSelection}
        </Button>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
ProTableBatchBar.displayName = 'ProTableBatchBar';
