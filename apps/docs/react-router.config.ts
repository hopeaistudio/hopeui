// SPDX-License-Identifier: MIT
import { cpSync, existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Config } from '@react-router/dev/config';

function normalizeBasename(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${withLeading.replace(/\/+$/, '')}/`;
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
  buildEnd({ reactRouterConfig }) {
    const clientDir = join(reactRouterConfig.buildDirectory, 'client');
    const spaFallbackPath = join(clientDir, '__spa-fallback.html');
    const rootIndexPath = join(clientDir, 'index.html');

    if (basename !== '/') {
      const segments = basename.split('/').filter(Boolean);
      const nestedDir = join(clientDir, ...segments);

      if (existsSync(nestedDir)) {
        if (existsSync(rootIndexPath) && !existsSync(spaFallbackPath)) {
          renameSync(rootIndexPath, spaFallbackPath);
        }

        const stageDir = join(reactRouterConfig.buildDirectory, '.prerender-subpath-stage');
        rmSync(stageDir, { recursive: true, force: true });
        renameSync(nestedDir, stageDir);

        for (let depth = segments.length - 1; depth >= 1; depth -= 1) {
          const ancestor = join(clientDir, ...segments.slice(0, depth));
          if (existsSync(ancestor) && readdirSync(ancestor).length === 0) {
            rmSync(ancestor, { recursive: true, force: true });
          }
        }

        cpSync(stageDir, clientDir, { recursive: true, force: true });
        rmSync(stageDir, { recursive: true, force: true });
      }
    }

    if (existsSync(spaFallbackPath)) {
      cpSync(spaFallbackPath, join(clientDir, '404.html'), { force: true });
    }
  },
} satisfies Config;
