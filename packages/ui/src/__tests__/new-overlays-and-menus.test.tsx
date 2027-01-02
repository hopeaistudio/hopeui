// SPDX-License-Identifier: MIT

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getThemeState, setAccent, setDensity, setThemeMode } from '@hopeui/tokens';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  CommandPalette,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  HopeProvider,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  LocaleSwitcher,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  ThemeSwitcher,
  type CommandPaletteGroup,
  type HopeMessages,
} from '../index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const zhCN = JSON.parse(
  readFileSync(resolve(__dirname, '../../../locales/src/messages/zh-CN.json'), 'utf8'),
) as HopeMessages;

const mountedLandmarks: HTMLElement[] = [];

function renderWithLandmarkPortal(ui: React.ReactElement, locale?: string) {
  const main = document.createElement('main');
  document.body.appendChild(main);
  mountedLandmarks.push(main);

  const wrap = (element: React.ReactElement) => (
    <HopeProvider locale={locale} portalContainer={main}>
      {element}
    </HopeProvider>
  );

  const result = render(wrap(ui), { container: main });
  return {
    ...result,
    rerenderInLandmark: (nextUi: React.ReactElement) => result.rerender(wrap(nextUi)),
  };
}

function resetThemeEnvironment() {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-accent');
  document.documentElement.removeAttribute('data-density');
  document.documentElement.removeAttribute('data-theme-preference');
}

afterEach(() => {
  while (mountedLandmarks.length > 0) {
    mountedLandmarks.pop()?.remove();
  }
  resetThemeEnvironment();
  vi.restoreAllMocks();
});

describe('DropdownMenu', () => {
  it('opens on trigger click, handles items, checkbox, radio, groups, separator, submenu, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDisabled = vi.fn();
    const onExportPdf = vi.fn();

    function MenuHarness() {
      const [showGrid, setShowGrid] = React.useState(false);
      const [sortBy, setSortBy] = React.useState('name');

      return (
        <div>
          <span data-testid="menu-state">
            {String(showGrid)}:{sortBy}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button">Actions</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="start" sideOffset={6}>
              <DropdownMenuGroup>
                <DropdownMenuGroupLabel>Document</DropdownMenuGroupLabel>
                <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
                <DropdownMenuItem disabled onClick={onDisabled}>
                  Archive
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>View</DropdownMenuLabel>
                <DropdownMenuCheckboxItem checked={showGrid} onCheckedChange={setShowGrid}>
                  Show grid
                </DropdownMenuCheckboxItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup value={sortBy} onValueChange={setSortBy}>
                <DropdownMenuGroupLabel>Sort by</DropdownMenuGroupLabel>
                <DropdownMenuRadioItem value="name">Name</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="date">Date</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Export</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem onClick={onExportPdf}>Export PDF</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    }

    renderWithLandmarkPortal(<MenuHarness />);

    const trigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(trigger);

    expect(await screen.findByRole('menu')).toBeInTheDocument();
    expect(screen.getByText('Document')).toBeInTheDocument();
    expect(screen.getByText('View')).toBeInTheDocument();
    expect(screen.getByText('Sort by')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    const archiveItem = screen.getByRole('menuitem', { name: 'Archive' });
    expect(archiveItem).toHaveAttribute('aria-disabled', 'true');
    await user.click(archiveItem);
    expect(onDisabled).not.toHaveBeenCalled();

    const checkboxItem = screen.getByRole('menuitemcheckbox', { name: 'Show grid' });
    expect(checkboxItem).toHaveAttribute('aria-checked', 'false');
    await user.click(checkboxItem);
    expect(screen.getByTestId('menu-state')).toHaveTextContent('true:name');

    // Reopen if menu closed on checkbox click, then select radio item.
    if (!screen.queryByRole('menu')) {
      await user.click(trigger);
      await screen.findByRole('menu');
    }
    const dateRadio = screen.getByRole('menuitemradio', { name: 'Date' });
    await user.click(dateRadio);
    expect(screen.getByTestId('menu-state')).toHaveTextContent('true:date');

    // Reopen and activate submenu item via keyboard navigation.
    if (!screen.queryByRole('menu')) {
      await user.click(trigger);
      await screen.findByRole('menu');
    }
    const subTrigger = screen.getByRole('menuitem', { name: 'Export' });
    subTrigger.focus();
    await user.keyboard('{ArrowRight}');
    const pdfItem = await screen.findByRole('menuitem', { name: 'Export PDF' });
    expect(pdfItem).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(onExportPdf).toHaveBeenCalledTimes(1);
    });

    // Reopen and click regular Edit item.
    if (!screen.queryByRole('menu')) {
      await user.click(trigger);
      await screen.findByRole('menu');
    }
    const editItem = await screen.findByRole('menuitem', { name: 'Edit' });
    await user.click(editItem);
    expect(onEdit).toHaveBeenCalledTimes(1);

    // Reopen and close via Escape.
    if (!screen.queryByRole('menu')) {
      await user.click(trigger);
      await screen.findByRole('menu');
    }
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
  });

  it('supports default trigger button and non-button render composition', async () => {
    const user = userEvent.setup();
    renderWithLandmarkPortal(
      <div>
        <DropdownMenu>
          <DropdownMenuTrigger>Plain trigger</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>First option</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger render={<a href="#open-menu">Anchor trigger</a>} />
          <DropdownMenuContent>
            <DropdownMenuItem>Anchor option</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>,
    );

    await user.click(screen.getByRole('button', { name: 'Plain trigger' }));
    expect(await screen.findByRole('menuitem', { name: 'First option' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('menuitem', { name: 'First option' })).not.toBeInTheDocument();
    });

    const anchorTrigger = screen.getByRole('button', { name: 'Anchor trigger' });
    expect(anchorTrigger.tagName).toBe('A');
    await user.click(anchorTrigger);
    expect(await screen.findByRole('menuitem', { name: 'Anchor option' })).toBeInTheDocument();
  });
});

