// SPDX-License-Identifier: MIT
import { getThemeState, initTheme, type ThemeState } from '@hopeui/tokens';
import { HopeProvider, ToastProvider, Toaster, TooltipProvider } from '@hopeui/ui';
import { RootProvider } from 'fumadocs-ui/provider/react-router';
import * as React from 'react';
import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
} from 'react-router';
import './app.css';
import { StaticSearchDialog } from './components/static-search-dialog';
import { reactRouterAdapter } from './lib/router-adapter';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-accent="crimson"
      data-density="default"
      className="dark"
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <Meta />
        <Links />
      </head>
      <body className="flex min-h-screen flex-col bg-canvas text-fg antialiased">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  React.useEffect(() => {
    const syncDarkClass = (state: ThemeState) => {
      document.documentElement.classList.toggle('dark', state.theme === 'dark');
    };

    const initial = initTheme({ defaultTheme: 'dark', defaultAccent: 'crimson' });
    syncDarkClass(initial);

    const handleThemeChange = (event: Event) => {
      const custom = event as CustomEvent<ThemeState>;
      syncDarkClass(custom.detail ?? getThemeState());
    };

    window.addEventListener('hopeui:theme-change', handleThemeChange);
    return () => {
      window.removeEventListener('hopeui:theme-change', handleThemeChange);
    };
  }, []);

  return (
    <RootProvider
      theme={{ enabled: false }}
      search={{ enabled: true, SearchDialog: StaticSearchDialog }}
    >
      <HopeProvider router={reactRouterAdapter}>
        <TooltipProvider>
          <ToastProvider>
            <Outlet />
            <Toaster />
          </ToastProvider>
        </TooltipProvider>
      </HopeProvider>
    </RootProvider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  let title = 'Unexpected Error';
  let details = 'An unexpected error occurred while rendering this documentation page.';

  if (isRouteErrorResponse(error)) {
    title = error.status === 404 ? 'Page Not Found' : `Error ${error.status}`;
    details =
      error.status === 404
        ? 'The requested documentation page could not be found.'
        : error.statusText || details;
  } else if (error instanceof Error) {
    details = error.message;
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-16 text-fg">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-sm text-fg-muted">{details}</p>
      <div>
        <Link
          to="/docs"
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-on-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Back to Documentation
        </Link>
      </div>
    </main>
  );
}
