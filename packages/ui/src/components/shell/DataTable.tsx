// SPDX-License-Identifier: MIT

import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import * as React from 'react';
import { Table, TableScroll, TBody, TD, TH, THead, TR } from '../ui/table.js';
import type { ColumnState } from '../ui/table-columns.js';

export type { ColumnDef };

/** Props for the sortable DataTable shell component. */
export interface DataTableProps<TData, TValue = unknown> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  empty?: React.ReactNode;
  minWidth?: number | string;
  className?: string;
  columnState?: ColumnState;
  toolbar?: React.ReactNode;
}

/** Accessible client-side sortable data table powered by @tanstack/react-table v8. */
export function DataTable<TData, TValue = unknown>({
  columns,
  data,
  empty = 'No data',
  minWidth,
  className,
  columnState,
  toolbar,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const columnVisibility = React.useMemo<Record<string, boolean>>(() => {
    if (!columnState) {
      return {};
    }
    const visibility: Record<string, boolean> = {};
    for (const spec of columnState.specs) {
      visibility[spec.key] = columnState.isVisible(spec.key);
    }
    return visibility;
  }, [columnState]);

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const visibleColumnsCount = Math.max(1, table.getVisibleLeafColumns().length);
  const tableStyle =
    minWidth !== undefined
      ? { minWidth: typeof minWidth === 'number' ? `${minWidth}px` : minWidth }
      : undefined;

  return (
    <TableScroll toolbar={toolbar} className={className}>
      <Table columns={columnState} style={tableStyle}>
        <THead>
          {table.getHeaderGroups().map((headerGroup) => (
            <TR key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                const ariaSort: React.AriaAttributes['aria-sort'] = canSort
                  ? sorted === 'asc'
                    ? 'ascending'
                    : sorted === 'desc'
                      ? 'descending'
                      : 'none'
                  : undefined;

                return (
                  <TH key={header.id} aria-sort={ariaSort}>
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 rounded-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TH>
                );
              })}
            </TR>
          ))}
        </THead>
        <TBody>
          {table.getRowModel().rows.length === 0 ? (
            <TR>
              <TD colSpan={visibleColumnsCount} className="py-8 text-center text-fg-muted">
                {empty}
              </TD>
            </TR>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TR key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TD key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TD>
                ))}
              </TR>
            ))
          )}
        </TBody>
      </Table>
    </TableScroll>
  );
}
