// SPDX-License-Identifier: MIT

import { zhCN } from '@hopeui/locales';
import { Button } from '@hopeui/ui/button';
import { HopeProvider, type RouterAdapter, type RouterLinkProps } from '@hopeui/ui/provider';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  CtaBanner,
  FaqAccordion,
  FeatureGrid,
  HeroSection,
  PricingTable,
  SiteFooter,
  SiteHeader,
} from '../entries/marketing.js';

function createMatchMediaMock(matches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mock = vi.fn().mockImplementation((query: string): MediaQueryList => ({
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function') {
        listeners.add(listener as (event: MediaQueryListEvent) => void);
      }
    },
    removeEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function') {
        listeners.delete(listener as (event: MediaQueryListEvent) => void);
      }
    },
    dispatchEvent: vi.fn(() => true),
  }));
  return mock;
}

function createCustomRouter(): { router: RouterAdapter; clicked: string[] } {
  const clicked: string[] = [];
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
          clicked.push(to);
          onClick?.(event);
        }}
        {...props}
      >
        {children}
      </a>
    );
  });

  return {
    clicked,
    router: {
      Link: CustomLink,
      usePathname: () => '/features',
      useNavigate: () => (to) => {
        clicked.push(to);
      },
    },
  };
}

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    value: originalMatchMedia,
    configurable: true,
    writable: true,
  });
});

describe('SiteHeader', () => {
  const navItems = [
    { href: '/features', label: 'Features' },
    { href: '/pricing', label: 'Pricing' },
    { href: 'https://github.com/hopeaistudio/hopeui', label: 'GitHub', external: true },
  ];

  it('renders desktop navigation via RouterAdapter.Link, brand link, actions, and passes axe', async () => {
    const { router, clicked } = createCustomRouter();
    const { container } = render(
      <HopeProvider router={router}>
        <SiteHeader
          brand="HopeUI"
          brandHref="/"
          navItems={navItems}
          activePath="/features"
          actions={<Button size="sm">Get started</Button>}
        />
      </HopeProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    const featuresLink = within(nav).getByRole('link', { name: 'Features' });
    expect(featuresLink).toHaveAttribute('aria-current', 'page');
    expect(featuresLink).toHaveAttribute('data-router-link', 'custom');

    const externalLink = within(nav).getByRole('link', { name: 'GitHub' });
    expect(externalLink).toHaveAttribute('target', '_blank');
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer');

    const brandLink = screen.getByRole('link', { name: 'HopeUI - Home' });
    fireEvent.click(brandLink);
    expect(clicked).toContain('/');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports element brand, non-sticky mode, explicit current flag, and custom navLabel', async () => {
    const { container } = render(
      <SiteHeader
        brand={<span aria-hidden="true">H</span>}
        brandHref="/"
        sticky={false}
        navLabel="Top bar links"
        navItems={[
          { href: '/docs', label: 'Docs', current: true },
          { href: '/blog', label: 'Blog' },
        ]}
      />,
    );

    const header = container.querySelector('header');
    expect(header?.className).not.toContain('sticky');
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Top bar links' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Docs' })).toHaveAttribute('aria-current', 'page');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens and closes mobile Drawer navigation when viewport is narrow and passes axe', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: createMatchMediaMock(true),
      configurable: true,
      writable: true,
    });
    const onOpenChange = vi.fn();
    const { router } = createCustomRouter();

    const { container } = render(
      <HopeProvider router={router}>
        <SiteHeader
          brand={<span>HopeUI</span>}
          navItems={navItems}
          activePath="/pricing"
          actions={<Button size="sm">Sign in</Button>}
          onMobileMenuOpenChange={onOpenChange}
        />
      </HopeProvider>,
    );

    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();

    const openBtn = screen.getByRole('button', { name: 'Open site menu' });
    expect(openBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(openBtn);

    expect(onOpenChange).toHaveBeenCalledWith(true);
    const mobileNav = await screen.findByRole('navigation', { name: 'Mobile site navigation' });
    expect(within(mobileNav).getByRole('link', { name: 'Pricing' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('button', { name: 'Close site menu' })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    fireEvent.click(within(mobileNav).getByRole('link', { name: 'Features' }));
    await waitFor(() => {
      expect(screen.queryByRole('navigation', { name: 'Mobile site navigation' })).toBeNull();
    });
    expect(container.querySelector('header')).toBeInTheDocument();
  });

  it('uses localized marketing messages when zhCN dictionary is provided', () => {
    render(
      <HopeProvider locale="zh-CN" messages={zhCN}>
        <SiteHeader brand="HopeUI" brandHref="/" navItems={navItems} />
      </HopeProvider>,
    );

    expect(screen.getByRole('navigation', { name: zhCN.marketing.primaryNav })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhCN.marketing.openMenu })).toBeInTheDocument();
  });

  it('mounts actions only once without double-mounting in both header and mobile drawer', async () => {
    Object.defineProperty(window, 'matchMedia', {
      value: createMatchMediaMock(true),
      configurable: true,
      writable: true,
    });
    let activeInstances = 0;
    let peakInstances = 0;
    function ActionProbe() {
      React.useEffect(() => {
        activeInstances += 1;
        peakInstances = Math.max(peakInstances, activeInstances);
        return () => {
          activeInstances -= 1;
        };
      }, []);
      return <Button size="sm">Tracked Action</Button>;
    }

    render(<SiteHeader brand="HopeUI" navItems={navItems} actions={<ActionProbe />} />);
    expect(peakInstances).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Open site menu' }));
    await screen.findByRole('navigation', { name: 'Mobile site navigation' });
    expect(screen.getAllByRole('button', { name: 'Tracked Action' })).toHaveLength(1);
    expect(peakInstances).toBe(1);
  });
});

