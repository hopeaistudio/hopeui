// SPDX-License-Identifier: MIT
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { fumadocsMdx } from 'fumadocs-mdx/vite';
import { defineConfig } from 'vite';

function resolveViteBase(raw?: string): string {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${withLeading.replace(/\/+$/, '')}/`;
}

export default defineConfig({
  base: resolveViteBase(process.env.HOPEUI_DOCS_BASENAME),
  plugins: [
    fumadocsMdx({ macro: { include: ['app/lib/source.ts'] } }),
    tailwindcss(),
    reactRouter(),
  ],
});
