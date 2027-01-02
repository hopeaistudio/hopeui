// SPDX-License-Identifier: MIT

import { zhCN } from '@hopeui/locales';
import { Badge, Button, HopeProvider, type RouterAdapter } from '@hopeui/ui';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  AppShell,
  AuthShell,
  ErrorBoundary,
  MasterDetailLayout,
  NotificationBell,
  PageHeader,
  SettingsLayout,
  SplitPane,
  StatusPage,
  WorkspaceSwitcher,
  type NotificationItem,
  type ShellNavGroup,
  type WorkspaceItem,
} from '../layout/index.js';

function mockMatchMedia(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

const sampleNavGroups: readonly ShellNavGroup[] = [
  {
    id: 'core',
    label: 'Workspace',
    items: [
      { id: 'home', label: 'Overview', href: '/', exact: true },
      { id: 'users', label: 'Users', href: '/users', badge: <Badge>12</Badge> },
      { id: 'audit', label: 'Audit Logs', href: '/audit', disabled: true },
    ],
  },
];

const sampleWorkspaces: readonly WorkspaceItem[] = [
  { id: 'ws-1', name: 'Acme Platform', slug: 'acme-platform', badge: <Badge>Pro</Badge> },
  { id: 'ws-2', name: 'Beta Labs', slug: 'beta-labs' },
  { id: 'ws-3', name: 'Archived Org', slug: 'archived', disabled: true },
];

const sampleNotifications: readonly NotificationItem[] = [
  {
    id: 'n1',
    title: 'Deployment finished',
    description: 'Production cluster updated cleanly.',
    timestamp: '2m ago',
    read: false,
  },
  {
    id: 'n2',
    title: 'API key rotated',
    description: 'Old token expires in 24 hours.',
    timestamp: '1h ago',
    read: false,
  },
  {
    id: 'n3',
    title: 'Weekly digest ready',
    timestamp: 'Yesterday',
    read: true,
  },
];

function createTestRouter(pathname = '/users'): {
  router: RouterAdapter;
  navigate: ReturnType<typeof vi.fn>;
} {
  const navigate = vi.fn();
  const router: RouterAdapter = {
    Link: ({ to, children, ...props }) => (
      <a href={to} data-router-link={to} {...props}>
        {children}
      </a>
    ),
    usePathname: () => pathname,
    useNavigate: () => navigate,
  };
  return { router, navigate };
}

describe('@hopeui/shell layout components', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('AppShell', () => {
    it('renders desktop shell with skip link, persisted collapse toggle, active nav, and zero axe violations', async () => {
      const user = userEvent.setup();
      const onCollapsedChange = vi.fn();
      const onSearchTrigger = vi.fn();
      const { router } = createTestRouter('/users/42');

      const { container, unmount } = render(
        <HopeProvider router={router}>
          <AppShell
            navGroups={sampleNavGroups}
            sidebarHeader={<span>Hope Console</span>}
            sidebarFooter={<span>v0.3</span>}
            topBarActions={
              <Button type="button" size="sm">
                New
              </Button>
            }
            banner={<div role="status">System healthy</div>}
            onCollapsedChange={onCollapsedChange}
            onSearchTrigger={onSearchTrigger}
          >
            <h1>Users Directory</h1>
          </AppShell>
        </HopeProvider>,
      );

      expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
        'href',
        '#main-content',
      );
      expect(screen.getByRole('link', { name: /Users/ })).toHaveAttribute('aria-current', 'page');
      expect(screen.getByText('Audit Logs').closest('[aria-disabled="true"]')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Search or run a command' }));
      expect(onSearchTrigger).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
      expect(onCollapsedChange).toHaveBeenCalledWith(true);
      expect(window.localStorage.getItem('hopeui-shell:sidebar')).toBe(
        JSON.stringify({ collapsed: true }),
      );
      expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();

      expect(await axe(container)).toHaveNoViolations();
      unmount();

      // Restores persisted collapsed state on remount
      render(
        <HopeProvider router={router}>
          <AppShell navGroups={sampleNavGroups}>
            <h1>Restored</h1>
          </AppShell>
        </HopeProvider>,
      );
      expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    });

    it('renders mobile drawer navigation and supports zh-CN localization', async () => {
      mockMatchMedia(true);
      const user = userEvent.setup();

      render(
        <HopeProvider locale="zh-CN" messages={zhCN}>
          <AppShell navGroups={sampleNavGroups} activePath="/">
            <h1>Home</h1>
          </AppShell>
        </HopeProvider>,
      );

      const menuBtn = screen.getByRole('button', { name: zhCN.shell.openMenu });
      await user.click(menuBtn);
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('link', { name: 'Overview' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await user.click(within(dialog).getByRole('link', { name: 'Overview' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('PageHeader', () => {
    it('renders breadcrumbs, back button/link, h1, badge, actions, tabs, and passes axe', async () => {
      const user = userEvent.setup();
      const onBack = vi.fn();

      const { container, rerender } = render(
        <PageHeader
          title="API Tokens"
          description="Manage programmatic access tokens."
          breadcrumbs={[
            { label: 'Settings', href: '/settings' },
            { label: 'API Tokens', current: true },
          ]}
          badge={<Badge variant="ok">Active</Badge>}
          onBack={onBack}
          actions={<Button type="button">Create Token</Button>}
          tabs={<div>Tabs Slot</div>}
        />,
      );

      expect(screen.getByRole('heading', { level: 1, name: 'API Tokens' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Back' }));
      expect(onBack).toHaveBeenCalledTimes(1);
      expect(await axe(container)).toHaveNoViolations();

      rerender(<PageHeader title="Details" backHref="/tokens" />);
      expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/tokens');
    });
  });

  describe('WorkspaceSwitcher', () => {
    it('filters workspaces, supports keyboard roving navigation, create action, and passes axe', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      const onCreateWorkspace = vi.fn();

      const { container } = render(
        <WorkspaceSwitcher
          workspaces={sampleWorkspaces}
          value="ws-1"
          onValueChange={onValueChange}
          onCreateWorkspace={onCreateWorkspace}
        />,
      );

      expect(await axe(container)).toHaveNoViolations();

      const trigger = screen.getByRole('button', { name: /Switch workspace.*Acme Platform/ });
      await user.click(trigger);

      const searchInput = screen.getByPlaceholderText('Search workspaces\u2026');
      const list = screen.getByRole('list');
      expect(within(list).getByRole('button', { name: /Acme Platform/ })).toHaveAttribute(
        'aria-current',
        'true',
      );
      expect(within(list).getByRole('button', { name: /Archived Org/ })).toBeDisabled();

      // Keyboard arrow down from search input into list and roving navigation
      fireEvent.keyDown(searchInput, { key: 'ArrowDown' });
      const firstBtn = within(list).getByRole('button', { name: /Acme Platform/ });
      expect(document.activeElement).toBe(firstBtn);
      fireEvent.keyDown(firstBtn, { key: 'ArrowDown' });
      const secondBtn = within(list).getByRole('button', { name: /Beta Labs/ });
      expect(document.activeElement).toBe(secondBtn);
      fireEvent.keyDown(secondBtn, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(firstBtn);
      fireEvent.keyDown(firstBtn, { key: 'End' });
      expect(document.activeElement).toBe(secondBtn);
      fireEvent.keyDown(secondBtn, { key: 'Home' });
      expect(document.activeElement).toBe(firstBtn);

      // Search with no match
      await user.type(searchInput, 'nonexistent');
      expect(screen.getByText('No workspaces found')).toBeInTheDocument();

      // Clear and filter to Beta Labs then Enter selects first enabled
      await user.clear(searchInput);
      await user.type(searchInput, 'beta-labs{Enter}');
      expect(onValueChange).toHaveBeenCalledWith('ws-2');

      // Reopen and trigger Create workspace
      await user.click(trigger);
      await user.click(screen.getByRole('button', { name: 'Create workspace' }));
      expect(onCreateWorkspace).toHaveBeenCalledTimes(1);
    });
  });

  describe('SplitPane', () => {
    it('does not touch localStorage when persist is false and labels resize handle', async () => {
      const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

      const { container } = render(
        <SplitPane
          panes={[
            { id: 'left', defaultSize: '30%', children: <div>Left Pane</div> },
            { id: 'right', defaultSize: '70%', children: <div>Right Pane</div> },
          ]}
        />,
      );

      expect(screen.getByText('Left Pane')).toBeInTheDocument();
      expect(screen.getByText('Right Pane')).toBeInTheDocument();
      expect(screen.getByRole('separator', { name: 'Resize panel' })).toBeInTheDocument();
      expect(getItemSpy).not.toHaveBeenCalled();
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(await axe(container)).toHaveNoViolations();
    });

    it('reads persisted layout safely, falls back on corrupted storage, and supports SSR', () => {
      window.localStorage.setItem('hopeui-shell:split:corrupt', '{bad-json');
      render(
        <SplitPane
          id="corrupt"
          persist
          orientation="vertical"
          panes={[
            { id: 'top', defaultSize: '40%', children: <div>Top</div> },
            { id: 'bottom', defaultSize: '60%', children: <div>Bottom</div> },
          ]}
        />,
      );
      expect(screen.getByText('Top')).toBeInTheDocument();

      window.localStorage.setItem(
        'hopeui-shell:split:valid',
        JSON.stringify({ first: 35, second: 65 }),
      );
      render(
        <SplitPane
          id="valid"
          persist
          panes={[
            { id: 'first', defaultSize: '50%', children: <div>First</div> },
            { id: 'second', defaultSize: '50%', children: <div>Second</div> },
          ]}
        />,
      );
      expect(screen.getByText('First')).toBeInTheDocument();

      const ssrHtml = renderToString(
        <SplitPane
          id="ssr"
          persist
          panes={[
            { id: 'a', defaultSize: '50%', children: <div>SSR A</div> },
            { id: 'b', defaultSize: '50%', children: <div>SSR B</div> },
          ]}
        />,
      );
      expect(ssrHtml).toContain('SSR A');
    });
  });

  describe('SettingsLayout', () => {
    it('renders desktop nav, registers beforeunload when dirty, switches to Select on mobile, and passes axe', async () => {
      const user = userEvent.setup();
      const onSectionChange = vi.fn();
      const sections = [
        { id: 'general', label: 'General' },
        { id: 'security', label: 'Security', href: '/settings/security' },
        { id: 'billing', label: 'Billing', disabled: true },
      ];

      const { container } = render(
        <SettingsLayout
          sections={sections}
          activeSection="general"
          onSectionChange={onSectionChange}
          dirty
          header={<h1>Account Settings</h1>}
        >
          <p>General content</p>
        </SettingsLayout>,
      );

      expect(screen.getByRole('navigation', { name: 'Settings sections' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'General' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(screen.getByRole('button', { name: 'Billing' })).toBeDisabled();

      const beforeUnload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(beforeUnload);
      expect(beforeUnload.defaultPrevented).toBe(true);

      await user.click(screen.getByRole('link', { name: 'Security' }));
      expect(onSectionChange).toHaveBeenCalledWith('security');
      expect(await axe(container)).toHaveNoViolations();

      // Mobile view renders Select switcher and navigates href even when onSectionChange is supplied
      mockMatchMedia(true);
      const { router: mobileRouter, navigate: mobileNavigate } = createTestRouter('/settings');
      const mobileSectionChange = vi.fn();
      render(
        <HopeProvider router={mobileRouter}>
          <SettingsLayout
            sections={sections}
            activeSection="general"
            onSectionChange={mobileSectionChange}
          >
            <p>Mobile settings</p>
          </SettingsLayout>
        </HopeProvider>,
      );
      const mobileSelect = screen.getByRole('combobox', { name: 'Settings sections' });
      expect(mobileSelect).toBeInTheDocument();
      await user.click(mobileSelect);
      await user.click(await screen.findByRole('option', { name: 'Security' }));
      expect(mobileSectionChange).toHaveBeenCalledWith('security');
      expect(mobileNavigate).toHaveBeenCalledWith('/settings/security');
    });
  });

  describe('MasterDetailLayout', () => {
    it('shows empty state or detail on desktop, supports splitId, and uses drawer on mobile', async () => {
      const user = userEvent.setup();
      const onClearSelection = vi.fn();

      const { container, rerender } = render(
        <MasterDetailLayout
          master={<div>Record List</div>}
          hasSelection={false}
          splitId="records-split"
        />,
      );
      expect(screen.getByText('Select an item to view details')).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      rerender(
        <MasterDetailLayout
          master={<div>Record List</div>}
          detail={<div>Selected Record Detail</div>}
          hasSelection
        />,
      );
      expect(screen.getByText('Selected Record Detail')).toBeInTheDocument();

      mockMatchMedia(true);
      rerender(
        <MasterDetailLayout
          master={<div>Record List</div>}
          detail={<div>Mobile Detail</div>}
          hasSelection
          onClearSelection={onClearSelection}
        />,
      );
      const drawer = await screen.findByRole('dialog');
      expect(within(drawer).getByText('Mobile Detail')).toBeInTheDocument();
      await user.click(within(drawer).getByRole('button', { name: 'Back to list' }));
      expect(onClearSelection).toHaveBeenCalledTimes(1);
    });
  });

  describe('AuthShell', () => {
    it('renders skip link, theme/locale switchers, heading, card body, footer, and passes axe', async () => {
      const onLocaleChange = vi.fn();
      const { container } = render(
        <AuthShell
          title="Sign in"
          subtitle="Use your enterprise credentials."
          brand={<span>HopeAI</span>}
          banner={<div role="status">SSO enabled</div>}
          footer={<p>Protected by enterprise SSO</p>}
          showThemeSwitcher
          showLocaleSwitcher
          locales={[
            { code: 'en-US', label: 'English' },
            { code: 'zh-CN', label: 'Chinese' },
          ]}
          locale="en-US"
          onLocaleChange={onLocaleChange}
          maxWidth="md"
        >
          <p>Form slot</p>
        </AuthShell>,
      );

      expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Theme' })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Language' })).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('StatusPage', () => {
    it('renders direct h1 for 403, 404, 500, and maintenance codes with requestId copy control', async () => {
      const user = userEvent.setup();
      const onGoBack = vi.fn();

      const { container, rerender } = render(
        <StatusPage code={403} requestId="req_01JABC" homeHref="/" onGoBack={onGoBack} />,
      );

      expect(container.querySelectorAll('h1')).toHaveLength(1);
      expect(screen.getByRole('heading', { level: 1, name: 'Access denied' })).toBeInTheDocument();
      expect(screen.getByText('req_01JABC')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Go back' }));
      expect(onGoBack).toHaveBeenCalledTimes(1);
      expect(await axe(container)).toHaveNoViolations();

      rerender(<StatusPage code={404} />);
      expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();

      rerender(<StatusPage code={500} />);
      expect(
        screen.getByRole('heading', { level: 1, name: 'Something went wrong' }),
      ).toBeInTheDocument();

      rerender(<StatusPage code="maintenance" />);
      expect(
        screen.getByRole('heading', { level: 1, name: 'Under scheduled maintenance' }),
      ).toBeInTheDocument();
    });
  });

  describe('ErrorBoundary', () => {
    it('catches rendering errors, recovers on retry and resetKeys change, and passes axe', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const user = userEvent.setup();
      const onError = vi.fn();
      const onReset = vi.fn();

      let shouldThrow = true;
      function ExplodingChild() {
        if (shouldThrow) {
          throw new Error('Boom render failure');
        }
        return <div>Recovered view</div>;
      }

      const { container, rerender } = render(
        <ErrorBoundary onError={onError} onReset={onReset} resetKeys={['k1']}>
          <ExplodingChild />
        </ErrorBoundary>,
      );

      expect(onError).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Application error')).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      // Retry button recovers once bug is fixed
      shouldThrow = false;
      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onReset).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Recovered view')).toBeInTheDocument();

      // Throw again and auto-reset via resetKeys change
      shouldThrow = true;
      rerender(
        <ErrorBoundary
          onError={onError}
          onReset={onReset}
          resetKeys={['k1']}
          fallback={({ error, reset }) => (
            <div role="alert">
              <span>{error instanceof Error ? error.message : 'err'}</span>
              <button type="button" onClick={reset}>
                Custom Reset
              </button>
            </div>
          )}
        >
          <ExplodingChild />
        </ErrorBoundary>,
      );
      expect(screen.getByText('Boom render failure')).toBeInTheDocument();

      shouldThrow = false;
      rerender(
        <ErrorBoundary onError={onError} onReset={onReset} resetKeys={['k2']}>
          <ExplodingChild />
        </ErrorBoundary>,
      );
      expect(screen.getByText('Recovered view')).toBeInTheDocument();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('NotificationBell', () => {
    it('displays unread count badge, filters All/Unread tabs, marks read, and passes axe', async () => {
      const user = userEvent.setup();
      const onItemClick = vi.fn();
      const onMarkAsRead = vi.fn();
      const onMarkAllRead = vi.fn();
      const onViewAll = vi.fn();

      const { container, unmount } = render(
        <NotificationBell
          items={sampleNotifications}
          onItemClick={onItemClick}
          onMarkAsRead={onMarkAsRead}
          onMarkAllRead={onMarkAllRead}
          onViewAll={onViewAll}
        />,
      );

      expect(await axe(container)).toHaveNoViolations();

      const trigger = screen.getByRole('button', { name: '2 unread notifications' });
      await user.click(trigger);

      expect(screen.getByText('Deployment finished')).toBeInTheDocument();
      expect(screen.getByText('Weekly digest ready')).toBeInTheDocument();

      await user.click(screen.getByRole('tab', { name: 'Unread' }));
      expect(screen.queryByText('Weekly digest ready')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Deployment finished/ }));
      expect(onItemClick).toHaveBeenCalledWith(sampleNotifications[0]);

      const markReadButtons = screen.getAllByRole('button', { name: 'Mark as read' });
      await user.click(markReadButtons[0]!);
      expect(onMarkAsRead).toHaveBeenCalledWith('n1');

      await user.click(screen.getByRole('button', { name: 'Mark all as read' }));
      expect(onMarkAllRead).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: 'View all notifications' }));
      expect(onViewAll).toHaveBeenCalledTimes(1);

      unmount();
      render(<NotificationBell items={[]} open />);
      expect(screen.getByText('You are all caught up')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    });

    it('renders safe NotificationItem.href via RouterAdapter.Link, blocks unsafe href, and localizes All/Unread tabs', async () => {
      const user = userEvent.setup();
      const { router } = createTestRouter('/dashboard');
      const onItemClick = vi.fn();

      render(
        <HopeProvider locale="zh-CN" messages={zhCN} router={router}>
          <NotificationBell
            open
            items={[
              {
                id: 'safe-link',
                title: 'Safe incident',
                href: '/incidents/42',
                read: false,
              },
              {
                id: 'unsafe-link',
                title: 'Blocked link',
                href: 'javascript:alert(1)',
                read: true,
              },
            ]}
            onItemClick={onItemClick}
          />
        </HopeProvider>,
      );

      expect(screen.getByRole('tab', { name: zhCN.shell.notificationsAll })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: zhCN.shell.notificationsUnread })).toBeInTheDocument();

      const safeLink = screen.getByRole('link', { name: /Safe incident/ });
      expect(safeLink).toHaveAttribute('data-router-link', '/incidents/42');
      await user.click(safeLink);
      expect(onItemClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'safe-link' }));

      expect(screen.queryByRole('link', { name: /Blocked link/ })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Blocked link/ })).toBeInTheDocument();
    });
  });
});
