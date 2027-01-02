'use client';
// SPDX-License-Identifier: MIT

import { useControllableState } from '@hopeui/hooks/use-controllable-state';
import { useMediaQuery } from '@hopeui/hooks/use-media-query';
import { Button } from '@hopeui/ui/button';
import { Drawer, DrawerContent } from '@hopeui/ui/drawer';
import { useHope } from '@hopeui/ui/provider';
import { cn } from '@hopeui/ui/utils';
import { Menu } from 'lucide-react';
import * as React from 'react';

/** Navigation link entry displayed in {@link SiteHeader}. */
export interface SiteHeaderNavItem {
  /** Destination route or URL passed to the active router link component. */
  href: string;
  /** Visible navigation label. */
  label: React.ReactNode;
  /** Explicitly marks this link as the currently active page (`aria-current="page"`). */
  current?: boolean;
  /** Opens the link in a safe new browsing context when true. */
  external?: boolean;
}

/** Props for the responsive marketing {@link SiteHeader} block. */
export interface SiteHeaderProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** Brand mark or logo rendered on the leading edge of the header. */
  brand: React.ReactNode;
  /** Optional destination URL wrapping the brand in a router link. */
  brandHref?: string;
  /** Optional accessible label for the brand link; falls back to `messages.marketing.homeLink`. */
  brandLabel?: string;
  /** Top-level navigation links rendered horizontally on desktop and inside a drawer on mobile. */
  navItems: readonly SiteHeaderNavItem[];
  /** Optional active pathname matched against item `href` values when `current` is omitted. */
  activePath?: string;
  /** Optional trailing action slot (for example sign-in buttons or theme switchers). */
  actions?: React.ReactNode;
  /** Keeps the header pinned to the top of the viewport on scroll. Defaults to `true`. */
  sticky?: boolean;
  /** Accessible name for the primary `<nav>` landmark. Defaults to `messages.marketing.primaryNav`. */
  navLabel?: string;
  /** Controlled open state of the mobile navigation drawer. */
  mobileMenuOpen?: boolean;
  /** Callback invoked when the mobile navigation drawer opens or closes. */
  onMobileMenuOpenChange?: (open: boolean) => void;
  /** Accessible heading displayed inside the mobile drawer. Defaults to `messages.marketing.mobileNav`. */
  mobileMenuTitle?: string;
}

/** Responsive marketing header with desktop router navigation and a mobile slide-over drawer. */
export const SiteHeader = React.forwardRef<HTMLElement, SiteHeaderProps>(function SiteHeader(
  {
    brand,
    brandHref,
    brandLabel,
    navItems,
    activePath,
    actions,
    sticky = true,
    navLabel,
    mobileMenuOpen,
    onMobileMenuOpenChange,
    mobileMenuTitle,
    className,
    ...props
  },
  ref,
) {
  const { messages, router } = useHope();
  const isMobile = useMediaQuery('(max-width: 1023px)', false);
  const [drawerOpen, setDrawerOpen] = useControllableState<boolean>({
    value: mobileMenuOpen,
    defaultValue: false,
    onChange: onMobileMenuOpenChange,
  });

  const Link = router.Link;
  const resolvedNavLabel = navLabel ?? messages.marketing.primaryNav;
  const resolvedMobileTitle = mobileMenuTitle ?? messages.marketing.mobileNav;
  const resolvedBrandAriaLabel =
    brandLabel ??
    (typeof brand === 'string'
      ? `${brand} - ${messages.marketing.homeLink}`
      : messages.marketing.homeLink);

  const renderNavLink = (item: SiteHeaderNavItem, mobile: boolean) => {
    const isCurrent = item.current ?? (activePath !== undefined && activePath === item.href);
    const externalProps = item.external
      ? { target: '_blank', rel: 'noopener noreferrer' }
      : undefined;

    return (
      <Link
        key={item.href}
        to={item.href}
        aria-current={isCurrent ? 'page' : undefined}
        onClick={mobile ? () => setDrawerOpen(false) : undefined}
        className={cn(
          'inline-flex items-center rounded-sm text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          mobile ? 'w-full px-3 py-2' : 'px-3 py-1.5',
          isCurrent
            ? mobile
              ? 'border-l-2 border-primary bg-panel-2 font-semibold text-primary-text'
              : 'border-b-2 border-primary font-semibold text-fg'
            : 'text-fg-muted hover:bg-panel-2 hover:text-fg',
        )}
        {...externalProps}
      >
        {item.label}
      </Link>
    );
  };

  return (
    <header
      ref={ref}
      className={cn(
        'w-full border-b border-line bg-panel text-fg',
        sticky && 'sticky top-0 z-(--token-z-sticky) bg-panel/95 backdrop-blur-xs',
        className,
      )}
      {...props}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex shrink-0 items-center">
          {brandHref ? (
            <Link
              to={brandHref}
              aria-label={resolvedBrandAriaLabel}
              className="inline-flex items-center gap-2 rounded-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {brand}
            </Link>
          ) : (
            <div className="inline-flex items-center gap-2 text-fg">{brand}</div>
          )}
        </div>

        {!isMobile ? (
          <nav aria-label={resolvedNavLabel} className="hidden items-center gap-1 lg:flex">
            <ul className="flex items-center gap-1">
              {navItems.map((item) => (
                <li key={item.href}>{renderNavLink(item, false)}</li>
              ))}
            </ul>
          </nav>
        ) : null}

        <div className="flex items-center gap-2">
          {actions && !isMobile && !drawerOpen ? (
            <div className="hidden items-center gap-2 lg:flex">{actions}</div>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={messages.marketing.openMenu}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className={cn(!isMobile && 'lg:hidden')}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent
          side="right"
          title={resolvedMobileTitle}
          closeLabel={messages.marketing.closeMenu}
        >
          <nav aria-label={messages.marketing.mobileNav} className="flex flex-col gap-1">
            <ul className="flex flex-col gap-1">
              {navItems.map((item) => (
                <li key={item.href}>{renderNavLink(item, true)}</li>
              ))}
            </ul>
          </nav>
          {actions ? (
            <div className="mt-6 flex flex-col gap-2 border-t border-line pt-4">{actions}</div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </header>
  );
});
SiteHeader.displayName = 'SiteHeader';
