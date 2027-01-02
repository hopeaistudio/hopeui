// SPDX-License-Identifier: MIT
'use client';

import { HopeUIError, getWindow } from '@hopeui/core';
import { setDensity, type ThemeDensity, type ThemeOptions } from '@hopeui/tokens';
import * as React from 'react';
import { enUS, mergeMessages, type DeepPartial, type HopeMessages } from './i18n/messages.js';

/** Props accepted by a framework-agnostic link component provided via {@link RouterAdapter}. */
export interface RouterLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  replace?: boolean;
}

/** Minimal router adapter decoupling navigation components from any specific router library. */
export interface RouterAdapter {
  Link: React.ComponentType<RouterLinkProps>;
  usePathname: () => string;
  useNavigate: () => (to: string, options?: { replace?: boolean }) => void;
  useSearchParams?: () => [URLSearchParams, (next: URLSearchParams) => void];
}

/** Props for {@link HopeProvider} configuring theme, density, locale, router, and portals. */
export interface HopeProviderProps {
  theme?: ThemeOptions;
  density?: ThemeDensity;
  locale?: string;
  messages?: DeepPartial<HopeMessages>;
  router?: RouterAdapter;
  portalContainer?: HTMLElement | null;
  children: React.ReactNode;
}

/** Runtime context value returned by {@link useHope}. */
export interface HopeContextValue {
  locale: string;
  messages: HopeMessages;
  density?: ThemeDensity;
  theme?: ThemeOptions;
  router: RouterAdapter;
  portalContainer?: HTMLElement | null;
  hasProvider: boolean;
}

/** Options accepted by {@link useHope}. */
export interface UseHopeOptions {
  /** When true, throw `HUI-UI-PROVIDER-001` if called outside an enclosing `HopeProvider`. */
  strict?: boolean;
}

const NativeLink = React.forwardRef<HTMLAnchorElement, RouterLinkProps>(function NativeLink(
  { to, replace: _replace, children, ...props },
  ref,
) {
  return (
    <a ref={ref} href={to} {...props}>
      {children}
    </a>
  );
});
NativeLink.displayName = 'NativeLink';

function subscribeWindowPathname(onStoreChange: () => void): () => void {
  const win = getWindow();
  if (!win) {
    return () => undefined;
  }
  win.addEventListener('popstate', onStoreChange);
  return () => {
    win.removeEventListener('popstate', onStoreChange);
  };
}

function getWindowPathnameSnapshot(): string {
  return getWindow()?.location?.pathname ?? '/';
}

function getServerPathnameSnapshot(): string {
  return '/';
}

const defaultRouterAdapter: RouterAdapter = {
  Link: NativeLink,
  usePathname: () =>
    React.useSyncExternalStore(
      subscribeWindowPathname,
      getWindowPathnameSnapshot,
      getServerPathnameSnapshot,
    ),
  useNavigate: () => (to, options) => {
    const win = getWindow();
    if (!win) {
      return;
    }
    if (options?.replace) {
      win.location.replace(to);
    } else {
      win.location.assign(to);
    }
  },
};

const fallbackContext: HopeContextValue = {
  locale: 'en-US',
  messages: enUS,
  router: defaultRouterAdapter,
  hasProvider: false,
};

const HopeContext = React.createContext<HopeContextValue>(fallbackContext);

/**
 * Root configuration provider supplying locale messages, density synchronization,
 * router adaptation, and portal target mounting to HopeUI components.
 */
export function HopeProvider({
  theme,
  density,
  locale = 'en-US',
  messages,
  router = defaultRouterAdapter,
  portalContainer,
  children,
}: HopeProviderProps) {
  const mergedMessages = React.useMemo(() => mergeMessages(enUS, messages), [messages]);

  React.useEffect(() => {
    if (density) {
      setDensity(density, theme);
    }
  }, [density, theme]);

  const value = React.useMemo<HopeContextValue>(
    () => ({
      locale,
      messages: mergedMessages,
      density,
      theme,
      router,
      portalContainer,
      hasProvider: true,
    }),
    [locale, mergedMessages, density, theme, router, portalContainer],
  );

  return <HopeContext.Provider value={value}>{children}</HopeContext.Provider>;
}

/**
 * Read the enclosing {@link HopeProvider} configuration.
 * Outside a provider, returns English defaults and a native anchor router unless `strict: true`
 * is passed, in which case `HopeUIError` (`HUI-UI-PROVIDER-001`) is thrown.
 */
export function useHope(options?: UseHopeOptions): HopeContextValue {
  const ctx = React.useContext(HopeContext);
  if (options?.strict && !ctx.hasProvider) {
    throw new HopeUIError(
      'HUI-UI-PROVIDER-001',
      'useHope requires an enclosing HopeProvider when strict mode is enabled',
    );
  }
  return ctx;
}
