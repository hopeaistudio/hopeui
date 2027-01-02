'use client';
// SPDX-License-Identifier: MIT

import { useControllableState, useMediaQuery, useStorageState } from '@hopeui/hooks';
import {
  Button,
  Drawer,
  DrawerContent,
  SkipLink,
  cn,
  useHope,
  type RouterLinkProps,
} from '@hopeui/ui';
import { Menu, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import * as React from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 1023px)';
const DEFAULT_SIDEBAR_STORAGE_KEY = 'hopeui-shell:sidebar';

/** Single navigation item rendered inside an {@link AppShell} navigation group. */
export interface ShellNavItem {
  /** Stable identifier for the navigation entry. */
  id: string;
  /** Human-readable label shown in the sidebar and mobile drawer. */
  label: string;
  /** Target route path passed to the configured router adapter. */
  href: string;
  /** Optional leading icon rendered alongside the label. */
  icon?: React.ReactNode;
  /** Optional trailing badge or counter. */
  badge?: React.ReactNode;
  /** Disables navigation interaction when true. */
  disabled?: boolean;
  /** Requires an exact pathname match instead of prefix matching when true. */
  exact?: boolean;
}

/** Logical group of navigation links rendered in {@link AppShell}. */
export interface ShellNavGroup {
  /** Stable identifier for the group. */
  id: string;
  /** Optional group heading shown above the group links. */
  label?: string;
  /** Navigation items belonging to this group. */
  items: readonly ShellNavItem[];
}

/** Props for the responsive enterprise {@link AppShell} frame. */
export interface AppShellProps {
  /** Grouped sidebar and mobile drawer navigation links. */
  navGroups: readonly ShellNavGroup[];
  /** Explicit active route path; defaults to the configured router pathname. */
  activePath?: string;
  /** Optional content rendered at the top of the sidebar. */
  sidebarHeader?: React.ReactNode;
  /** Optional content rendered at the bottom of the sidebar. */
  sidebarFooter?: React.ReactNode;
  /** Optional action controls rendered on the trailing edge of the top bar. */
  topBarActions?: React.ReactNode;
  /** Optional top-of-shell alert banner slot (for example, a security banner). */
  banner?: React.ReactNode;
  /** Controlled collapsed state for the desktop sidebar. */
  collapsed?: boolean;
  /** Initial collapsed state when uncontrolled. Defaults to `false`. */
  defaultCollapsed?: boolean;
  /** LocalStorage key used to persist desktop sidebar collapse preference. */
  storageKey?: string;
  /** Callback invoked when the desktop sidebar collapse state changes. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Optional callback triggered by the top-bar command or search button. */
  onSearchTrigger?: () => void;
  /** Landmark element identifier targeted by the leading skip link. Defaults to `main-content`. */
  mainId?: string;
  /** Additional CSS classes merged onto the outer shell container. */
  className?: string;
  /** Main view content rendered inside the `<main>` landmark. */
  children: React.ReactNode;
}

interface SidebarStorageState {
  collapsed: boolean;
}

function isSidebarStorageState(value: unknown): value is SidebarStorageState {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>).collapsed === 'boolean'
  );
}

function isNavItemActive(item: ShellNavItem, currentPath: string): boolean {
  if (item.exact) {
    return currentPath === item.href;
  }
  if (item.href === '/') {
    return currentPath === '/';
  }
  return currentPath === item.href || currentPath.startsWith(`${item.href}/`);
}

interface NavListProps {
  navGroups: readonly ShellNavGroup[];
  currentPath: string;
  collapsed: boolean;
  LinkComponent: React.ComponentType<RouterLinkProps>;
  navLabel: string;
  onItemSelect?: () => void;
}

