'use client';
// SPDX-License-Identifier: MIT

import {
  Card,
  CardContent,
  CardHeader,
  Heading,
  LocaleSwitcher,
  SkipLink,
  Text,
  ThemeSwitcher,
  cn,
  type LocaleOption,
} from '@hopeui/ui';
import * as React from 'react';

/** Props for the centered {@link AuthShell} authentication container. */
export interface AuthShellProps {
  /** Primary page heading rendered inside an `<h1>`. */
  title: React.ReactNode;
  /** Optional supporting subtitle displayed beneath the heading. */
  subtitle?: React.ReactNode;
  /** Optional brand mark or logo rendered above the authentication card. */
  brand?: React.ReactNode;
  /** Optional top banner slot rendered above the authentication header. */
  banner?: React.ReactNode;
  /** Optional footer slot rendered beneath the authentication card. */
  footer?: React.ReactNode;
  /** Displays a {@link ThemeSwitcher} in the top-right utility bar when true. */
  showThemeSwitcher?: boolean;
  /** Displays a {@link LocaleSwitcher} in the top-right utility bar when true and `locales` / `onLocaleChange` are provided. */
  showLocaleSwitcher?: boolean;
  /** Available locales passed to {@link LocaleSwitcher} when `showLocaleSwitcher` is true. */
  locales?: readonly LocaleOption[];
  /** Currently selected locale code passed to {@link LocaleSwitcher}. */
  locale?: string;
  /** Callback invoked when the user chooses a locale in {@link LocaleSwitcher}. */
  onLocaleChange?: (code: string) => void;
  /** Maximum card column width. Defaults to `'sm'`. */
  maxWidth?: 'sm' | 'md';
  /** Main landmark identifier targeted by the leading skip link. Defaults to `main-content`. */
  mainId?: string;
  /** Additional CSS classes merged onto the outer shell wrapper. */
  className?: string;
  /** Authentication form content rendered inside the card body. */
  children: React.ReactNode;
}

/**
 * Centered authentication shell suitable for sign-in, multi-factor verification, and SSO pages,
 * providing a skip link, optional top theme/locale switchers, brand header, card surface, and footer.
 */
export function AuthShell({
  title,
  subtitle,
  brand,
  banner,
  footer,
  showThemeSwitcher = false,
  showLocaleSwitcher = false,
  locales,
  locale,
  onLocaleChange,
  maxWidth = 'sm',
  mainId = 'main-content',
  className,
  children,
}: AuthShellProps) {
  const showLocale = showLocaleSwitcher && Boolean(locales && locales.length > 0 && onLocaleChange);
  const showUtilityBar = showThemeSwitcher || showLocale;

  return (
    <div className={cn('flex min-h-screen flex-col bg-canvas text-fg', className)}>
      <SkipLink targetId={mainId} />
      {banner ? <div className="w-full shrink-0">{banner}</div> : null}
      {showUtilityBar ? (
        <header className="flex items-center justify-end gap-2 px-4 py-3 sm:px-6">
          {showLocale && locales && onLocaleChange ? (
            <LocaleSwitcher locales={locales} value={locale} onValueChange={onLocaleChange} />
          ) : null}
          {showThemeSwitcher ? <ThemeSwitcher /> : null}
        </header>
      ) : null}

      <main
        id={mainId}
        tabIndex={-1}
        className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6"
      >
        <div
          className={cn('flex w-full flex-col gap-6', maxWidth === 'md' ? 'max-w-md' : 'max-w-sm')}
        >
          {brand ? <div className="flex justify-center">{brand}</div> : null}
          <Card>
            <CardHeader>
              <Heading level={1} size="xl">
                {title}
              </Heading>
              {subtitle ? (
                <Text tone="muted" size="sm">
                  {subtitle}
                </Text>
              ) : null}
            </CardHeader>
            <CardContent>{children}</CardContent>
          </Card>
          {footer ? <footer className="text-center text-sm text-fg-muted">{footer}</footer> : null}
        </div>
      </main>
    </div>
  );
}
AuthShell.displayName = 'AuthShell';
