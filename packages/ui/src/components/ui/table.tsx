// SPDX-License-Identifier: MIT

'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import type { ColumnState } from './table-columns.js';

const TableColumnContext = React.createContext<ColumnState | null>(null);

/**
 * Read the enclosing Table's ColumnState when available.
 */
export function useTableColumnState(): ColumnState | null {
  return React.useContext(TableColumnContext);
}

/** Props for the horizontally scrollable TableScroll frame. */
export interface TableScrollProps extends React.HTMLAttributes<HTMLDivElement> {
  toolbar?: React.ReactNode;
}

/** Bordered scroll wrapper with an optional top toolbar slot for tables. */
export const TableScroll = React.forwardRef<HTMLDivElement, TableScrollProps>(function TableScroll(
  { toolbar, className, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn('rounded-md border border-line bg-panel text-fg', className)}
      {...props}
    >
      {toolbar ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          {toolbar}
        </div>
      ) : null}
      <div className="w-full overflow-x-auto">{children}</div>
    </div>
  );
});
TableScroll.displayName = 'TableScroll';

/** Props for the semantic Table primitive with optional ColumnState integration. */
export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  columns?: ColumnState;
}

/** Styled HTML table providing optional column visibility context to TH and TD cells. */
export const Table = React.forwardRef<HTMLTableElement, TableProps>(function Table(
  { columns, className, children, ...props },
  ref,
) {
  return (
    <TableColumnContext.Provider value={columns ?? null}>
      <table
        ref={ref}
        className={cn('w-full border-collapse text-left text-sm', className)}
        {...props}
      >
        {children}
      </table>
    </TableColumnContext.Provider>
  );
});
Table.displayName = 'Table';

/** Styled table header section (`<thead>`). */
export const THead = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(function THead({ className, ...props }, ref) {
  return (
    <thead
      ref={ref}
      className={cn(
        'border-b border-line bg-panel-2 text-xs font-semibold text-fg-muted',
        className,
      )}
      {...props}
    />
  );
});
THead.displayName = 'THead';

/** Styled table body section (`<tbody>`). */
export const TBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(function TBody({ className, ...props }, ref) {
  return <tbody ref={ref} className={cn('divide-y divide-line', className)} {...props} />;
});
TBody.displayName = 'TBody';

/** Styled table row (`<tr>`) with subtle hover highlight. */
export const TR = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  function TR({ className, ...props }, ref) {
    return (
      <tr ref={ref} className={cn('transition-colors hover:bg-panel-2/60', className)} {...props} />
    );
  },
);
TR.displayName = 'TR';

/** Props for a table header cell supporting optional column-state visibility filtering. */
export interface THProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  col?: string;
}

/** Styled table header cell (`<th>`) that hides automatically when its column key is hidden. */
export const TH = React.forwardRef<HTMLTableCellElement, THProps>(function TH(
  { col, className, ...props },
  ref,
) {
  const columnState = useTableColumnState();
  if (col && columnState && !columnState.isVisible(col)) {
    return null;
  }
  return (
    <th
      ref={ref}
      className={cn('px-4 py-2.5 text-left font-semibold text-fg-muted', className)}
      {...props}
    />
  );
});
TH.displayName = 'TH';

/** Props for a table data cell supporting column-state filtering and full-width spanning. */
export interface TDProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  col?: string;
  spanAll?: boolean;
}

/** Styled table data cell (`<td>`) supporting visibility filtering and automatic spanAll colSpan. */
export const TD = React.forwardRef<HTMLTableCellElement, TDProps>(function TD(
  { col, spanAll = false, colSpan, className, ...props },
  ref,
) {
  const columnState = useTableColumnState();
  if (col && columnState && !columnState.isVisible(col)) {
    return null;
  }
  const computedColSpan = spanAll ? (colSpan ?? columnState?.visibleCount ?? 1) : colSpan;
  return (
    <td
      ref={ref}
      colSpan={computedColSpan}
      className={cn('px-4 py-2.5 align-middle text-fg', className)}
      {...props}
    />
  );
});
TD.displayName = 'TD';
