// SPDX-License-Identifier: MIT

import { Button, HopeProvider, type RouterAdapter } from '@hopeui/ui';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  ProTable,
  ProTableBatchBar,
  ProTableToolbar,
  useProTableUrlState,
  type ProTableColumnDef,
} from '../entries/table.js';
import { useVirtualRows } from '../table/use-virtual-rows.js';

interface UserRecord {
  id: string;
  name: string;
  role: string;
  score: number;
}

const sampleUsers: UserRecord[] = [
  { id: 'u1', name: 'Charlie', role: 'Admin', score: 90 },
  { id: 'u2', name: 'Alice', role: 'Engineer', score: 75 },
  { id: 'u3', name: 'Bob', role: 'Analyst', score: 85 },
];

const userColumns: ProTableColumnDef<UserRecord>[] = [
  { id: 'name', accessorKey: 'name', header: 'Name' },
  { id: 'role', accessorKey: 'role', header: 'Role' },
  { id: 'score', accessorKey: 'score', header: 'Score' },
];

function createManyUsers(count: number): UserRecord[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `row-${idx}`,
    name: `User ${String(idx).padStart(5, '0')}`,
    role: idx % 2 === 0 ? 'Engineer' : 'Operator',
    score: idx,
  }));
}

describe('@hopeui/shell/table components and hooks', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/records');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('ProTable core features', () => {
    it('supports sorting, global search filtering, row selection, batch actions, and passes axe', async () => {
      const user = userEvent.setup();
      const onBulkArchive = vi.fn();
      const onRefresh = vi.fn();

      const { container } = render(
        <ProTable
          columns={userColumns}
          data={sampleUsers}
          getRowId={(row) => row.id}
          caption="Team members"
          searchable
          showDensityControl
          enableRowSelection
          onRefresh={onRefresh}
          batchActions={(rows, clear) => (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onBulkArchive(rows.map((r) => r.id));
                clear();
              }}
            >
              Archive selected
            </Button>
          )}
        />,
      );

      expect(await axe(container)).toHaveNoViolations();

      // Client-side sort ascending -> descending -> none
      const nameSortBtn = screen.getByRole('button', { name: 'Name' });
      await user.click(nameSortBtn);
      const rowsAsc = screen.getAllByRole('row');
      expect(rowsAsc[1]).toHaveTextContent('Alice');
      expect(nameSortBtn.closest('th')).toHaveAttribute('aria-sort', 'ascending');

      await user.click(nameSortBtn);
      const rowsDesc = screen.getAllByRole('row');
      expect(rowsDesc[1]).toHaveTextContent('Charlie');
      expect(nameSortBtn.closest('th')).toHaveAttribute('aria-sort', 'descending');

      await user.click(nameSortBtn);
      expect(nameSortBtn.closest('th')).toHaveAttribute('aria-sort', 'none');

      // Global search filter and clear
      const searchInput = screen.getByPlaceholderText('Filter records\u2026');
      await user.type(searchInput, 'Alice');
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.queryByText('Charlie')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Clear' }));
      expect(screen.getByText('Charlie')).toBeInTheDocument();

      // Row selection and batch bar
      const rowCheckboxes = screen.getAllByRole('checkbox', { name: 'Select row' });
      await user.click(rowCheckboxes[0]!);
      expect(screen.getByRole('region', { name: '1 selected' })).toBeInTheDocument();

      await user.click(screen.getByRole('checkbox', { name: 'Select all rows' }));
      expect(screen.getByRole('region', { name: '3 selected' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Archive selected' }));
      expect(onBulkArchive).toHaveBeenCalledWith(['u1', 'u2', 'u3']);
      expect(screen.queryByRole('region', { name: /selected/ })).not.toBeInTheDocument();

      // Refresh action
      await user.click(screen.getByRole('button', { name: 'Refresh data' }));
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });

    it('renders 10,000 rows via semantic spacer virtualization and updates window on scroll', () => {
      const largeData = createManyUsers(10_000);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.getAttribute('data-virtualized') === 'true' ? 440 : 44;
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);

      const { container } = render(
        <ProTable
          columns={userColumns}
          data={largeData}
          getRowId={(row) => row.id}
          virtualized
          estimateRowHeight={44}
          overscan={4}
          maxHeight={440}
        />,
      );

      const renderedDataRows = container.querySelectorAll('tbody tr[data-index]');
      expect(renderedDataRows.length).toBeGreaterThan(0);
      expect(renderedDataRows.length).toBeLessThan(60);

      const bottomSpacer = container.querySelector('tr[data-virtual-spacer="bottom"]');
      expect(bottomSpacer).toBeInTheDocument();
      expect(bottomSpacer).toHaveAttribute('aria-hidden', 'true');
      expect(bottomSpacer?.querySelector('td')).toHaveAttribute('colspan', '3');

      const table = screen.getByRole('table');
      expect(table).toHaveAttribute('aria-rowcount', '10001');

      // Simulate scrolling down to row ~500
      const scrollContainer = container.querySelector(
        '[data-virtualized="true"]',
      ) as HTMLDivElement;
      Object.defineProperty(scrollContainer, 'scrollTop', {
        value: 22_000,
        writable: true,
        configurable: true,
      });
      fireEvent.scroll(scrollContainer);

      const topSpacer = container.querySelector('tr[data-virtual-spacer="top"]');
      expect(topSpacer).toBeInTheDocument();
      expect(topSpacer).toHaveAttribute('aria-hidden', 'true');
    });

    it('renders deterministic SSR output, persisted columns via tableId, pagination modes, loading/error/empty states', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      const onNext = vi.fn();
      const onRetry = vi.fn();

      // SSR smoke
      const ssrHtml = renderToString(
        <ProTable columns={userColumns} data={createManyUsers(200)} virtualized />,
      );
      expect(ssrHtml).toContain('User 00000');
      expect(ssrHtml).not.toContain('User 00150');

      // Persisted columns + offset pagination
      const { rerender } = render(
        <ProTable
          tableId="audit-users"
          columns={userColumns}
          data={sampleUsers}
          paginationMode="offset"
          offsetPagination={{
            page: 1,
            pageCount: 5,
            onPageChange,
          }}
        />,
      );
      expect(
        screen.getByRole('button', { name: 'Column visibility settings' }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Next' }));
      expect(onPageChange).toHaveBeenCalledWith(2);

      // Cursor pagination
      rerender(
        <ProTable
          columns={userColumns}
          data={sampleUsers}
          paginationMode="cursor"
          cursorPagination={{
            hasPrevious: false,
            hasNext: true,
            onNext,
          }}
        />,
      );
      await user.click(screen.getByRole('button', { name: 'Next' }));
      expect(onNext).toHaveBeenCalledTimes(1);

      // Loading, error, and empty states
      rerender(<ProTable columns={userColumns} data={[]} loading />);
      expect(screen.getByText('Loading records\u2026')).toBeInTheDocument();

      rerender(
        <ProTable
          columns={userColumns}
          data={[]}
          error="Database connection refused."
          onRetry={onRetry}
        />,
      );
      expect(screen.getByText('Failed to load records')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetry).toHaveBeenCalledTimes(1);

      rerender(<ProTable columns={userColumns} data={[]} />);
      expect(screen.getByText('No data')).toBeInTheDocument();
    });

    it('supports columnSpecs without tableId, keeps rows visible with aria-busy during refresh loading, and includes column label in sort live announcement', async () => {
      const user = userEvent.setup();

      const { rerender } = render(
        <ProTable
          columns={userColumns}
          columnSpecs={[
            { key: 'name', label: 'Name' },
            { key: 'role', label: 'Role' },
            { key: 'score', label: 'Score' },
          ]}
          data={sampleUsers}
          getRowId={(row) => row.id}
        />,
      );

      const chooserBtn = screen.getByRole('button', { name: 'Column visibility settings' });
      expect(chooserBtn).toBeInTheDocument();
      await user.click(chooserBtn);
      await user.click(screen.getByRole('checkbox', { name: 'Score' }));
      expect(screen.queryByRole('columnheader', { name: 'Score' })).not.toBeInTheDocument();

      // Sort announces column header label
      await user.click(screen.getByRole('button', { name: 'Name' }));
      expect(screen.getByText(/Name:/)).toBeInTheDocument();

      // Refresh loading with existing rows keeps rows mounted and exposes aria-busy="true"
      rerender(<ProTable columns={userColumns} data={sampleUsers} loading />);
      const busyRegion = screen.getByRole('table').closest('[aria-busy="true"]');
      expect(busyRegion).not.toBeNull();
      expect(screen.getByText('Charlie')).toBeInTheDocument();
      expect(
        screen.getAllByRole('status').some((el) => el.textContent?.includes('Loading records')),
      ).toBe(true);
    });

    it('renders standalone ProTableToolbar and ProTableBatchBar cleanly', async () => {
      const user = userEvent.setup();
      const onClear = vi.fn();
      const onDensity = vi.fn();

      const { rerender } = render(
        <>
          <ProTableToolbar density="compact" onDensityChange={onDensity} />
          <ProTableBatchBar selectedCount={0} onClearSelection={onClear} />
        </>,
      );
      expect(screen.queryByRole('region')).not.toBeInTheDocument();

      rerender(<ProTableBatchBar selectedCount={4} onClearSelection={onClear} />);
      expect(screen.getByRole('region', { name: '4 selected' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Clear selection' }));
      expect(onClear).toHaveBeenCalledTimes(1);
    });
  });

  describe('useVirtualRows edge cases', () => {
    it('handles disabled state, zero count, and imperative helpers safely', () => {
      const getScrollElement = () => null;
      const estimateSize = () => 40;

      const { result, rerender } = renderHook(
        ({ count, enabled }) =>
          useVirtualRows({
            count,
            getScrollElement,
            estimateSize,
            enabled,
          }),
        { initialProps: { count: 0, enabled: false } },
      );

      expect(result.current.items).toEqual([]);
      expect(result.current.totalSize).toBe(0);

      rerender({ count: 50, enabled: true });
      expect(result.current.totalSize).toBe(2000);
      expect(() => result.current.scrollToIndex(10)).not.toThrow();
      expect(() => result.current.measureElement(null)).not.toThrow();
    });
  });

  describe('useProTableUrlState', () => {
    it('syncs page, pageSize, cursor, sort, and query with window.location.search and handles popstate', () => {
      window.history.replaceState(null, '', '/records?page=2&pageSize=50&sort=name:desc&q=alice');

      const { result } = renderHook(() => useProTableUrlState());
      expect(result.current.state).toEqual({
        page: 2,
        pageSize: 50,
        cursor: undefined,
        sort: 'name:desc',
        q: 'alice',
      });

      act(() => {
        result.current.setPage(3);
      });
      expect(window.location.search).toContain('page=3');

      act(() => {
        result.current.setPageSize(25);
      });
      expect(result.current.state.page).toBe(1);
      expect(result.current.state.pageSize).toBe(25);

      act(() => {
        result.current.setCursor('cur_99');
        result.current.setSort('score:asc');
        result.current.setQuery('bob');
      });
      expect(result.current.state.cursor).toBe('cur_99');
      expect(result.current.state.sort).toBe('score:asc');
      expect(result.current.state.q).toBe('bob');

      // Popstate synchronization
      act(() => {
        window.history.replaceState(null, '', '/records?page=4');
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      expect(result.current.state.page).toBe(4);

      act(() => {
        result.current.resetState();
      });
      expect(window.location.search).toBe('');
    });

    it('delegates unconditionally to HopeProvider router.useSearchParams when supplied', () => {
      let current = new URLSearchParams('tbl_page=3&tbl_q=ops');
      const setParamsSpy = vi.fn((next: URLSearchParams) => {
        current = next;
      });

      const customRouter: RouterAdapter = {
        Link: ({ to, children, ...props }) => (
          <a href={to} {...props}>
            {children}
          </a>
        ),
        usePathname: () => '/records',
        useNavigate: () => vi.fn(),
        useSearchParams: () => {
          const [params, setParams] = React.useState(current);
          return [
            params,
            (next: URLSearchParams) => {
              setParamsSpy(next);
              setParams(next);
            },
          ];
        },
      };

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <HopeProvider router={customRouter}>{children}</HopeProvider>
      );

      const { result } = renderHook(() => useProTableUrlState({ paramPrefix: 'tbl_' }), {
        wrapper,
      });

      expect(result.current.state.page).toBe(3);
      expect(result.current.state.q).toBe('ops');

      act(() => {
        result.current.setPage(5);
      });
      expect(setParamsSpy).toHaveBeenCalledTimes(1);
      expect(result.current.state.page).toBe(5);
    });

    it('encodes explicit empty params when clearing non-empty defaults and isolates simultaneous multi-table paramPrefix updates', () => {
      const { result } = renderHook(() =>
        useProTableUrlState({ defaultQuery: 'active', defaultSort: 'name:asc' }),
      );
      expect(result.current.state.q).toBe('active');
      expect(result.current.state.sort).toBe('name:asc');

      act(() => {
        result.current.setQuery('');
      });
      expect(window.location.search).toContain('q=');
      expect(result.current.state.q).toBe('');

      act(() => {
        result.current.setSort(undefined);
      });
      expect(window.location.search).toContain('sort=');
      expect(result.current.state.sort).toBeUndefined();

      window.history.replaceState(null, '', '/records');
      const tableA = renderHook(() => useProTableUrlState({ paramPrefix: 'a_' }));
      const tableB = renderHook(() => useProTableUrlState({ paramPrefix: 'b_' }));

      act(() => {
        tableA.result.current.setPage(2);
        tableB.result.current.setPage(4);
      });
      expect(window.location.search).toContain('a_page=2');
      expect(window.location.search).toContain('b_page=4');

      // Fractional and non-finite page/pageSize normalize cleanly before default comparison
      window.history.replaceState(null, '', '/records');
      const norm = renderHook(() => useProTableUrlState({ defaultPage: 1, defaultPageSize: 20 }));
      act(() => {
        norm.result.current.setPage(1.9);
      });
      expect(window.location.search).toBe('');
      act(() => {
        norm.result.current.setPage(Number.NaN);
      });
      expect(window.location.search).toBe('');
      act(() => {
        norm.result.current.setPageSize(20.8);
      });
      expect(window.location.search).toBe('');
      act(() => {
        norm.result.current.setPageSize(Number.POSITIVE_INFINITY);
      });
      expect(window.location.search).toBe('');
    });

    it('auto-hides phone:false columns in in-memory ProTable columnSpecs mode on narrow viewports', async () => {
      const user = userEvent.setup();
      const origMatchMedia = window.matchMedia;
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query === '(max-width: 767px)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })) as unknown as typeof window.matchMedia;

      try {
        render(
          <ProTable
            columns={userColumns}
            data={sampleUsers}
            columnSpecs={[
              { key: 'name', label: 'Name', locked: true },
              { key: 'role', label: 'Role', phone: true },
              { key: 'score', label: 'Score', phone: false },
            ]}
          />,
        );
        expect(screen.getByText('Name')).toBeInTheDocument();
        expect(screen.getByText('Role')).toBeInTheDocument();
        expect(screen.queryByText('Score')).not.toBeInTheDocument();

        // Toggling Score visible and then resetting restores mobile default hidden state
        await user.click(screen.getByRole('button', { name: /Column visibility settings/i }));
        await user.click(screen.getByRole('checkbox', { name: /Score/i }));
        expect(screen.getByRole('columnheader', { name: 'Score' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Reset/i }));
        expect(screen.queryByRole('columnheader', { name: 'Score' })).not.toBeInTheDocument();
      } finally {
        window.matchMedia = origMatchMedia;
      }
    });
  });
});
