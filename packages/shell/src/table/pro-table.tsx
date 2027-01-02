'use client';
// SPDX-License-Identifier: MIT

import { useControllableState, useIsMobile } from '@hopeui/hooks';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Checkbox,
  CursorPagination,
  EmptyState,
  Pagination,
  Spinner,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  cn,
  defaultMobileHidden,
  useHope,
  useTableColumns,
  type ColumnSpec,
  type ColumnState,
} from '@hopeui/ui';
import {
  FlexRender,
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type CellData,
  type ColumnDef as TanStackColumnDef,
  type ColumnFiltersState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import * as React from 'react';
import { ProTableBatchBar } from './pro-table-batch-bar.js';
import { ProTableToolbar, type ProTableDensity } from './pro-table-toolbar.js';
import { useVirtualRows } from './use-virtual-rows.js';

const proTableFeatures = tableFeatures({
  rowSortingFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns,
  filterFns,
});

/** Column definition scoped to {@link ProTable} TanStack Table v9 features. */
export type ProTableColumnDef<
  TData extends RowData,
  TValue extends CellData = CellData,
> = TanStackColumnDef<typeof proTableFeatures, TData, TValue>;

/** Pagination footer mode supported by {@link ProTable}. */
export type ProTablePaginationMode = 'offset' | 'cursor' | 'none';

/** Configuration for numbered offset pagination rendered beneath {@link ProTable}. */
export interface ProTableOffsetPagination {
  /** Current 1-indexed page number. */
  page: number;
  /** Total page count. */
  pageCount: number;
  /** Active page size. */
  pageSize?: number;
  /** Selectable page size options. */
  pageSizeOptions?: readonly number[];
  /** Callback invoked when the user navigates to another page. */
  onPageChange: (page: number) => void;
  /** Callback invoked when the user selects another page size. */
  onPageSizeChange?: (size: number) => void;
  /** Displays visible page-of-total text when true. */
  showPageSummary?: boolean;
}

/** Configuration for cursor-based pagination rendered beneath {@link ProTable}. */
export interface ProTableCursorPagination {
  /** Enables the previous-page button when true. */
  hasPrevious?: boolean;
  /** Enables the next-page or load-more button when true. */
  hasNext: boolean;
  /** Callback invoked when navigating to the previous cursor page. */
  onPrevious?: () => void;
  /** Callback invoked when navigating to the next cursor page. */
  onNext: () => void;
  /** Display mode for cursor controls (`'buttons'` or `'load-more'`). */
  mode?: 'buttons' | 'load-more';
  /** Disables cursor controls while fetching the next page. */
  loading?: boolean;
}

/** Props for the enterprise virtualized {@link ProTable} data grid. */
export interface ProTableProps<TData extends RowData, TValue extends CellData = CellData> {
  /** Column definitions describing headers, accessors, and cell renderers. */
  columns: readonly ProTableColumnDef<TData, TValue>[];
  /** Row records rendered by the table. */
  data: readonly TData[];
  /** Optional identifier enabling persisted column visibility via `hopeui-columns:<tableId>`. */
  tableId?: string;
  /** Optional column specifications used for column visibility persistence and chooser UI. */
  columnSpecs?: readonly ColumnSpec[];
  /** External column visibility state overriding internal `useTableColumns`. */
  columnState?: ColumnState;
  /** Custom stable row identifier extractor. */
  getRowId?: (originalRow: TData, index: number) => string;
  /** Controlled sorting state. */
  sorting?: SortingState;
  /** Initial sorting state when uncontrolled. */
  defaultSorting?: SortingState;
  /** Callback invoked when sorting state changes. */
  onSortingChange?: (sorting: SortingState) => void;
  /** Skips client-side sorting so server-side sorting controls row order when true. */
  manualSorting?: boolean;
  /** Controlled column filter state. */
  columnFilters?: ColumnFiltersState;
  /** Callback invoked when column filters change. */
  onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
  /** Controlled global search filter query. */
  globalFilter?: string;
  /** Initial global search filter query when uncontrolled. */
  defaultGlobalFilter?: string;
  /** Callback invoked when the global search query changes. */
  onGlobalFilterChange?: (query: string) => void;
  /** Skips client-side filtering so server-side filtering controls rows when true. */
  manualFiltering?: boolean;
  /** Enables checkbox row selection and the contextual {@link ProTableBatchBar}. */
  enableRowSelection?: boolean;
  /** Controlled row selection map (`Record<string, true>`). */
  rowSelection?: RowSelectionState;
  /** Initial row selection map when uncontrolled. */
  defaultRowSelection?: RowSelectionState;
  /** Callback invoked when selected rows change. */
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  /** Render callback providing bulk action buttons inside {@link ProTableBatchBar}. */
  batchActions?: (selectedRows: readonly TData[], clearSelection: () => void) => React.ReactNode;
  /** Forces virtualized rendering on or off; defaults to automatic activation above `virtualThreshold`. */
  virtualized?: boolean;
  /** Row count threshold activating automatic virtualization when `virtualized` is undefined. Defaults to `100`. */
  virtualThreshold?: number;
  /** Estimated row height in pixels for virtualization math. Defaults to `44`. */
  estimateRowHeight?: number;
  /** Extra overscan rows rendered above and below the scroll viewport. Defaults to `8`. */
  overscan?: number;
  /** Maximum height of the scrollable table viewport when virtualized. Defaults to `480`. */
  maxHeight?: number | string;
  /** Controlled row density. */
  density?: ProTableDensity;
  /** Initial row density when uncontrolled. Defaults to `'default'`. */
  defaultDensity?: ProTableDensity;
  /** Callback invoked when the user switches row density. */
  onDensityChange?: (density: ProTableDensity) => void;
  /** Displays the search input inside {@link ProTableToolbar} when true. */
  searchable?: boolean;
  /** Displays the density switcher inside {@link ProTableToolbar} when true. */
  showDensityControl?: boolean;
  /** Displays a refresh button inside {@link ProTableToolbar} when provided. */
  onRefresh?: () => void;
  /** Optional custom filter controls placed in {@link ProTableToolbar}. */
  toolbarFilters?: React.ReactNode;
  /** Optional custom trailing controls placed in {@link ProTableToolbar}. */
  toolbarActions?: React.ReactNode;
  /** Pagination footer mode (`'offset' | 'cursor' | 'none'`). Defaults to `'none'`. */
  paginationMode?: ProTablePaginationMode;
  /** Offset pagination configuration when `paginationMode === 'offset'`. */
  offsetPagination?: ProTableOffsetPagination;
  /** Cursor pagination configuration when `paginationMode === 'cursor'`. */
  cursorPagination?: ProTableCursorPagination;
  /** Optional total row count reported via `aria-rowcount` (useful for server-paginated tables). */
  totalRowCount?: number;
  /** Displays a localized loading row when true and no rows are present. */
  loading?: boolean;
  /** Optional error message rendered inside an accessible alert state. */
  error?: React.ReactNode;
  /** Optional retry handler displayed alongside the error state. */
  onRetry?: () => void;
  /** Custom empty-state node when `data` yields zero rows. */
  empty?: React.ReactNode;
  /** Visually hidden accessible table `<caption>`. */
  caption?: string;
  /** Optional minimum table width (pixels or CSS length) to prevent column collapse. */
  minWidth?: number | string;
  /** Additional CSS classes merged onto the outer wrapper. */
  className?: string;
}

const DEFAULT_ROW_HEIGHT_BY_DENSITY: Record<ProTableDensity, number> = {
  compact: 36,
  default: 44,
  comfortable: 56,
};

const DENSITY_CELL_PADDING: Record<ProTableDensity, string> = {
  compact: 'py-1.5',
  default: 'py-2.5',
  comfortable: 'py-3.5',
};

function resolveUpdater<T>(updater: Updater<T>, previous: T): T {
  return typeof updater === 'function' ? (updater as (old: T) => T)(previous) : updater;
}

function deriveColumnSpecs<TData extends RowData, TValue extends CellData>(
  columns: readonly ProTableColumnDef<TData, TValue>[],
): ColumnSpec[] {
  const specs: ColumnSpec[] = [];
  for (let index = 0; index < columns.length; index += 1) {
    const col = columns[index] as {
      id?: string;
      accessorKey?: string | number;
      header?: unknown;
    };
    const key =
      typeof col.id === 'string'
        ? col.id
        : col.accessorKey !== undefined
          ? String(col.accessorKey)
          : `col-${index}`;
    const label = typeof col.header === 'string' ? col.header : key;
    specs.push({ key, label });
  }
  return specs;
}

interface ProTableCoreProps<TData extends RowData, TValue extends CellData> extends Omit<
  ProTableProps<TData, TValue>,
  'tableId' | 'columnSpecs'
> {
  resolvedColumnState?: ColumnState;
}

function ProTableCore<TData extends RowData, TValue extends CellData = CellData>({
  columns,
  data,
  resolvedColumnState,
  getRowId,
  sorting: controlledSorting,
  defaultSorting = [],
  onSortingChange,
  manualSorting = false,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange,
  globalFilter: controlledGlobalFilter,
  defaultGlobalFilter = '',
  onGlobalFilterChange,
  manualFiltering = false,
  enableRowSelection = false,
  rowSelection: controlledRowSelection,
  defaultRowSelection = {},
  onRowSelectionChange,
  batchActions,
  virtualized,
  virtualThreshold = 100,
  estimateRowHeight,
  overscan = 8,
  maxHeight = 480,
  density: controlledDensity,
  defaultDensity = 'default',
  onDensityChange,
  searchable = false,
  showDensityControl = false,
  onRefresh,
  toolbarFilters,
  toolbarActions,
  paginationMode = 'none',
  offsetPagination,
  cursorPagination,
  totalRowCount,
  loading = false,
  error,
  onRetry,
  empty,
  caption,
  minWidth,
  className,
}: ProTableCoreProps<TData, TValue>) {
  const { messages } = useHope();
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const [sortAnnouncement, setSortAnnouncement] = React.useState('');

  const [sorting, setSorting] = useControllableState<SortingState>({
    value: controlledSorting,
    defaultValue: defaultSorting,
    onChange: onSortingChange,
  });

  const [columnFilters, setColumnFilters] = useControllableState<ColumnFiltersState>({
    value: controlledColumnFilters,
    defaultValue: [],
    onChange: onColumnFiltersChange,
  });

  const [globalFilter, setGlobalFilter] = useControllableState<string>({
    value: controlledGlobalFilter,
    defaultValue: defaultGlobalFilter,
    onChange: onGlobalFilterChange,
  });

  const [rowSelection, setRowSelection] = useControllableState<RowSelectionState>({
    value: controlledRowSelection,
    defaultValue: defaultRowSelection,
    onChange: onRowSelectionChange,
  });

  const [density, setDensity] = useControllableState<ProTableDensity>({
    value: controlledDensity,
    defaultValue: defaultDensity,
    onChange: onDensityChange,
  });

  const columnVisibility = React.useMemo<Record<string, boolean>>(() => {
    if (!resolvedColumnState) {
      return {};
    }
    const map: Record<string, boolean> = {};
    for (const spec of resolvedColumnState.specs) {
      map[spec.key] = resolvedColumnState.isVisible(spec.key);
    }
    return map;
  }, [resolvedColumnState]);

  const tableColumns = React.useMemo<
    ReadonlyArray<TanStackColumnDef<typeof proTableFeatures, TData, unknown>>
  >(() => {
    const baseCols = columns as ReadonlyArray<
      TanStackColumnDef<typeof proTableFeatures, TData, unknown>
    >;
    if (!enableRowSelection) {
      return baseCols;
    }

    const selectionColumn: TanStackColumnDef<typeof proTableFeatures, TData, unknown> = {
      id: '__select__',
      enableSorting: false,
      enableGlobalFilter: false,
      header: ({ table: headerTable }) => (
        <Checkbox
          aria-label={messages.proTable.selectAll}
          checked={headerTable.getIsAllRowsSelected()}
          indeterminate={!headerTable.getIsAllRowsSelected() && headerTable.getIsSomeRowsSelected()}
          onCheckedChange={(checked) => headerTable.toggleAllRowsSelected(Boolean(checked))}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={messages.proTable.selectRow}
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
        />
      ),
    };

    return [selectionColumn, ...baseCols];
  }, [columns, enableRowSelection, messages.proTable.selectAll, messages.proTable.selectRow]);

  const columnLabelMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const col of columns) {
      const id =
        col.id ??
        ('accessorKey' in col && typeof col.accessorKey === 'string' ? col.accessorKey : '');
      if (id) {
        map.set(id, typeof col.header === 'string' ? col.header : id);
      }
    }
    return map;
  }, [columns]);

  const handleSortingUpdater = React.useCallback(
    (updater: Updater<SortingState>) => {
      setSorting((prev) => {
        const next = resolveUpdater(updater, prev);
        if (next.length === 0) {
          setSortAnnouncement(messages.proTable.clearSort);
        } else {
          const active = next[0];
          const direction = active?.desc
            ? messages.proTable.sortDescending
            : messages.proTable.sortAscending;
          const label = active?.id ? (columnLabelMap.get(active.id) ?? active.id) : '';
          setSortAnnouncement(label ? `${label}: ${direction}` : direction);
        }
        return next;
      });
    },
    [
      setSorting,
      columnLabelMap,
      messages.proTable.clearSort,
      messages.proTable.sortAscending,
      messages.proTable.sortDescending,
    ],
  );

  const handleColumnFiltersUpdater = React.useCallback(
    (updater: Updater<ColumnFiltersState>) => {
      setColumnFilters((prev) => resolveUpdater(updater, prev));
    },
    [setColumnFilters],
  );

  const handleGlobalFilterUpdater = React.useCallback(
    (updater: Updater<unknown>) => {
      setGlobalFilter((prev) => String(resolveUpdater(updater, prev) ?? ''));
    },
    [setGlobalFilter],
  );

  const handleRowSelectionUpdater = React.useCallback(
    (updater: Updater<RowSelectionState>) => {
      setRowSelection((prev) => resolveUpdater(updater, prev));
    },
    [setRowSelection],
  );

  const table = useTable(
    {
      features: proTableFeatures,
      columns: tableColumns,
      data: data as TData[],
      getRowId: getRowId ? (row, idx) => getRowId(row, idx) : undefined,
      manualSorting,
      manualFiltering,
      enableRowSelection,
      state: {
        sorting,
        columnVisibility,
        columnFilters,
        globalFilter,
        rowSelection,
      },
      onSortingChange: handleSortingUpdater,
      onColumnFiltersChange: handleColumnFiltersUpdater,
      onGlobalFilterChange: handleGlobalFilterUpdater,
      onRowSelectionChange: handleRowSelectionUpdater,
    },
    (state) => ({
      sorting: state.sorting,
      columnVisibility: state.columnVisibility,
      columnFilters: state.columnFilters,
      globalFilter: state.globalFilter,
      rowSelection: state.rowSelection,
    }),
  );

  const rows = table.getRowModel().rows;
  const visibleColumnCount = Math.max(1, table.getVisibleLeafColumns().length);
  const isVirtualized = virtualized ?? rows.length >= virtualThreshold;
  const resolvedRowHeight = estimateRowHeight ?? DEFAULT_ROW_HEIGHT_BY_DENSITY[density];

  const getScrollElement = React.useCallback(() => scrollRef.current, []);
  const estimateSize = React.useCallback(() => resolvedRowHeight, [resolvedRowHeight]);

  const {
    items: virtualItems,
    totalSize,
    measureElement,
  } = useVirtualRows({
    count: isVirtualized ? rows.length : 0,
    getScrollElement,
    estimateSize,
    overscan,
    enabled: isVirtualized,
  });

  const selectedRows = enableRowSelection
    ? table.getSelectedRowModel().rows.map((row) => row.original)
    : [];

  const clearSelection = React.useCallback(() => {
    setRowSelection({});
  }, [setRowSelection]);

  const showToolbar =
    searchable ||
    showDensityControl ||
    Boolean(resolvedColumnState) ||
    Boolean(onRefresh) ||
    Boolean(toolbarFilters) ||
    Boolean(toolbarActions);

  const tableStyle =
    minWidth !== undefined
      ? { minWidth: typeof minWidth === 'number' ? `${minWidth}px` : minWidth }
      : undefined;

  const viewportStyle = isVirtualized
    ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight }
    : undefined;

  const cellPadding = DENSITY_CELL_PADDING[density];
  const resolvedRowCount = (totalRowCount ?? rows.length) + 1;

  const topPad = isVirtualized && virtualItems.length > 0 ? (virtualItems[0]?.start ?? 0) : 0;
  const bottomPad =
    isVirtualized && virtualItems.length > 0
      ? Math.max(0, totalSize - (virtualItems[virtualItems.length - 1]?.end ?? 0))
      : 0;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {showToolbar ? (
        <ProTableToolbar
          searchValue={globalFilter}
          onSearchChange={searchable ? setGlobalFilter : undefined}
          density={density}
          onDensityChange={showDensityControl ? setDensity : undefined}
          columnState={resolvedColumnState}
          onRefresh={onRefresh}
          refreshing={loading}
          filters={toolbarFilters}
          actions={toolbarActions}
        />
      ) : null}

      {enableRowSelection && selectedRows.length > 0 ? (
        <ProTableBatchBar
          selectedCount={selectedRows.length}
          onClearSelection={clearSelection}
          actions={batchActions?.(selectedRows, clearSelection)}
        />
      ) : null}

      <div role="status" aria-live="polite" className="sr-only">
        {sortAnnouncement}
      </div>

      {loading && rows.length > 0 ? (
        <div
          role="status"
          aria-live="polite"
          data-loading-rows="true"
          className="inline-flex items-center gap-2 self-start rounded-sm border border-line bg-panel-2 px-2.5 py-1 text-xs text-fg-muted"
        >
          <Spinner size="sm" />
          <span>{messages.proTable.loadingRows}</span>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        data-density={density}
        data-virtualized={isVirtualized ? 'true' : 'false'}
        aria-busy={loading || undefined}
        style={viewportStyle}
        className={cn(
          'w-full overflow-auto rounded-md border border-line bg-panel text-fg',
          loading && rows.length > 0 && 'opacity-80 transition-opacity',
        )}
      >
        <Table aria-rowcount={resolvedRowCount} style={tableStyle}>
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <THead className="sticky top-0 z-(--token-z-sticky) bg-panel">
            {table.getHeaderGroups().map((headerGroup) => (
              <TR key={headerGroup.id} aria-rowindex={1}>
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
                    <TH key={header.id} scope="col" aria-sort={ariaSort} className={cellPadding}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex min-h-6 items-center gap-1 rounded-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <table.FlexRender header={header} />
                          {sorted === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TH>
                  );
                })}
              </TR>
            ))}
          </THead>

          <TBody>
            {error ? (
              <TR>
                <TD colSpan={visibleColumnCount} className="p-4">
                  <Alert variant="destructive">
                    <AlertTitle>{messages.proTable.errorTitle}</AlertTitle>
                    <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span>{error}</span>
                      {onRetry ? (
                        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                          {messages.common.retry}
                        </Button>
                      ) : null}
                    </AlertDescription>
                  </Alert>
                </TD>
              </TR>
            ) : loading && rows.length === 0 ? (
              <TR>
                <TD colSpan={visibleColumnCount} className="py-10 text-center">
                  <div
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-2 text-sm text-fg-muted"
                  >
                    <Spinner size="sm" />
                    <span>{messages.proTable.loadingRows}</span>
                  </div>
                </TD>
              </TR>
            ) : rows.length === 0 ? (
              <TR>
                <TD colSpan={visibleColumnCount} className="py-8 text-center">
                  {empty ?? <EmptyState title={messages.common.noData} />}
                </TD>
              </TR>
            ) : isVirtualized ? (
              <>
                {topPad > 0 ? (
                  <tr aria-hidden="true" data-virtual-spacer="top" style={{ height: topPad }}>
                    <td colSpan={visibleColumnCount} className="p-0 border-0" />
                  </tr>
                ) : null}

                {virtualItems.map((vRow) => {
                  const row = rows[vRow.index];
                  if (!row) {
                    return null;
                  }
                  const isSelected = row.getIsSelected();
                  return (
                    <TR
                      key={row.id}
                      ref={measureElement}
                      data-index={vRow.index}
                      data-selected={isSelected ? 'true' : undefined}
                      aria-rowindex={vRow.index + 2}
                      className={cn(isSelected && 'bg-panel-2/80')}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TD key={cell.id} className={cellPadding}>
                          <FlexRender cell={cell} />
                        </TD>
                      ))}
                    </TR>
                  );
                })}

                {bottomPad > 0 ? (
                  <tr aria-hidden="true" data-virtual-spacer="bottom" style={{ height: bottomPad }}>
                    <td colSpan={visibleColumnCount} className="p-0 border-0" />
                  </tr>
                ) : null}
              </>
            ) : (
              rows.map((row, index) => {
                const isSelected = row.getIsSelected();
                return (
                  <TR
                    key={row.id}
                    data-index={index}
                    data-selected={isSelected ? 'true' : undefined}
                    aria-rowindex={index + 2}
                    className={cn(isSelected && 'bg-panel-2/80')}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TD key={cell.id} className={cellPadding}>
                        <FlexRender cell={cell} />
                      </TD>
                    ))}
                  </TR>
                );
              })
            )}
          </TBody>
        </Table>
      </div>

      {paginationMode === 'offset' && offsetPagination ? (
        <div className="flex justify-end">
          <Pagination
            page={offsetPagination.page}
            pageCount={offsetPagination.pageCount}
            pageSize={offsetPagination.pageSize}
            pageSizeOptions={offsetPagination.pageSizeOptions}
            onPageChange={offsetPagination.onPageChange}
            onPageSizeChange={offsetPagination.onPageSizeChange}
            showPageSummary={offsetPagination.showPageSummary}
          />
        </div>
      ) : null}

      {paginationMode === 'cursor' && cursorPagination ? (
        <div className="flex justify-end">
          <CursorPagination
            hasPrevious={cursorPagination.hasPrevious}
            hasNext={cursorPagination.hasNext}
            onPrevious={cursorPagination.onPrevious}
            onNext={cursorPagination.onNext}
            mode={cursorPagination.mode}
            loading={cursorPagination.loading}
          />
        </div>
      ) : null}
    </div>
  );
}