describe('Popover', () => {
  it('opens with accessible title and description, closes via PopoverClose and Escape, and passes axe', async () => {
    const user = userEvent.setup();
    renderWithLandmarkPortal(
      <Popover>
        <PopoverTrigger asChild>
          <Button type="button">Open details</Button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="start" sideOffset={8}>
          <PopoverTitle>Workspace quota</PopoverTitle>
          <PopoverDescription>You have used 40% of your monthly quota.</PopoverDescription>
          <PopoverClose asChild>
            <Button type="button" variant="outline" size="sm">
              Dismiss
            </Button>
          </PopoverClose>
        </PopoverContent>
      </Popover>,
    );

    const trigger = screen.getByRole('button', { name: 'Open details' });
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: 'Workspace quota' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('You have used 40% of your monthly quota.')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Workspace quota' })).not.toBeInTheDocument();
    });

    await user.click(trigger);
    await screen.findByRole('dialog', { name: 'Workspace quota' });
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Workspace quota' })).not.toBeInTheDocument();
    });
  });

  it('supports controlled open state and render prop composition including non-button elements', async () => {
    const user = userEvent.setup();

    function ControlledPopover() {
      const [open, setOpen] = React.useState(false);
      return (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<a href="#popover-anchor">Inspect item</a>} />
          <PopoverContent>
            <PopoverTitle>Controlled popover</PopoverTitle>
            <PopoverDescription>Managed through external state.</PopoverDescription>
            <PopoverClose render={<a href="#close-popover">Close link</a>} />
          </PopoverContent>
        </Popover>
      );
    }

    renderWithLandmarkPortal(<ControlledPopover />);

    const trigger = screen.getByRole('button', { name: 'Inspect item' });
    expect(trigger.tagName).toBe('A');
    await user.click(trigger);
    expect(await screen.findByRole('dialog', { name: 'Controlled popover' })).toBeInTheDocument();

    const closeControl = screen.getByRole('button', { name: 'Close link' });
    expect(closeControl.tagName).toBe('A');
    await user.click(closeControl);
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Controlled popover' })).not.toBeInTheDocument();
    });
  });
});

