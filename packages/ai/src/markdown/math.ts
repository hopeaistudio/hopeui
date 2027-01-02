// SPDX-License-Identifier: MIT

import type { MathPluginPair } from './streaming-markdown.js';

type PluginFn = MathPluginPair['remarkMath'];

let cachedMathPlugins: MathPluginPair | null = null;
let inFlightLoad: Promise<MathPluginPair> | null = null;

function unwrapPluginExport(mod: unknown): PluginFn | null {
  if (typeof mod === 'function') {
    return mod as PluginFn;
  }
  if (typeof mod === 'object' && mod !== null && 'default' in mod) {
    const def = (mod as { default?: unknown }).default;
    if (typeof def === 'function') {
      return def as PluginFn;
    }
  }
  return null;
}

/**
 * Lazily loads the optional `remark-math` and `rehype-katex` peer plugins using bundler-analyzable
 * dynamic imports so Vite, Rollup, and Webpack code-split them safely for browser applications.
 * Caches the resolved {@link MathPluginPair} in-module and clears failed attempts so subsequent
 * calls can retry cleanly.
 */
export async function loadMathPlugins(): Promise<MathPluginPair> {
  if (cachedMathPlugins) {
    return cachedMathPlugins;
  }
  if (!inFlightLoad) {
    inFlightLoad = (async (): Promise<MathPluginPair> => {
      const [remarkMod, katexMod] = await Promise.all([
        import('remark-math'),
        import('rehype-katex'),
      ]);
      const remarkMath = unwrapPluginExport(remarkMod);
      const rehypeKatex = unwrapPluginExport(katexMod);
      if (!remarkMath || !rehypeKatex) {
        throw new Error(
          'Optional peer dependencies "remark-math" and "rehype-katex" must export plugin functions.',
        );
      }
      const pair: MathPluginPair = { remarkMath, rehypeKatex };
      cachedMathPlugins = pair;
      return pair;
    })().catch((err: unknown) => {
      inFlightLoad = null;
      throw err;
    });
  }
  return inFlightLoad;
}
