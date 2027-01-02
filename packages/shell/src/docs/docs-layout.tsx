'use client';
// SPDX-License-Identifier: MIT

import { useControllableState } from '@hopeui/hooks/use-controllable-state';
import { useMediaQuery } from '@hopeui/hooks/use-media-query';
import { Breadcrumb, type BreadcrumbItem } from '@hopeui/ui/breadcrumb';
import { Button } from '@hopeui/ui/button';
import { Drawer, DrawerContent } from '@hopeui/ui/drawer';
import { useHope } from '@hopeui/ui/provider';
import { SkipLink } from '@hopeui/ui/skip-link';
import { cn } from '@hopeui/ui/utils';
import { ChevronLeft, ChevronRight, Menu, Pencil } from 'lucide-react';
import * as React from 'react';
import { Prose, type ProseSize } from './prose.js';
import { TocNav, type TocNavItem } from './toc-nav.js';

/** Hierarchical sidebar navigation entry rendered inside {@link DocsLayout}. */
export interface DocsSidebarItem {
  /** Stable unique identifier for the item or section group. */
  id: string;
  /** Visible navigation link or group label. */
  label: React.ReactNode;
  /** Destination route or URL; omit for non-interactive section headings. */
  href?: string;
  /** Optional nested child navigation items. */
  items?: readonly DocsSidebarItem[];
}

/** Adjacent documentation page reference rendered in article pagination. */
export interface DocsPageLink {
  /** Destination route or URL for the adjacent page. */
  href: string;
  /** Visible title of the adjacent documentation page. */
  title: React.ReactNode;
}

