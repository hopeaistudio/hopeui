// SPDX-License-Identifier: MIT
import type { Config } from '@react-router/dev/config';

function normalizeBasename(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.replace(/\/+$/, '');
}

const basename = normalizeBasename(process.env.HOPEUI_DOCS_BASENAME);

export default {
  ssr: false,
  ...(basename !== '/' ? { basename } : {}),
  prerender: [
    '/',
    '/docs',
    '/docs/tokens',
    '/docs/ui',
    '/docs/shell',
    '/docs/ai',
    '/api/search.json',
  ],
} satisfies Config;
