// SPDX-License-Identifier: MIT

import { zhCN } from '@hopeui/locales';
import { HopeProvider, type RouterAdapter, type RouterLinkProps } from '@hopeui/ui/provider';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { DocsLayout, Prose, TocNav } from '../entries/docs.js';

interface ObserverRecord {
  callback: IntersectionObserverCallback;
  observed: Set<Element>;
  disconnected: boolean;
}

function installIntersectionObserverMock() {
  const records: ObserverRecord[] = [];
  class MockIntersectionObserver implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin = '0px';
    readonly scrollMargin = '0px';
    readonly thresholds = [0];
    private record: ObserverRecord;

    constructor(callback: IntersectionObserverCallback) {
      this.record = { callback, observed: new Set<Element>(), disconnected: false };
      records.push(this.record);
    }

    observe(target: Element): void {
      this.record.observed.add(target);
    }

    unobserve(target: Element): void {
      this.record.observed.delete(target);
    }

    disconnect(): void {
      this.record.disconnected = true;
      this.record.observed.clear();
    }

    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }

  Object.defineProperty(globalThis, 'IntersectionObserver', {
    value: MockIntersectionObserver,
    configurable: true,
    writable: true,
  });

  function emit(target: Element, isIntersecting: boolean) {
    for (const record of records) {
      if (!record.disconnected && record.observed.has(target)) {
        const entry = {
          target,
          isIntersecting,
          intersectionRatio: isIntersecting ? 1 : 0,
        } as IntersectionObserverEntry;
        record.callback([entry], {} as IntersectionObserver);
      }
    }
  }

  return { records, emit };
}

function createMatchMediaMock(matcher: (query: string) => boolean) {
  return vi.fn().mockImplementation((query: string): MediaQueryList => ({
    matches: matcher(query),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  }));
}

function createCustomRouter(): { router: RouterAdapter; visited: string[] } {
  const visited: string[] = [];
  const CustomLink = React.forwardRef<HTMLAnchorElement, RouterLinkProps>(function CustomLink(
    { to, replace: _replace, onClick, children, ...props },
    ref,
  ) {
    return (
      <a
        ref={ref}
        href={to}
        data-router-link="custom"
        onClick={(event) => {
          event.preventDefault();
          visited.push(to);
          onClick?.(event);
        }}
        {...props}
      >
        {children}
      </a>
    );
  });

  return {
    visited,
    router: {
      Link: CustomLink,
      usePathname: () => '/docs/getting-started',
      useNavigate: () => (to) => {
        visited.push(to);
      },
    },
  };
}

const originalIntersectionObserver = globalThis.IntersectionObserver;
const originalMatchMedia = window.matchMedia;
const originalScrollTo = window.scrollTo;