describe('HoverCard', () => {
  it('renders immediately when defaultOpen is true and passes axe audit', async () => {
    renderWithLandmarkPortal(
      <HoverCard defaultOpen>
        <HoverCardTrigger href="#author">@ada</HoverCardTrigger>
        <HoverCardContent side="bottom" align="center">
          <p>Ada Lovelace, Principal Architect</p>
        </HoverCardContent>
      </HoverCard>,
    );

    expect(screen.getByText('Ada Lovelace, Principal Architect')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('opens on hover and focus using openDelay and closeDelay, and supports asChild/render overrides', async () => {
    const user = userEvent.setup();
    renderWithLandmarkPortal(
      <div>
        <HoverCard openDelay={0} closeDelay={0}>
          <HoverCardTrigger href="#profile-hover">Hover profile</HoverCardTrigger>
          <HoverCardContent>Profile preview details</HoverCardContent>
        </HoverCard>
        <HoverCard openDelay={50} closeDelay={50}>
          <HoverCardTrigger asChild delay={0} closeDelay={0}>
            <a href="#profile-focus">Focus profile</a>
          </HoverCardTrigger>
          <HoverCardContent>Focused profile card</HoverCardContent>
        </HoverCard>
      </div>,
    );

    const hoverLink = screen.getByRole('link', { name: 'Hover profile' });
    expect(screen.queryByText('Profile preview details')).not.toBeInTheDocument();

    await user.hover(hoverLink);
    expect(await screen.findByText('Profile preview details')).toBeInTheDocument();

    await user.unhover(hoverLink);
    await waitFor(() => {
      expect(screen.queryByText('Profile preview details')).not.toBeInTheDocument();
    });

    const focusLink = screen.getByRole('link', { name: 'Focus profile' });
    fireEvent.focus(focusLink);
    expect(await screen.findByText('Focused profile card')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
  });
});

describe('CommandPalette', () => {
  it('opens via Control+k, filters by label and keywords, supports empty state, keyboard selection, disabled item guard, and Escape close', async () => {
    const user = userEvent.setup();
    const onNewDoc = vi.fn();
    const onBilling = vi.fn();
    const onLocked = vi.fn();

    const groups: CommandPaletteGroup[] = [
      {
        heading: 'General',
        items: [
          {
            id: 'new-doc',
            label: 'Create document',
            keywords: ['file', 'draft'],
            shortcut: 'Ctrl+N',
            icon: <span data-testid="doc-icon">+</span>,
            onSelect: onNewDoc,
          },
          {
            id: 'locked',
            label: 'Locked action',
            keywords: ['restricted'],
            disabled: true,
            onSelect: onLocked,
          },
          {
            id: 'billing',
            label: 'Open billing',
            keywords: ['invoice', 'payment'],
            onSelect: onBilling,
          },
        ],
      },
      {
        heading: '',
        items: [
          {
            id: 'help',
            label: 'View documentation',
            onSelect: vi.fn(),
          },
        ],
      },
    ];

    render(<CommandPalette groups={groups} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.keyboard('{Control>}k{/Control}');
    const dialog = await screen.findByRole('dialog', { name: 'Command palette' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByTestId('doc-icon')).toBeInTheDocument();
    expect(screen.getByText('Ctrl+N')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    const input = screen.getByRole('combobox', { name: 'Command palette' });

    // Whitespace-only query normalizes to empty and matches all items.
    fireEvent.change(input, { target: { value: '   ' } });
    expect(screen.getByText('Create document')).toBeInTheDocument();
    expect(screen.getByText('Open billing')).toBeInTheDocument();

    // Filter by label.
    fireEvent.change(input, { target: { value: '' } });
    await user.type(input, 'document');
    expect(screen.getByText('Create document')).toBeInTheDocument();
    expect(screen.queryByText('Open billing')).not.toBeInTheDocument();

    // Filter by keyword.
    await user.clear(input);
    await user.type(input, 'invoice');
    expect(screen.getByText('Open billing')).toBeInTheDocument();
    expect(screen.queryByText('Create document')).not.toBeInTheDocument();

    // Filter to empty state.
    await user.clear(input);
    await user.type(input, 'zzzz-unknown');
    expect(screen.getByText('No results found')).toBeInTheDocument();

    // Clear query so all items reappear.
    await user.clear(input);
    expect(screen.getByText('Create document')).toBeInTheDocument();
    expect(screen.getByText('Open billing')).toBeInTheDocument();

    // Verify disabled item does not invoke onSelect when clicked.
    const lockedOption = screen.getByRole('option', { name: 'Locked action' });
    expect(lockedOption).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(lockedOption);
    expect(onLocked).not.toHaveBeenCalled();

    // Keyboard ArrowDown highlights disabled item and Enter does not trigger onLocked; next ArrowDown + Enter triggers Open billing and closes.
    input.focus();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onLocked).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();

    await user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => {
      expect(onBilling).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Reopen via hotkey and close with Escape.
    await user.keyboard('{Control>}k{/Control}');
    await screen.findByRole('dialog', { name: 'Command palette' });
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('supports controlled open, hotkey={false}, custom labels, and clicking an item or close button', async () => {
    const user = userEvent.setup();
    const onRun = vi.fn();

    function ControlledPalette() {
      const [open, setOpen] = React.useState(true);
      return (
        <div>
          <Button type="button" onClick={() => setOpen(true)}>
            Show palette
          </Button>
          <CommandPalette
            open={open}
            onOpenChange={setOpen}
            hotkey={false}
            title="Quick actions"
            placeholder="Find an action"
            emptyText="Nothing matched"
            groups={[
              {
                heading: 'Actions',
                items: [
                  {
                    id: 'run',
                    label: 'Run diagnostics',
                    onSelect: onRun,
                  },
                ],
              },
            ]}
          />
        </div>
      );
    }

    render(<ControlledPalette />);

    expect(screen.getByRole('dialog', { name: 'Quick actions' })).toBeInTheDocument();
    const input = screen.getByPlaceholderText('Find an action');
    await user.type(input, 'nope');
    expect(screen.getByText('Nothing matched')).toBeInTheDocument();

    await user.clear(input);
    await user.click(screen.getByRole('option', { name: 'Run diagnostics' }));
    await waitFor(() => {
      expect(onRun).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Hotkey is disabled so Control+k should not open the palette.
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open via button and dismiss via Close icon button.
    await user.click(screen.getByRole('button', { name: 'Show palette' }));
    await screen.findByRole('dialog', { name: 'Quick actions' });
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});

describe('Accordion', () => {
  it('supports single mode (controlled and uncontrolled), disabled items, keyboard toggle, and passes axe', async () => {
    const user = userEvent.setup();
    const onSingleChange = vi.fn();

    function ControlledSingleAccordion() {
      const [value, setValue] = React.useState<string>('a');
      return (
        <Accordion
          type="single"
          value={value}
          onValueChange={(next) => {
            onSingleChange(next);
            setValue(typeof next === 'string' ? next : (next[0] ?? ''));
          }}
        >
          <AccordionItem value="a">
            <AccordionTrigger>First section</AccordionTrigger>
            <AccordionContent>First section body</AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger>Second section</AccordionTrigger>
            <AccordionContent>Second section body</AccordionContent>
          </AccordionItem>
          <AccordionItem value="c" disabled>
            <AccordionTrigger>Locked section</AccordionTrigger>
            <AccordionContent>Locked section body</AccordionContent>
          </AccordionItem>
        </Accordion>
      );
    }

    const { container } = render(<ControlledSingleAccordion />);

    const firstTrigger = screen.getByRole('button', { name: 'First section' });
    const secondTrigger = screen.getByRole('button', { name: 'Second section' });
    const lockedTrigger = screen.getByRole('button', { name: 'Locked section' });

    expect(firstTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(secondTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(lockedTrigger).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(secondTrigger);
    expect(onSingleChange).toHaveBeenLastCalledWith('b');
    expect(secondTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(firstTrigger).toHaveAttribute('aria-expanded', 'false');

    // Collapsing active single panel emits empty string.
    secondTrigger.focus();
    await user.keyboard('{Enter}');
    expect(onSingleChange).toHaveBeenLastCalledWith('');
    expect(secondTrigger).toHaveAttribute('aria-expanded', 'false');

    // Clicking disabled item does not trigger change.
    const callsBeforeDisabled = onSingleChange.mock.calls.length;
    await user.click(lockedTrigger);
    expect(onSingleChange).toHaveBeenCalledTimes(callsBeforeDisabled);
  });

  it('supports multiple mode with defaultValue array and uncontrolled mode without onValueChange', async () => {
    const user = userEvent.setup();
    const onMultipleChange = vi.fn();

    const { container } = render(
      <div>
        <Accordion type="multiple" defaultValue={['a']} onValueChange={onMultipleChange}>
          <AccordionItem value="a">
            <AccordionTrigger>Alpha</AccordionTrigger>
            <AccordionContent>Alpha content</AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger>Beta</AccordionTrigger>
            <AccordionContent>Beta content</AccordionContent>
          </AccordionItem>
        </Accordion>

        <Accordion defaultValue="x">
          <AccordionItem value="x">
            <AccordionTrigger>Uncontrolled item</AccordionTrigger>
            <AccordionContent>Uncontrolled panel</AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>,
    );

    const alphaTrigger = screen.getByRole('button', { name: 'Alpha' });
    const betaTrigger = screen.getByRole('button', { name: 'Beta' });

    expect(alphaTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(betaTrigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(betaTrigger);
    expect(onMultipleChange).toHaveBeenCalledWith(['a', 'b']);
    expect(alphaTrigger).toHaveAttribute('aria-expanded', 'true');
    expect(betaTrigger).toHaveAttribute('aria-expanded', 'true');

    // Toggle uncontrolled accordion without onValueChange callback.
    const uncontrolledTrigger = screen.getByRole('button', { name: 'Uncontrolled item' });
    expect(uncontrolledTrigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(uncontrolledTrigger);
    expect(uncontrolledTrigger).toHaveAttribute('aria-expanded', 'false');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Collapsible', () => {
  it('toggles panel via click and keyboard, supports asChild and render, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div>
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button type="button">Toggle summary</Button>
          </CollapsibleTrigger>
          <CollapsibleContent>Expanded summary details</CollapsibleContent>
        </Collapsible>
        <Collapsible defaultOpen>
          <CollapsibleTrigger render={<a href="#extra-section">Anchor toggle</a>} />
          <CollapsibleContent>Anchor controlled content</CollapsibleContent>
        </Collapsible>
      </div>,
    );

    const toggleButton = screen.getByRole('button', { name: 'Toggle summary' });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Expanded summary details')).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    toggleButton.focus();
    await user.keyboard(' ');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');

    await user.keyboard('{Enter}');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    const anchorToggle = screen.getByRole('button', { name: 'Anchor toggle' });
    expect(anchorToggle.tagName).toBe('A');
    expect(anchorToggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(anchorToggle);
    expect(anchorToggle).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('ThemeSwitcher', () => {
  it('switches mode (light, dark, system), accent (violet), and density (compact) and passes axe', async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;

    try {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockReturnValue({ matches: false }),
      });

      renderWithLandmarkPortal(<ThemeSwitcher />);

      const trigger = screen.getByRole('button', { name: 'Theme' });
      await user.click(trigger);

      expect(await screen.findByRole('menu')).toBeInTheDocument();
      expect(await axe(document.body)).toHaveNoViolations();

      // Switch mode to light.
      await user.click(screen.getByRole('menuitemradio', { name: 'Light' }));
      expect(getThemeState().theme).toBe('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      // Switch mode to dark.
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
      expect(getThemeState().theme).toBe('dark');

      // Switch mode to system (prefers-color-scheme: light matches: false -> dark, matching initTheme).
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'System' }));
      expect(getThemeState().theme).toBe('dark');

      // Switch mode to system when prefers-color-scheme: light matches -> light.
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: query === '(prefers-color-scheme: light)',
        })),
      });
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'System' }));
      expect(getThemeState().theme).toBe('light');

      // Switch accent to violet.
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'Violet' }));
      expect(getThemeState().accent).toBe('violet');
      expect(document.documentElement.getAttribute('data-accent')).toBe('violet');

      // Switch density to compact.
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'Compact' }));
      expect(getThemeState().density).toBe('compact');
      expect(document.documentElement.getAttribute('data-density')).toBe('compact');
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('handles system fallback when matchMedia throws or is absent, and hides accent/density groups when disabled', async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;

    try {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn(() => {
          throw new Error('matchMedia unavailable');
        }),
      });

      const { rerenderInLandmark } = renderWithLandmarkPortal(
        <ThemeSwitcher showAccent={false} showDensity={false} label="Appearance" />,
      );

      const trigger = screen.getByRole('button', { name: 'Appearance' });
      await user.click(trigger);
      await screen.findByRole('menu');

      expect(screen.queryByText('Accent color')).not.toBeInTheDocument();
      expect(screen.queryByText('Density')).not.toBeInTheDocument();

      await user.click(screen.getByRole('menuitemradio', { name: 'System' }));
      expect(getThemeState().theme).toBe('dark');

      // Also exercise unavailable matchMedia function path.
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: undefined,
      });

      rerenderInLandmark(
        <ThemeSwitcher showAccent={false} showDensity={false} label="Appearance" />,
      );
      if (!screen.queryByRole('menu')) {
        await user.click(screen.getByRole('button', { name: 'Appearance' }));
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'Light' }));
      expect(getThemeState().theme).toBe('light');

      if (!screen.queryByRole('menu')) {
        await user.click(screen.getByRole('button', { name: 'Appearance' }));
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: 'System' }));
      expect(getThemeState().theme).toBe('dark');
      expect(await axe(document.body)).toHaveNoViolations();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('tracks live OS prefers-color-scheme changes in system mode, unsubscribes on explicit mode, syncs external changes, and localizes accent labels', async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    let currentMatches = true;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();

    const mockMediaQuery = {
      get matches() {
        return currentMatches;
      },
      media: '(prefers-color-scheme: light)',
      addEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') {
          listeners.add(listener);
        }
      }),
      removeEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') {
          listeners.delete(listener);
        }
      }),
    };

    try {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockReturnValue(mockMediaQuery),
      });

      const main = document.createElement('main');
      document.body.appendChild(main);
      mountedLandmarks.push(main);

      render(
        <HopeProvider locale="zh-CN" messages={zhCN} portalContainer={main}>
          <ThemeSwitcher accents={['crimson', 'violet', 'gold', 'green', 'cobalt']} />
        </HopeProvider>,
        { container: main },
      );

      const trigger = screen.getByRole('button', { name: zhCN.themeSwitcher.label });
      await user.click(trigger);
      await screen.findByRole('menu');

      // Verify localized preset accent labels and capitalized fallback for custom accent.
      expect(
        screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.crimson }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.violet }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.gold }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.green }),
      ).toBeInTheDocument();
      expect(screen.getByRole('menuitemradio', { name: 'Cobalt' })).toBeInTheDocument();

      // Switch to system mode (prefers-color-scheme: light matches: true -> light).
      await user.click(screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.system }));
      expect(getThemeState().theme).toBe('light');
      expect(listeners.size).toBe(1);

      // Simulate OS switching to dark mode (prefers-color-scheme: light becomes false) while system mode is active.
      act(() => {
        currentMatches = false;
        for (const listener of listeners) {
          listener({ matches: false } as MediaQueryListEvent);
        }
      });
      expect(getThemeState().theme).toBe('dark');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

      // Selecting explicit light mode unsubscribes the system listener.
      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await user.click(screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.light }));
      expect(getThemeState().theme).toBe('light');
      expect(listeners.size).toBe(0);

      // External setThemeMode / setAccent / setDensity updates keep ThemeSwitcher synchronized.
      act(() => {
        setThemeMode('dark');
        setAccent('gold');
        setDensity('comfortable');
        window.dispatchEvent(new Event('hopeui:theme-change'));
      });

      if (!screen.queryByRole('menu')) {
        await user.click(trigger);
        await screen.findByRole('menu');
      }
      await waitFor(() => {
        expect(
          screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.dark }),
        ).toHaveAttribute('aria-checked', 'true');
        expect(
          screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.gold }),
        ).toHaveAttribute('aria-checked', 'true');
        expect(
          screen.getByRole('menuitemradio', { name: zhCN.themeSwitcher.comfortable }),
        ).toHaveAttribute('aria-checked', 'true');
      });
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('persists system preference across simulated page reloads and resumes live OS tracking', async () => {
    const user = userEvent.setup();
    const originalMatchMedia = window.matchMedia;
    let currentMatches = true;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();

    const mockMediaQuery = {
      get matches() {
        return currentMatches;
      },
      media: '(prefers-color-scheme: light)',
      addEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') {
          listeners.add(listener);
        }
      }),
      removeEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') {
          listeners.delete(listener);
        }
      }),
    };

    try {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: vi.fn().mockReturnValue(mockMediaQuery),
      });

      const first = renderWithLandmarkPortal(<ThemeSwitcher />);
      await user.click(screen.getByRole('button', { name: 'Theme' }));
      await screen.findByRole('menu');
      await user.click(screen.getByRole('menuitemradio', { name: 'System' }));

      expect(getThemeState()).toMatchObject({ theme: 'light', followSystem: true });
      expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');
      first.unmount();

      // Simulate full reload: DOM cleared while localStorage keeps followSystem, and OS switched to dark (prefers-color-scheme: light -> false).
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.removeAttribute('data-accent');
      document.documentElement.removeAttribute('data-density');
      document.documentElement.removeAttribute('data-theme-preference');
      currentMatches = false;

      renderWithLandmarkPortal(<ThemeSwitcher />);
      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
        expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');
      });

      await user.click(screen.getByRole('button', { name: 'Theme' }));
      await screen.findByRole('menu');
      expect(screen.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      expect(listeners.size).toBe(1);

      // Subsequent OS switch to light (prefers-color-scheme: light -> true) continues updating automatically.
      act(() => {
        currentMatches = true;
        for (const listener of listeners) {
          listener({ matches: true } as MediaQueryListEvent);
        }
      });
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(getThemeState().followSystem).toBe(true);
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });
});

