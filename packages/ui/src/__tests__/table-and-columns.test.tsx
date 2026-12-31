import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  COLUMNS_STORAGE_KEY,
  ColumnChooser,
  DataTable,
  MOBILE_QUERY,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
  defaultMobileHidden,
  readHiddenColumns,
  useTableColumns,
  type ColumnDef,
  type ColumnSpec,
} from '../index.js';

interface Person {
  id: string;
  name: string;
  role: string;
  region: string;
}

const SPECS: ColumnSpec[] = [
  { key: 'name', label: 'Name', locked: true, phone: true },
  { key: 'role', label: 'Role', phone: true },
  { key: 'region', label: 'Region' },
];

const ROWS: Person[] = [
  { id: '1', name: 'Zara', role: 'Admin', region: 'EU' },
  { id: '2', name: 'Alex', role: 'Editor', region: 'US' },
];

const COLUMNS: ColumnDef<Person>[] = [
  { id: 'name', accessorKey: 'name', header: 'Name' },
  { id: 'role', accessorKey: 'role', header: 'Role' },
  { id: 'region', accessorKey: 'region', header: 'Region', enableSorting: false },
];

function InteractiveTableDemo({
  tableId = 'people',
  storageKey,
}: {
  tableId?: string;
  storageKey?: string;
}) {
  const columnState = useTableColumns(tableId, SPECS, storageKey ? { storageKey } : undefined);
  return (
    <div>
      <DataTable
        columns={COLUMNS}
        data={ROWS}
        minWidth={480}
        columnState={columnState}
        toolbar={<ColumnChooser state={columnState} />}
      />
      <TableScroll toolbar={<span>Raw table</span>}>
        <Table columns={columnState}>
          <THead>
            <TR>
              <TH col="name">Name</TH>
              <TH col="role">Role</TH>
              <TH col="region">Region</TH>
            </TR>
          </THead>
          <TBody>
            <TR>
              <TD col="name">Zara</TD>
              <TD col="role">Admin</TD>
              <TD col="region">EU</TD>
            </TR>
            <TR>
              <TD spanAll>Summary row</TD>
            </TR>
          </TBody>
        </Table>
      </TableScroll>
    </div>
  );
}

describe('Table, ColumnChooser, table-columns, and DataTable', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses hopeui-columns as default storage key and computes mobile defaults', () => {
    expect(COLUMNS_STORAGE_KEY).toBe('hopeui-columns');
    expect(MOBILE_QUERY).toBe('(max-width: 767px)');
    expect([...defaultMobileHidden(SPECS)]).toEqual(['region']);

    window.localStorage.setItem(
      'hopeui-columns:demo',
      JSON.stringify(['region', 'name', 'unknown']),
    );
    expect([...(readHiddenColumns('demo', SPECS) ?? [])]).toEqual(['region']);

    window.localStorage.setItem('hopeui-columns:broken', '{bad');
    expect(readHiddenColumns('broken', SPECS)).toBeNull();
  });

  it('toggles columns via ColumnChooser, closes on Escape, resets, and sorts DataTable', async () => {
    const user = userEvent.setup();
    const { container } = render(<InteractiveTableDemo />);

    const chooserBtn = screen.getByRole('button', { name: 'Column visibility settings' });
    expect(chooserBtn).toHaveTextContent('Columns');
    await user.click(chooserBtn);
    expect(screen.getByRole('dialog', { name: 'Visible columns' })).toBeInTheDocument();

    const nameCheckbox = screen.getByRole('checkbox', { name: 'Name' });
    expect(nameCheckbox).toBeDisabled();

    const regionCheckbox = screen.getByRole('checkbox', { name: 'Region' });
    await user.click(regionCheckbox);
    expect(chooserBtn).toHaveTextContent('(1 hidden)');
    expect(screen.queryByText('EU')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(screen.getAllByText('EU').length).toBeGreaterThan(0);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(chooserBtn).toHaveFocus();

    const sortBtn = screen.getByRole('button', { name: 'Name' });
    await user.click(sortBtn);
    expect(sortBtn.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    await user.click(sortBtn);
    expect(sortBtn.closest('th')).toHaveAttribute('aria-sort', 'descending');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders DataTable empty state in English by default and supports mobile column defaults', async () => {
    const listeners: Array<(e: MediaQueryListEvent) => void> = [];
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: true,
        addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.push(cb),
        removeEventListener: vi.fn(),
      }),
    });

    const user = userEvent.setup();
    const { container } = render(
      <div>
        <DataTable columns={COLUMNS} data={[]} />
        <InteractiveTableDemo tableId="mobile-demo" storageKey="custom-cols" />
      </div>,
    );

    expect(screen.getByText('No data')).toBeInTheDocument();
    const chooserBtn = screen.getByRole('button', { name: 'Column visibility settings' });
    expect(chooserBtn).toHaveTextContent('(1 hidden)');
    await user.click(chooserBtn);
    expect(
      screen.getByText('Secondary columns are hidden by default on compact screens.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