afterEach(() => {
  Object.defineProperty(globalThis, 'IntersectionObserver', {
    value: originalIntersectionObserver,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'matchMedia', {
    value: originalMatchMedia,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'scrollTo', {
    value: originalScrollTo,
    configurable: true,
    writable: true,
  });
});

describe('Prose', () => {
  it('renders semantic typography elements with token classes, focus rings, and zero hardcoded colors', async () => {
    const { container } = render(
      <Prose data-testid="prose">
        <h1>Documentation Guide</h1>
        <p>
          Read the <a href="/tokens">token guide</a> and use <code>@hopeui/tokens</code>.
        </p>
        <h2>Table Example</h2>
        <blockquote>Always rely on semantic variables.</blockquote>
        <ul>
          <li>First item</li>
        </ul>
        <ol>
          <li>Step one</li>
        </ol>
        <pre>
          <code>pnpm add @hopeui/shell</code>
        </pre>
        <table>
          <thead>
            <tr>
              <th>Token</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>bg-panel</td>
              <td>Surface</td>
            </tr>
          </tbody>
        </table>
        <hr />
      </Prose>,
    );

    const prose = screen.getByTestId('prose');
    expect(prose).toHaveAttribute('data-prose-size', 'base');
    expect(prose.className).toContain('[&_a]:focus-visible:ring-2');
    expect(prose.className).toContain('[&_a]:focus-visible:ring-primary');
    expect(prose.className).not.toMatch(/#[0-9a-f]{3,6}/i);
    expect(prose.className).not.toMatch(/rgb\(/i);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports sm and lg typography scale variants', () => {
    const { rerender } = render(
      <Prose size="sm" data-testid="prose">
        <p>Compact copy</p>
      </Prose>,
    );
    expect(screen.getByTestId('prose')).toHaveAttribute('data-prose-size', 'sm');
    expect(screen.getByTestId('prose').className).toContain('text-sm');

    rerender(
      <Prose size="lg" data-testid="prose">
        <p>Large copy</p>
      </Prose>,
    );
    expect(screen.getByTestId('prose')).toHaveAttribute('data-prose-size', 'lg');
    expect(screen.getByTestId('prose').className).toContain('text-lg');
  });
});

describe('TocNav', () => {
  const tocItems = [
    { id: 'overview', title: 'Overview', depth: 2 as const },
    { id: 'installation', title: 'Installation', depth: 2 as const },
    { id: 'pnpm-setup', title: 'pnpm Setup', depth: 3 as const },
  ];

  it('tracks active headings with IntersectionObserver, sets aria-current="location", and passes axe', async () => {
    const io = installIntersectionObserverMock();

    const { container, unmount } = render(
      <HopeProvider>
        <div>
          <h2 id="overview">Overview</h2>
          <h2 id="installation">Installation</h2>
          <h3 id="pnpm-setup">pnpm Setup</h3>
          <TocNav items={tocItems} />
        </div>
      </HopeProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'On this page' });
    const overviewLink = within(nav).getByRole('link', { name: 'Overview' });
    const installLink = within(nav).getByRole('link', { name: 'Installation' });
    const pnpmLink = within(nav).getByRole('link', { name: 'pnpm Setup' });

    // Single shared IntersectionObserver observes all 3 headings (O(1) observers)
    expect(io.records).toHaveLength(1);
    expect(io.records[0]?.observed.size).toBe(3);

    expect(overviewLink).toHaveAttribute('aria-current', 'location');
    expect(installLink).not.toHaveAttribute('aria-current');
    expect(pnpmLink.className).toContain('pl-6');

    const installHeading = document.getElementById('installation');
    expect(installHeading).not.toBeNull();
    act(() => {
      io.emit(installHeading as Element, true);
    });

    expect(installLink).toHaveAttribute('aria-current', 'location');
    expect(overviewLink).not.toHaveAttribute('aria-current');

    const pnpmHeading = document.getElementById('pnpm-setup');
    act(() => {
      io.emit(pnpmHeading as Element, true);
      io.emit(installHeading as Element, false);
    });
    expect(pnpmLink).toHaveAttribute('aria-current', 'location');

    // Scroll-up fallback: when all headings leave band, picks closest heading above viewport threshold
    const overviewHeading = document.getElementById('overview')!;
    vi.spyOn(overviewHeading, 'getBoundingClientRect').mockReturnValue({
      top: -120,
      bottom: -80,
      left: 0,
      right: 100,
      width: 100,
      height: 40,
      x: 0,
      y: -120,
      toJSON: () => ({}),
    });
    vi.spyOn(installHeading!, 'getBoundingClientRect').mockReturnValue({
      top: 40,
      bottom: 80,
      left: 0,
      right: 100,
      width: 100,
      height: 40,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    });
    vi.spyOn(pnpmHeading!, 'getBoundingClientRect').mockReturnValue({
      top: 400,
      bottom: 440,
      left: 0,
      right: 100,
      width: 100,
      height: 40,
      x: 0,
      y: 400,
      toJSON: () => ({}),
    });
    act(() => {
      io.emit(pnpmHeading as Element, false);
    });
    expect(installLink).toHaveAttribute('aria-current', 'location');

    fireEvent.click(overviewLink);
    expect(overviewLink).toHaveAttribute('aria-current', 'location');

    expect(await axe(container)).toHaveNoViolations();
    unmount();
  });

  it('invokes scrollTo and onBackToTop respecting prefers-reduced-motion', () => {
    const scrollToSpy = vi.fn();
    Object.defineProperty(window, 'scrollTo', {
      value: scrollToSpy,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'matchMedia', {
      value: createMatchMediaMock((query) => query.includes('prefers-reduced-motion')),
      configurable: true,
      writable: true,
    });

    const onBackToTop = vi.fn();
    render(<TocNav items={tocItems} onBackToTop={onBackToTop} />);

    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    expect(onBackToTop).toHaveBeenCalledTimes(1);
  });

  it('supports controlled activeId, hiding heading/backToTop, and returns null when empty', () => {
    const { rerender, container } = render(
      <TocNav items={tocItems} activeId="pnpm-setup" heading={null} showBackToTop={false} />,
    );

    expect(screen.getByRole('link', { name: 'pnpm Setup' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();

    rerender(<TocNav items={[]} />);
    expect(container.firstChild).toBeNull();
  });
});

describe('DocsLayout', () => {
  const sidebarItems = [
    {
      id: 'group-start',
      label: 'Getting Started',
      items: [
        { id: 'intro', label: 'Introduction', href: '/docs/intro' },
        { id: 'install', label: 'Installation', href: '/docs/getting-started' },
      ],
    },
    { id: 'tokens', label: 'Tokens', href: '/docs/tokens' },
  ];

  const breadcrumbs = [
    { label: 'Docs', href: '/docs' },
    { label: 'Installation', current: true },
  ];

  const toc = [
    { id: 'setup', title: 'Setup', depth: 2 as const },
    { id: 'verify', title: 'Verify', depth: 3 as const },
  ];

  it('renders desktop sidebar, breadcrumbs, Prose main landmark, edit link, pagination, TocNav, and passes axe', async () => {
    const { router } = createCustomRouter();
    const { container } = render(
      <HopeProvider router={router}>
        <DocsLayout
          sidebarItems={sidebarItems}
          activePath="/docs/getting-started"
          breadcrumbs={breadcrumbs}
          toc={toc}
          prevPage={{ href: '/docs/intro', title: 'Introduction' }}
          nextPage={{ href: '/docs/tokens', title: 'Tokens' }}
          editUrl="https://github.com/hopeaistudio/hopeui/edit/main/docs/install.mdx"
        >
          <h1>Installation</h1>
          <h2 id="setup">Setup</h2>
          <p>Install packages with pnpm.</p>
          <h3 id="verify">Verify</h3>
          <p>Run tests.</p>
        </DocsLayout>
      </HopeProvider>,
    );

    const sidebarNav = screen.getByRole('navigation', { name: 'Documentation navigation' });
    expect(within(sidebarNav).getByRole('link', { name: 'Installation' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(within(main).getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();

    const editLink = within(main).getByRole('link', { name: 'Edit this page' });
    expect(editLink).toHaveAttribute('target', '_blank');
    expect(editLink).toHaveAttribute('rel', 'noopener noreferrer');

    const pageNav = within(main).getByRole('navigation', { name: 'Article pagination' });
    expect(within(pageNav).getByRole('link', { name: /Previous page/ })).toHaveAttribute(
      'href',
      '/docs/intro',
    );
    expect(within(pageNav).getByRole('link', { name: /Next page/ })).toHaveAttribute(
      'href',
      '/docs/tokens',
    );

    expect(screen.getByRole('navigation', { name: 'On this page' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens and closes mobile sidebar Drawer on narrow screens and supports internal editUrl and next-only pagination', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: createMatchMediaMock((query) => query.includes('max-width')),
      configurable: true,
      writable: true,
    });
    const onOpenChange = vi.fn();
    const { router } = createCustomRouter();

    render(
      <HopeProvider router={router}>
        <DocsLayout
          sidebarItems={sidebarItems}
          activePath="/docs/intro"
          nextPage={{ href: '/docs/getting-started', title: 'Installation' }}
          editUrl="/admin/edit/intro"
          onMobileSidebarOpenChange={onOpenChange}
        >
          <h1>Introduction</h1>
          <p>Welcome.</p>
        </DocsLayout>
      </HopeProvider>,
    );

    const openBtn = screen.getByRole('button', { name: 'Open documentation menu' });
    fireEvent.click(openBtn);
    expect(onOpenChange).toHaveBeenCalledWith(true);

    const drawerNav = await screen.findByRole('navigation', { name: 'Documentation navigation' });
    expect(screen.getByRole('button', { name: 'Close documentation menu' })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    fireEvent.click(within(drawerNav).getByRole('link', { name: 'Tokens' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Close documentation menu' })).toBeNull();
    });

    const internalEdit = screen.getByRole('link', { name: 'Edit this page' });
    expect(internalEdit).toHaveAttribute('href', '/admin/edit/intro');
    expect(internalEdit).not.toHaveAttribute('target');
  });

  it('uses localized docs messages when zhCN dictionary is provided', () => {
    render(
      <HopeProvider locale="zh-CN" messages={zhCN}>
        <DocsLayout
          sidebarItems={sidebarItems}
          activePath="/docs/intro"
          toc={toc}
          prevPage={{ href: '/docs', title: 'Home' }}
          nextPage={{ href: '/docs/tokens', title: 'Tokens' }}
          editUrl="/edit"
        >
          <h1>Intro</h1>
        </DocsLayout>
      </HopeProvider>,
    );

    expect(screen.getByRole('navigation', { name: zhCN.docs.sidebarNav })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: zhCN.docs.pageNavigation })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: zhCN.docs.onThisPage })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: zhCN.docs.editPage })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhCN.docs.backToTop })).toBeInTheDocument();
  });

  it('omits dangerous editUrl schemes and supports custom mainId', () => {
    const { rerender } = render(
      <DocsLayout
        sidebarItems={sidebarItems}
        activePath="/docs/intro"
        editUrl="javascript:alert(1)"
        mainId="docs-article-main"
      >
        <h1>Intro</h1>
      </DocsLayout>,
    );

    expect(screen.getByRole('main')).toHaveAttribute('id', 'docs-article-main');
    expect(screen.queryByRole('link', { name: 'Edit this page' })).not.toBeInTheDocument();

    rerender(
      <DocsLayout
        sidebarItems={sidebarItems}
        activePath="/docs/intro"
        editUrl="data:text/html,<script>1</script>"
      >
        <h1>Intro</h1>
      </DocsLayout>,
    );
    expect(screen.queryByRole('link', { name: 'Edit this page' })).not.toBeInTheDocument();
  });
});

describe('Docs blocks deterministic SSR', () => {
  it('produces identical deterministic HTML across repeated renderToString calls', () => {
    const renderDocs = () =>
      renderToString(
        <DocsLayout
          sidebarItems={[{ id: 'intro', label: 'Intro', href: '/docs/intro' }]}
          activePath="/docs/intro"
          breadcrumbs={[
            { label: 'Docs', href: '/docs' },
            { label: 'Intro', current: true },
          ]}
          toc={[{ id: 'overview', title: 'Overview', depth: 2 }]}
          prevPage={{ href: '/docs', title: 'Home' }}
          nextPage={{ href: '/docs/api', title: 'API' }}
          editUrl="https://github.com/hopeaistudio/hopeui/edit/main/docs/intro.mdx"
        >
          <h1>Intro</h1>
          <h2 id="overview">Overview</h2>
          <p>Deterministic docs SSR output.</p>
        </DocsLayout>,
      );

    const first = renderDocs();
    const second = renderDocs();
    expect(first).toBe(second);
    expect(first).toContain('id="main-content"');
    expect(first).toContain('Deterministic docs SSR output.');
    expect(first).toContain('aria-current="location"');
  });
});
