// SPDX-License-Identifier: MIT
import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';

export function baseLayoutOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <span className="inline-flex items-center gap-2 font-semibold tracking-tight text-fg">
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-primary text-xs font-bold text-on-primary"
            aria-hidden="true"
          >
            H
          </span>
          <span>HopeUI</span>
        </span>
      ),
      url: '/',
    },
    links: [
      {
        text: 'Docs',
        url: '/docs',
        active: 'nested-url',
      },
      {
        text: 'Contrast Workbench',
        url: '/docs/tokens',
      },
      {
        text: 'UI Primitives',
        url: '/docs/ui',
      },
      {
        text: 'Enterprise Shell',
        url: '/docs/shell',
      },
      {
        text: 'AI & MCP',
        url: '/docs/ai',
      },
    ],
    githubUrl: 'https://github.com/hopeaistudio/hopeui',
    themeSwitch: {
      enabled: false,
    },
    searchToggle: {
      enabled: true,
    },
  };
}