describe('LocaleSwitcher', () => {
  it('uses HopeProvider default locale, switches locale via onValueChange, and passes axe', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const locales = [
      { code: 'en-US', label: 'English' },
      { code: 'fr-FR', label: 'French' },
      { code: 'de-DE', label: 'German' },
    ];

    function LocaleHarness() {
      const [locale, setLocale] = React.useState('en-US');
      const mainRef = React.useRef<HTMLElement>(null);
      const [portalHost, setPortalHost] = React.useState<HTMLElement | null>(null);

      React.useEffect(() => {
        setPortalHost(mainRef.current);
      }, []);

      return (
        <main ref={mainRef}>
          <HopeProvider locale={locale} portalContainer={portalHost}>
            <LocaleSwitcher
              locales={locales}
              onValueChange={(next) => {
                onValueChange(next);
                setLocale(next);
              }}
            />
          </HopeProvider>
        </main>
      );
    }

    const { container } = render(<LocaleHarness />);

    const trigger = screen.getByRole('combobox', { name: 'Language' });
    expect(trigger).toHaveTextContent('English');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(trigger);
    expect(await axe(document.body)).toHaveNoViolations();
    await user.click(screen.getByRole('option', { name: 'French' }));

    await waitFor(() => {
      expect(onValueChange).toHaveBeenCalledWith('fr-FR');
      expect(trigger).toHaveTextContent('French');
    });
  });

  it('supports explicit controlled value and custom ariaLabel', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <LocaleSwitcher
        locales={[
          { code: 'en-US', label: 'English' },
          { code: 'es-ES', label: 'Spanish' },
        ]}
        value="es-ES"
        ariaLabel="Interface language"
        onValueChange={onValueChange}
      />,
    );

    const trigger = screen.getByRole('combobox', { name: 'Interface language' });
    expect(trigger).toHaveTextContent('Spanish');
    expect(await axe(container)).toHaveNoViolations();
  });
});
