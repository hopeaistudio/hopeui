// SPDX-License-Identifier: MIT
import { CtaBanner, FeatureGrid, HeroSection } from '@hopeui/shell/marketing';
import { Badge, buttonVariants } from '@hopeui/ui';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { ArrowRight, Bot, Layers, Palette, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { HeaderThemeBar } from '../components/header-theme-bar';
import { baseLayoutOptions } from '../lib/layout-options';

export function meta() {
  return [
    { title: 'HopeUI - Accessible React 19, Tailwind v4 & AI Component System' },
    {
      name: 'description',
      content:
        'Enterprise design tokens, Base UI React 19 primitives, virtualized ProTable & security shells, and zero-RxJS AG-UI / MCP Apps components.',
    },
  ];
}

export default function HomeRoute() {
  return (
    <HomeLayout {...baseLayoutOptions()}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="default">MIT Licensed</Badge>
            <Badge variant="default">React 19 + Tailwind CSS v4</Badge>
            <Badge variant="ok">WCAG 2.1 AA</Badge>
          </div>
          <HeaderThemeBar />
        </div>
      </div>

      <HeroSection
        eyebrow="7 Modular MIT Packages"
        title="Accessible React 19 UI, Enterprise Shells & AI Primitives"
        description="Built on Base UI, Tailwind CSS v4, and a WCAG 2.1 AA verified 2x4 theme matrix. Compose lightweight primitives, virtualized enterprise workspaces, and zero-RxJS AG-UI + MCP Apps conversations from one coherent token architecture."
        actions={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to="/docs" className={buttonVariants({ variant: 'default' })}>
              <span>Read Documentation</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/docs/tokens" className={buttonVariants({ variant: 'outline' })}>
              Open Contrast Workbench
            </Link>
          </div>
        }
      />

      <FeatureGrid
        columns={4}
        variant="cards"
        heading="Modular Layered Architecture"
        description="Each layer strictly depends downward with zero lateral coupling between Enterprise Shell and AI."
        items={[
          {
            id: 'tokens',
            icon: <Palette className="h-5 w-5" />,
            title: '2x4 Theme Matrix',
            description:
              'Dark and light modes across crimson, violet, gold, and green plus an OKLCH custom brand accent generator.',
          },
          {
            id: 'ui',
            icon: <Layers className="h-5 w-5" />,
            title: '52 UI Primitives',
            description:
              'Accessible Base UI components with CVA variants, strict keyboard behavior, and full en-US / zh-CN localization.',
          },
          {
            id: 'shell',
            icon: <ShieldCheck className="h-5 w-5" />,
            title: 'Enterprise Shell',
            description:
              'AppShell, virtualized ProTable, optional Zod v4 forms, security dialogs, and marketing/docs blocks.',
          },
          {
            id: 'ai',
            icon: <Bot className="h-5 w-5" />,
            title: 'AI & MCP Apps',
            description:
              '31-event AG-UI runtime, OpenAI & Vercel adapters, zero-raw-HTML Mermaid, and sandboxed MCP Apps 2026-01-26 host.',
          },
        ]}
      />

      <CtaBanner
        variant="accent"
        eyebrow="Interactive Verification"
        title="Test your brand palette live against WCAG 2.1 AA"
        description="Enter any HEX or RGB color in the Online Contrast Workbench to inspect OKLCH lightness adjustments, strict-mode diagnostics, and copy ready-to-use CSS."
        actions={
          <div className="flex flex-wrap gap-3">
            <Link to="/docs/tokens" className={buttonVariants({ variant: 'outline' })}>
              Launch Workbench
            </Link>
            <Link to="/docs/ai" className={buttonVariants({ variant: 'outline' })}>
              Explore AI &amp; MCP
            </Link>
          </div>
        }
      />
    </HomeLayout>
  );
}