function ShellNavList({
  navGroups,
  currentPath,
  collapsed,
  LinkComponent,
  navLabel,
  onItemSelect,
}: NavListProps) {
  return (
    <nav aria-label={navLabel} className="flex-1 overflow-y-auto px-2 py-3">
      <div className="flex flex-col gap-4">
        {navGroups.map((group) => (
          <div key={group.id} className="flex flex-col gap-1">
            {group.label && !collapsed ? (
              <div className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-fg-faint">
                {group.label}
              </div>
            ) : null}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const active = isNavItemActive(item, currentPath);
                const itemClasses = cn(
                  'flex min-h-9 items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  collapsed && 'justify-center px-2',
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-fg-muted hover:bg-panel-2 hover:text-fg',
                  item.disabled && 'pointer-events-none cursor-not-allowed opacity-50',
                );

                return (
                  <li key={item.id}>
                    {item.disabled ? (
                      <span aria-disabled="true" className={itemClasses}>
                        {item.icon ? (
                          <span aria-hidden="true" className="shrink-0">
                            {item.icon}
                          </span>
                        ) : collapsed ? (
                          <span aria-hidden="true">{item.label.slice(0, 1).toUpperCase()}</span>
                        ) : null}
                        {collapsed ? (
                          <span className="sr-only">{item.label}</span>
                        ) : (
                          <span className="truncate">{item.label}</span>
                        )}
                        {!collapsed && item.badge ? (
                          <span className="ml-auto shrink-0">{item.badge}</span>
                        ) : null}
                      </span>
                    ) : (
                      <LinkComponent
                        to={item.href}
                        aria-current={active ? 'page' : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        title={collapsed ? item.label : undefined}
                        onClick={onItemSelect}
                        className={itemClasses}
                      >
                        {item.icon ? (
                          <span aria-hidden="true" className="shrink-0">
                            {item.icon}
                          </span>
                        ) : collapsed ? (
                          <span aria-hidden="true">{item.label.slice(0, 1).toUpperCase()}</span>
                        ) : null}
                        {!collapsed ? <span className="truncate">{item.label}</span> : null}
                        {!collapsed && item.badge ? (
                          <span className="ml-auto shrink-0">{item.badge}</span>
                        ) : null}
                      </LinkComponent>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

/**
 * Responsive enterprise application shell featuring a leading skip link, optional top banner,
 * collapsible persisted desktop sidebar, mobile slide-over navigation drawer, and main landmark.
 */
export function AppShell({
  navGroups,
  activePath,
  sidebarHeader,
  sidebarFooter,
  topBarActions,
  banner,
  collapsed,
  defaultCollapsed = false,
  storageKey = DEFAULT_SIDEBAR_STORAGE_KEY,
  onCollapsedChange,
  onSearchTrigger,
  mainId = 'main-content',
  className,
  children,
}: AppShellProps) {
  const { messages, router } = useHope();
  const routerPathname = router.usePathname();
  const currentPath = activePath ?? routerPathname;
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const [storedState, setStoredState] = useStorageState<SidebarStorageState>(
    storageKey,
    { collapsed: defaultCollapsed },
    { validate: isSidebarStorageState },
  );

  const isControlled = collapsed !== undefined;
  const [isCollapsed, setIsCollapsed] = useControllableState<boolean>({
    value: isControlled ? collapsed : storedState.collapsed,
    defaultValue: defaultCollapsed,
    onChange: (next) => {
      if (!isControlled) {
        setStoredState({ collapsed: next });
      }
      onCollapsedChange?.(next);
    },
  });

  const handleToggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  return (
    <div className={cn('flex min-h-screen flex-col bg-canvas text-fg', className)}>
      <SkipLink targetId={mainId} />
      {banner ? <div className="w-full shrink-0">{banner}</div> : null}
      <div className="flex min-h-0 flex-1">
        {!isMobile ? (
          <aside
            data-collapsed={isCollapsed ? 'true' : 'false'}
            className={cn(
              'flex shrink-0 flex-col border-r border-line bg-panel transition-[width] duration-150',
              isCollapsed ? 'w-16' : 'w-64',
            )}
          >
            <div className="flex min-h-14 items-center justify-between gap-2 border-b border-line px-3">
              {!isCollapsed && sidebarHeader ? (
                <div className="min-w-0 flex-1">{sidebarHeader}</div>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleToggleCollapse}
                aria-label={
                  isCollapsed ? messages.shell.expandSidebar : messages.shell.collapseSidebar
                }
                aria-expanded={!isCollapsed}
                className="shrink-0"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            <ShellNavList
              navGroups={navGroups}
              currentPath={currentPath}
              collapsed={isCollapsed}
              LinkComponent={router.Link}
              navLabel={messages.shell.navigation}
            />
            {sidebarFooter ? <div className="border-t border-line p-3">{sidebarFooter}</div> : null}
          </aside>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-(--token-z-sticky) flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-panel px-4">
            <div className="flex min-w-0 items-center gap-2">
              {isMobile ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={messages.shell.openMenu}
                  aria-expanded={mobileMenuOpen}
                  onClick={() => setMobileMenuOpen(true)}
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
              {onSearchTrigger ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onSearchTrigger}
                  aria-label={messages.shell.searchTrigger}
                  className="gap-2 text-fg-muted"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{messages.shell.searchTrigger}</span>
                </Button>
              ) : null}
            </div>
            {topBarActions ? (
              <div className="flex shrink-0 items-center gap-2">{topBarActions}</div>
            ) : null}
          </header>

          <main id={mainId} tabIndex={-1} className="min-w-0 flex-1 p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>

      {isMobile ? (
        <Drawer open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <DrawerContent
            side="left"
            title={messages.shell.navigation}
            closeLabel={messages.shell.closeMenu}
          >
            {sidebarHeader ? (
              <div className="mb-3 border-b border-line pb-3">{sidebarHeader}</div>
            ) : null}
            <ShellNavList
              navGroups={navGroups}
              currentPath={currentPath}
              collapsed={false}
              LinkComponent={router.Link}
              navLabel={messages.shell.navigation}
              onItemSelect={() => setMobileMenuOpen(false)}
            />
            {sidebarFooter ? (
              <div className="mt-auto border-t border-line pt-3">{sidebarFooter}</div>
            ) : null}
          </DrawerContent>
        </Drawer>
      ) : null}
    </div>
  );
}
AppShell.displayName = 'AppShell';
