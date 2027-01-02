'use client';
// SPDX-License-Identifier: MIT

import { useHope } from '@hopeui/ui/provider';
import { cn } from '@hopeui/ui/utils';
import * as React from 'react';

/** Individual link entry rendered inside a {@link SiteFooterColumn} or legal link bar. */
export interface SiteFooterLink {
  /** Destination route or URL passed to the active router link component. */
  href: string;
  /** Visible link label. */
  label: React.ReactNode;
  /** Opens the link in a safe new browsing context when true. */
  external?: boolean;
}

/** Named column of navigation links displayed in {@link SiteFooter}. */
export interface SiteFooterColumn {
  /** Stable unique identifier for the footer column. */
  id: string;
  /** Heading label rendered above the column links. */
  title: React.ReactNode;
  /** Ordered list of links in this column. */
  links: readonly SiteFooterLink[];
}

/** Props for the marketing {@link SiteFooter} block. */
export interface SiteFooterProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** Multi-column navigation groups rendered inside the footer `<nav>` landmark. */
  columns: readonly SiteFooterColumn[];
  /** Optional brand mark or summary rendered alongside the link columns. */
  brand?: React.ReactNode;
  /** Optional copyright statement displayed in the bottom bar. */
  copyright?: React.ReactNode;
  /** Optional legal links (such as Privacy or Terms) displayed in the bottom bar. */
  legalLinks?: readonly SiteFooterLink[];
  /** Optional bottom control slot (for example theme and locale switchers). */
  controls?: React.ReactNode;
  /** Accessible label for the footer `<nav>` landmark. Defaults to `messages.marketing.footerNav`. */
  navLabel?: string;
}

/** Multi-column marketing footer with semantic navigation landmark, legal links, and switcher slot. */
export const SiteFooter = React.forwardRef<HTMLElement, SiteFooterProps>(function SiteFooter(
  { columns, brand, copyright, legalLinks, controls, navLabel, className, ...props },
  ref,
) {
  const { messages, router } = useHope();
  const baseId = React.useId();
  const Link = router.Link;
  const resolvedNavLabel = navLabel ?? messages.marketing.footerNav;

  const columnGridClass =
    columns.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns.length === 3
        ? 'grid-cols-2 sm:grid-cols-3'
        : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

  const renderLink = (link: SiteFooterLink) => {
    const externalProps = link.external
      ? { target: '_blank', rel: 'noopener noreferrer' }
      : undefined;

    return (
      <Link
        to={link.href}
        className="rounded-sm text-sm text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        {...externalProps}
      >
        {link.label}
      </Link>
    );
  };

  return (
    <footer
      ref={ref}
      className={cn('w-full border-t border-line bg-panel text-fg', className)}
      {...props}
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {brand ? <div className="lg:col-span-4">{brand}</div> : null}

          <nav
            aria-label={resolvedNavLabel}
            className={cn(brand ? 'lg:col-span-8' : 'lg:col-span-12')}
          >
            <div className={cn('grid gap-8', columnGridClass)}>
              {columns.map((column) => {
                const headingId = `${baseId}-col-${column.id}`;
                return (
                  <div key={column.id} className="flex flex-col gap-3">
                    <p id={headingId} className="text-sm font-semibold text-fg">
                      {column.title}
                    </p>
                    <ul aria-labelledby={headingId} className="flex flex-col gap-2">
                      {column.links.map((link) => (
                        <li key={link.href}>{renderLink(link)}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </nav>
        </div>

        {copyright || (legalLinks && legalLinks.length > 0) || controls ? (
          <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-fg-muted">
              {copyright ? <div>{copyright}</div> : null}
              {legalLinks && legalLinks.length > 0 ? (
                <ul className="flex flex-wrap items-center gap-4">
                  {legalLinks.map((link) => (
                    <li key={link.href}>{renderLink(link)}</li>
                  ))}
                </ul>
              ) : null}
            </div>
            {controls ? <div className="flex flex-wrap items-center gap-2">{controls}</div> : null}
          </div>
        ) : null}
      </div>
    </footer>
  );
});
SiteFooter.displayName = 'SiteFooter';