/** Props for the three-column {@link DocsLayout} documentation page shell. */
export interface DocsLayoutProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Navigation tree rendered in the left sidebar and mobile drawer. */
  sidebarItems: readonly DocsSidebarItem[];
  /** Currently active document pathname highlighted with `aria-current="page"`. */
  activePath: string;
  /** Optional breadcrumb trail rendered above the article content. */
  breadcrumbs?: readonly BreadcrumbItem[];
  /** Optional right-rail table of contents entries passed to {@link TocNav}. */
  toc?: readonly TocNavItem[];
  /** Optional previous page link rendered in article pagination. */
  prevPage?: DocsPageLink;
  /** Optional next page link rendered in article pagination. */
  nextPage?: DocsPageLink;
  /** Optional URL for editing the current documentation page. */
  editUrl?: string;
  /** Typography scale forwarded to the inner {@link Prose} container. Defaults to `'base'`. */
  proseSize?: ProseSize;
  /** Optional header slot rendered above the three-column documentation frame. */
  header?: React.ReactNode;
  /** Optional footer slot rendered below the three-column documentation frame. */
  footer?: React.ReactNode;
  /** Controlled open state of the mobile documentation sidebar drawer. */
  mobileSidebarOpen?: boolean;
  /** Callback invoked when the mobile documentation sidebar drawer opens or closes. */
  onMobileSidebarOpenChange?: (open: boolean) => void;
  /** Main landmark element identifier targeted by the leading skip link. Defaults to `main-content`. */
  mainId?: string;
  /** Main documentation article content rendered inside `<main>`. */
  children: React.ReactNode;
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function sanitizeEditUrl(url?: string): string | null {
  if (!url) {
    return null;
  }
  let cleaned = '';
  for (let i = 0; i < url.length; i += 1) {
    const code = url.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += url[i];
    }
  }
  cleaned = cleaned.trim();
  if (cleaned.length === 0) {
    return null;
  }
  if (/^(?:javascript|data|vbscript):/i.test(cleaned)) {
    return null;
  }
  if (/^https?:\/\/[^\s]+$/i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return cleaned;
      }
    } catch {
      return null;
    }
  }
  if (/^(?:\/(?![/\\])|\.\.?\/)/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

/** Three-column responsive documentation layout with sidebar drawer, Prose body, pagination, and TOC. */
export const DocsLayout = React.forwardRef<HTMLDivElement, DocsLayoutProps>(function DocsLayout(
  {
    sidebarItems,
    activePath,
    breadcrumbs,
    toc,
    prevPage,
    nextPage,
    editUrl,
    proseSize = 'base',
    header,
    footer,
    mobileSidebarOpen,
    onMobileSidebarOpenChange,
    mainId = 'main-content',
    children,
    className,
    ...props
  },
  ref,
) {
  const { messages, router } = useHope();
  const isMobile = useMediaQuery('(max-width: 1023px)', false);
  const [sidebarOpen, setSidebarOpen] = useControllableState<boolean>({
    value: mobileSidebarOpen,
    defaultValue: false,
    onChange: onMobileSidebarOpenChange,
  });

  const Link = router.Link;
  const hasToc = Boolean(toc && toc.length > 0);
  const hasPagination = Boolean(prevPage || nextPage);
  const safeEditUrl = sanitizeEditUrl(editUrl);

  const renderSidebarTree = (
    items: readonly DocsSidebarItem[],
    onNavigate?: () => void,
    depth = 0,
  ): React.ReactNode => (
    <ul className={cn('flex flex-col gap-1', depth > 0 && 'mt-1 border-l border-line pl-3')}>
      {items.map((item) => {
        const isCurrent = item.href !== undefined && item.href === activePath;
        const hasChildren = Boolean(item.items && item.items.length > 0);

        return (
          <li key={item.id} className="flex flex-col">
            {item.href ? (
              <Link
                to={item.href}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={onNavigate}
                className={cn(
                  'block rounded-sm border-l-2 px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isCurrent
                    ? 'border-primary bg-panel-2 font-semibold text-primary-text'
                    : 'border-transparent text-fg-muted hover:bg-panel-2 hover:text-fg',
                )}
              >
                {item.label}
              </Link>
            ) : (
              <span className="px-3 py-1.5 text-xs font-semibold tracking-wide text-fg uppercase">
                {item.label}
              </span>
            )}
            {hasChildren && item.items
              ? renderSidebarTree(item.items, onNavigate, depth + 1)
              : null}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div
      ref={ref}
      className={cn('flex min-h-screen flex-col bg-canvas text-fg', className)}
      {...props}
    >
      <SkipLink targetId={mainId} />
      {header}

      <div
        className={cn('border-b border-line bg-panel px-4 py-2 sm:px-6', !isMobile && 'lg:hidden')}
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={messages.docs.openSidebar}
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen(true)}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
          <span>{messages.docs.openSidebar}</span>
        </Button>
      </div>

      <Drawer open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <DrawerContent
          side="left"
          title={messages.docs.sidebarNav}
          closeLabel={messages.docs.closeSidebar}
        >
          <nav aria-label={messages.docs.sidebarNav}>
            {renderSidebarTree(sidebarItems, () => setSidebarOpen(false))}
          </nav>
        </DrawerContent>
      </Drawer>

      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-8 px-4 sm:px-6 lg:px-8">
        {!isMobile && !sidebarOpen ? (
          <div className="hidden w-64 shrink-0 border-r border-line lg:block">
            <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto py-6 pr-4">
              <nav aria-label={messages.docs.sidebarNav}>{renderSidebarTree(sidebarItems)}</nav>
            </div>
          </div>
        ) : null}

        <main id={mainId} tabIndex={-1} className="min-w-0 flex-1 py-8 focus-visible:outline-none">
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <Breadcrumb items={breadcrumbs} className="mb-6" />
          ) : null}

          <Prose size={proseSize}>{children}</Prose>

          {safeEditUrl ? (
            <div className="mt-10 flex items-center justify-start border-t border-line pt-6">
              {isExternalUrl(safeEditUrl) ? (
                <a
                  href={safeEditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-fg-muted transition-colors hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{messages.docs.editPage}</span>
                </a>
              ) : (
                <Link
                  to={safeEditUrl}
                  className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-fg-muted transition-colors hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{messages.docs.editPage}</span>
                </Link>
              )}
            </div>
          ) : null}

          {hasPagination ? (
            <nav
              aria-label={messages.docs.pageNavigation}
              className="mt-8 grid grid-cols-1 gap-4 border-t border-line pt-6 sm:grid-cols-2"
            >
              {prevPage ? (
                <Link
                  to={prevPage.href}
                  className="group flex flex-col items-start gap-1 rounded-md border border-line bg-panel p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted">
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{messages.docs.previousPage}</span>
                  </span>
                  <span className="text-sm font-semibold text-fg group-hover:text-primary-text">
                    {prevPage.title}
                  </span>
                </Link>
              ) : null}

              {nextPage ? (
                <Link
                  to={nextPage.href}
                  className={cn(
                    'group flex flex-col items-end gap-1 rounded-md border border-line bg-panel p-4 text-right transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    !prevPage && 'sm:col-start-2',
                  )}
                >
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted">
                    <span>{messages.docs.nextPage}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-fg group-hover:text-primary-text">
                    {nextPage.title}
                  </span>
                </Link>
              ) : null}
            </nav>
          ) : null}
        </main>

        {hasToc && toc ? (
          <div className="hidden w-56 shrink-0 xl:block">
            <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto py-8 pl-4">
              <TocNav items={toc} />
            </div>
          </div>
        ) : null}
      </div>

      {footer}
    </div>
  );
});
DocsLayout.displayName = 'DocsLayout';