interface ProTableWithPersistedColumnsProps<
  TData extends RowData,
  TValue extends CellData,
> extends Omit<ProTableProps<TData, TValue>, 'columnState'> {
  tableId: string;
}

function ProTableWithPersistedColumns<TData extends RowData, TValue extends CellData = CellData>({
  tableId,
  columnSpecs,
  columns,
  ...rest
}: ProTableWithPersistedColumnsProps<TData, TValue>) {
  const effectiveSpecs = React.useMemo(
    () => columnSpecs ?? deriveColumnSpecs(columns),
    [columnSpecs, columns],
  );
  const persistedColumnState = useTableColumns(tableId, effectiveSpecs);
  return <ProTableCore columns={columns} resolvedColumnState={persistedColumnState} {...rest} />;
}

interface ProTableWithInMemoryColumnsProps<
  TData extends RowData,
  TValue extends CellData,
> extends Omit<ProTableProps<TData, TValue>, 'columnState' | 'columnSpecs'> {
  columnSpecs: readonly ColumnSpec[];
}

function ProTableWithInMemoryColumns<TData extends RowData, TValue extends CellData = CellData>({
  columnSpecs,
  columns,
  ...rest
}: ProTableWithInMemoryColumnsProps<TData, TValue>) {
  const specsList = React.useMemo(() => [...columnSpecs], [columnSpecs]);
  const isMobile = useIsMobile();
  const [userHidden, setUserHidden] = React.useState<Set<string> | null>(null);

  const hidden = React.useMemo(
    () => userHidden ?? (isMobile ? defaultMobileHidden(specsList) : new Set<string>()),
    [userHidden, isMobile, specsList],
  );

  const inMemoryColumnState = React.useMemo<ColumnState>(() => {
    const lockedKeys = new Set(specsList.filter((s) => s.locked).map((s) => s.key));
    const hiddenCount = specsList.filter((s) => !s.locked && hidden.has(s.key)).length;
    return {
      specs: specsList,
      hidden,
      isMobile,
      isVisible: (key: string) => lockedKeys.has(key) || !hidden.has(key),
      toggle: (key: string) => {
        if (lockedKeys.has(key)) {
          return;
        }
        setUserHidden((prev) => {
          const base = prev ?? (isMobile ? defaultMobileHidden(specsList) : new Set<string>());
          const next = new Set(base);
          if (next.has(key)) {
            next.delete(key);
          } else {
            next.add(key);
          }
          return next;
        });
      },
      reset: () => setUserHidden(null),
      hiddenCount,
      visibleCount: specsList.length - hiddenCount,
      storageKey: '',
    };
  }, [specsList, hidden, isMobile]);

  return <ProTableCore columns={columns} resolvedColumnState={inMemoryColumnState} {...rest} />;
}

/**
 * Enterprise data table built on `@tanstack/react-table` v9 and React Compiler-safe
 * `@tanstack/virtual-core` semantic spacer-row virtualization, supporting sorting, filtering,
 * row selection, bulk actions, persisted column visibility, and offset/cursor pagination.
 */
export function ProTable<TData extends RowData, TValue extends CellData = CellData>({
  tableId,
  columnSpecs,
  columnState,
  ...rest
}: ProTableProps<TData, TValue>) {
  if (!columnState && tableId) {
    return <ProTableWithPersistedColumns tableId={tableId} columnSpecs={columnSpecs} {...rest} />;
  }
  if (!columnState && columnSpecs && columnSpecs.length > 0) {
    return <ProTableWithInMemoryColumns columnSpecs={columnSpecs} {...rest} />;
  }
  return <ProTableCore resolvedColumnState={columnState} {...rest} />;
}
ProTable.displayName = 'ProTable';