describe('HeroSection', () => {
  it('renders centered hero with eyebrow, h1, description, actions, media, and passes axe', async () => {
    const { container } = render(
      <HeroSection
        eyebrow="v0.3.0 Release"
        title="Build accessible interfaces faster"
        description="Production-ready primitives and shells for React 19."
        actions={
          <>
            <Button>Start building</Button>
            <Button variant="outline">Read docs</Button>
          </>
        }
        media={<div role="img" aria-label="Product preview" />}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Build accessible interfaces faster' }),
    ).toBeInTheDocument();
    expect(screen.getByText('v0.3.0 Release')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Product preview' })).toBeInTheDocument();
    expect(container.querySelector('section')).toHaveAttribute('data-align', 'center');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders split layout with custom headingLevel and aria-label', async () => {
    const { container } = render(
      <HeroSection
        align="split"
        headingLevel={2}
        aria-label="Secondary showcase"
        title="Split layout"
        media={<div>Preview</div>}
      />,
    );

    expect(screen.getByRole('region', { name: 'Secondary showcase' })).toHaveAttribute(
      'data-align',
      'split',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Split layout' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('FeatureGrid', () => {
  const items = [
    {
      id: 'tokens',
      title: 'Design Tokens',
      description: 'WCAG AA verified 2x4 theme matrix.',
      icon: <svg data-testid="icon-tokens" />,
    },
    {
      id: 'hooks',
      title: 'SSR-Safe Hooks',
      description: '30 composable React 19 hooks.',
      icon: <svg data-testid="icon-hooks" />,
    },
    {
      id: 'shell',
      title: 'Enterprise Shell',
      description: 'Layouts, tables, and marketing blocks.',
    },
  ];

  it('renders cards variant with decorative icons hidden from assistive technology and passes axe', async () => {
    const { container } = render(
      <FeatureGrid
        heading="Core capabilities"
        description="Built from the ground up for accessibility."
        items={items}
        columns={3}
        variant="cards"
      />,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Core capabilities' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Design Tokens' })).toBeInTheDocument();

    const iconWrapper = screen.getByTestId('icon-tokens').parentElement;
    expect(iconWrapper).toHaveAttribute('aria-hidden', 'true');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports 2/4 columns, minimal and bordered variants, and heading level clamping', async () => {
    const { rerender, container } = render(
      <FeatureGrid items={items} columns={2} variant="minimal" heading="Six" headingLevel={6} />,
    );
    expect(container.querySelector('section')).toHaveAttribute('data-columns', '2');
    expect(container.querySelector('section')).toHaveAttribute('data-variant', 'minimal');
    expect(screen.getByRole('heading', { level: 6, name: 'Design Tokens' })).toBeInTheDocument();

    rerender(
      <FeatureGrid items={items} columns={4} variant="bordered" aria-label="Bordered grid" />,
    );
    expect(container.querySelector('section')).toHaveAttribute('data-columns', '4');
    expect(container.querySelector('section')).toHaveAttribute('data-variant', 'bordered');
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('PricingTable', () => {
  const plans = [
    {
      id: 'starter',
      name: 'Starter',
      description: 'For individuals and prototypes.',
      price: { monthly: '$0', annual: '$0' },
      priceSuffix: '/ month',
      features: ['MIT license', 'All core primitives'],
      action: <Button variant="outline">Start free</Button>,
    },
    {
      id: 'pro',
      name: 'Pro',
      description: 'For production teams.',
      monthlyPrice: '$29',
      annualPrice: '$24',
      priceSuffix: '/ seat',
      recommended: true,
      features: ['Priority support', 'Enterprise shells', 'Custom themes'],
      action: <Button>Upgrade</Button>,
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      price: 'Custom',
      badge: 'Volume',
      features: ['Dedicated SLA', 'Security review'],
    },
  ];

  it('toggles billingPeriod uncontrolled via SegmentedControl, highlights recommended plan, and passes axe', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <HopeProvider>
        <PricingTable
          heading="Simple pricing"
          description="Switch between monthly and annual billing."
          plans={plans}
          onBillingPeriodChange={onChange}
        />
      </HopeProvider>,
    );

    expect(screen.getByText('$29')).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getByText('Volume')).toBeInTheDocument();

    const featureLists = screen.getAllByRole('list', { name: 'Included features' });
    expect(featureLists).toHaveLength(3);

    const billingGroup = screen.getByRole('group', { name: 'Billing cycle' });
    const annualBtn = within(billingGroup).getByRole('button', { name: 'Annual' });
    fireEvent.click(annualBtn);

    expect(onChange).toHaveBeenCalledWith('annual');
    expect(screen.getByText('$24')).toBeInTheDocument();
    expect(screen.getByText('Custom')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports controlled billingPeriod, single/two-plan grids, and hiding toggle', async () => {
    const { rerender, container } = render(
      <PricingTable
        plans={[plans[1]]}
        billingPeriod="annual"
        showBillingToggle={false}
        heading="Single plan"
        headingLevel={6}
      />,
    );

    expect(screen.queryByRole('group', { name: 'Billing cycle' })).not.toBeInTheDocument();
    expect(screen.getByText('$24')).toBeInTheDocument();

    rerender(
      <PricingTable
        plans={[plans[0], plans[1]]}
        defaultBillingPeriod="monthly"
        aria-label="Two plans"
      />,
    );
    expect(screen.getByText('$29')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('FaqAccordion', () => {
  const faqItems = [
    { id: 'q1', question: 'Is HopeUI MIT licensed?', answer: 'Yes, all packages use MIT.' },
    { id: 'q2', question: 'Does it support SSR?', answer: 'Yes, deterministic SSR is built in.' },
    { id: 'q3', question: 'Locked question?', answer: 'Hidden.', disabled: true },
  ];

  it('uses default localized heading, expands items on click, and passes axe', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <HopeProvider>
        <FaqAccordion
          items={faqItems}
          description="Answers to common integration questions."
          onValueChange={onValueChange}
        />
      </HopeProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Frequently asked questions' }),
    ).toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: 'Is HopeUI MIT licensed?' });
    fireEvent.click(trigger);
    expect(onValueChange).toHaveBeenCalledWith('q1');
    expect(screen.getByText('Yes, all packages use MIT.')).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports multiple mode, custom heading, and null heading', async () => {
    const first = render(
      <FaqAccordion
        items={faqItems}
        type="multiple"
        heading="Product FAQ"
        defaultValue={['q1', 'q2']}
      />,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Product FAQ' })).toBeInTheDocument();
    expect(screen.getByText('Yes, all packages use MIT.')).toBeVisible();
    expect(screen.getByText('Yes, deterministic SSR is built in.')).toBeVisible();
    first.unmount();

    const { container } = render(
      <FaqAccordion items={faqItems} heading={null} aria-label="Unheaded FAQ" />,
    );
    expect(screen.queryByRole('heading', { name: 'Frequently asked questions' })).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('CtaBanner', () => {
  it('binds accent variant strictly to bg-primary text-on-primary and passes axe', async () => {
    const { container } = render(
      <CtaBanner
        variant="accent"
        eyebrow="Ready to ship"
        title="Adopt HopeUI across your workspace"
        description="Consistent dark and light themes with verified contrast."
        actions={<Button variant="outline">Install now</Button>}
      />,
    );

    const section = container.querySelector('section');
    expect(section).toHaveAttribute('data-variant', 'accent');
    const html = container.innerHTML;
    expect(html).toContain('bg-primary');
    expect(html).toContain('text-on-primary');
    expect(html).not.toContain('bg-accent');
    expect(html).not.toContain('text-on-accent');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders default and subtle variants cleanly', async () => {
    const { rerender, container } = render(
      <CtaBanner
        variant="default"
        eyebrow="Default"
        title="Default banner"
        description="Panel surface."
        actions={<Button>Go</Button>}
      />,
    );
    expect(container.querySelector('section')).toHaveAttribute('data-variant', 'default');

    rerender(
      <CtaBanner
        variant="subtle"
        aria-label="Subtle callout"
        title="Subtle banner"
        actions={<Button>Explore</Button>}
      />,
    );
    expect(container.querySelector('section')).toHaveAttribute('data-variant', 'subtle');
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('SiteFooter', () => {
  const columns = [
    {
      id: 'product',
      title: 'Product',
      links: [
        { href: '/tokens', label: 'Tokens' },
        { href: '/ui', label: 'Primitives' },
      ],
    },
    {
      id: 'resources',
      title: 'Resources',
      links: [
        { href: '/docs', label: 'Documentation' },
        { href: 'https://github.com/hopeaistudio/hopeui', label: 'Repository', external: true },
      ],
    },
    {
      id: 'company',
      title: 'Community',
      links: [{ href: '/releases', label: 'Releases' }],
    },
  ];

  it('renders footer landmark, multi-column nav, legal links, controls slot, and passes axe', async () => {
    const { router } = createCustomRouter();
    const { container } = render(
      <HopeProvider router={router}>
        <SiteFooter
          brand={<span>HopeUI Design System</span>}
          columns={columns}
          copyright="Copyright 2027 HopeAI."
          legalLinks={[
            { href: '/privacy', label: 'Privacy' },
            { href: '/terms', label: 'Terms' },
          ]}
          controls={<Button size="sm">Switch theme</Button>}
        />
      </HopeProvider>,
    );

    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    const footerNav = screen.getByRole('navigation', { name: 'Footer navigation' });
    expect(within(footerNav).getByRole('link', { name: 'Tokens' })).toHaveAttribute(
      'data-router-link',
      'custom',
    );
    expect(within(footerNav).getByRole('link', { name: 'Repository' })).toHaveAttribute(
      'target',
      '_blank',
    );
    expect(screen.getByText('Copyright 2027 HopeAI.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch theme' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('adapts grid layout for 2-column and 4-column footers without brand or bottom bar', async () => {
    const { rerender, container } = render(
      <SiteFooter columns={columns.slice(0, 2)} navLabel="Compact footer" />,
    );
    expect(screen.getByRole('navigation', { name: 'Compact footer' })).toBeInTheDocument();

    rerender(
      <SiteFooter
        columns={[
          ...columns,
          { id: 'legal', title: 'Legal', links: [{ href: '/license', label: 'License' }] },
        ]}
      />,
    );
    expect(screen.getByRole('link', { name: 'License' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Marketing blocks deterministic SSR', () => {
  it('produces identical deterministic HTML across repeated renderToString calls', () => {
    const renderPage = () =>
      renderToString(
        <HopeProvider>
          <SiteHeader
            brand="HopeUI"
            brandHref="/"
            navItems={[{ href: '/docs', label: 'Docs' }]}
            actions={<Button>Start</Button>}
          />
          <HeroSection
            eyebrow="SSG"
            title="Deterministic SSR"
            description="No hydration mismatch."
            actions={<Button>Go</Button>}
          />
          <FeatureGrid
            items={[{ id: 'f1', title: 'Fast', description: 'Zero runtime overhead.' }]}
          />
          <PricingTable
            plans={[
              {
                id: 'p1',
                name: 'Open',
                price: { monthly: '$0', annual: '$0' },
                recommended: true,
                features: ['MIT'],
              },
            ]}
          />
          <FaqAccordion items={[{ id: 'q1', question: 'SSR?', answer: 'Yes.' }]} />
          <CtaBanner variant="accent" title="Ship today" actions={<Button>Deploy</Button>} />
          <SiteFooter
            columns={[{ id: 'c1', title: 'Docs', links: [{ href: '/start', label: 'Start' }] }]}
            copyright="MIT"
          />
        </HopeProvider>,
      );

    const first = renderPage();
    const second = renderPage();
    expect(first).toBe(second);
    expect(first).toContain('Deterministic SSR');
    expect(first).toContain('bg-primary');
    expect(first).toContain('text-on-primary');
  });
});
