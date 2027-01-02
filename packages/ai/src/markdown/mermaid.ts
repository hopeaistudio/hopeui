// SPDX-License-Identifier: MIT

import { HopeUIError, isHopeUIError } from '@hopeui/core';

/** Raw SVG output produced by a {@link MermaidRenderer}. */
export interface MermaidRenderResult {
  svg: string;
}

/** Structural Mermaid diagram renderer passed into `StreamingMarkdown`, `MessageBubble`, or `ChatThread`. */
export interface MermaidRenderer {
  render(code: string, id?: string): Promise<MermaidRenderResult>;
}

/** Optional theming options for {@link loadMermaidRenderer}; security settings are always locked to strict mode. */
export interface LoadMermaidRendererOptions {
  theme?: string;
  themeVariables?: Record<string, string>;
}

interface MermaidModuleLike {
  initialize(config: Record<string, unknown>): void;
  render(id: string, text: string): Promise<{ svg: string }>;
}

let cachedMermaidApi: MermaidModuleLike | null = null;
let inFlightMermaidLoad: Promise<MermaidModuleLike> | null = null;
let diagramIdCounter = 0;

function unwrapMermaidModule(mod: unknown): MermaidModuleLike | null {
  const candidate =
    typeof mod === 'object' && mod !== null && 'default' in mod
      ? (mod as { default?: unknown }).default
      : mod;
  if (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof (candidate as { initialize?: unknown }).initialize === 'function' &&
    typeof (candidate as { render?: unknown }).render === 'function'
  ) {
    return candidate as MermaidModuleLike;
  }
  return null;
}

async function resolveMermaidModule(): Promise<MermaidModuleLike> {
  if (cachedMermaidApi) {
    return cachedMermaidApi;
  }
  if (!inFlightMermaidLoad) {
    inFlightMermaidLoad = (async (): Promise<MermaidModuleLike> => {
      try {
        const mod = await import('mermaid');
        const api = unwrapMermaidModule(mod);
        if (!api) {
          throw new Error('Optional peer "mermaid" did not export initialize() and render().');
        }
        cachedMermaidApi = api;
        return api;
      } catch (err) {
        throw new HopeUIError(
          'HUI-AI-MERMAID-001',
          'Optional peer dependency "mermaid" could not be loaded.',
          { cause: err },
        );
      }
    })().catch((err: unknown) => {
      inFlightMermaidLoad = null;
      throw err;
    });
  }
  return inFlightMermaidLoad;
}

/**
 * Dynamically imports the optional `mermaid` peer dependency using a bundler-analyzable
 * dynamic `import('mermaid')`, locks strict security configuration (`startOnLoad: false`,
 * `securityLevel: 'strict'`, `htmlLabels: false`), and returns a {@link MermaidRenderer}.
 * Wraps missing-peer or diagram-render errors in `HopeUIError('HUI-AI-MERMAID-001')`.
 */
export async function loadMermaidRenderer(
  options?: LoadMermaidRendererOptions,
): Promise<MermaidRenderer> {
  const api = await resolveMermaidModule();

  try {
    api.initialize({
      ...(options?.theme ? { theme: options.theme } : {}),
      ...(options?.themeVariables ? { themeVariables: options.themeVariables } : {}),
      // Non-overridable security invariants:
      startOnLoad: false,
      securityLevel: 'strict',
      htmlLabels: false,
      flowchart: { htmlLabels: false },
    });
  } catch (err) {
    throw new HopeUIError('HUI-AI-MERMAID-001', 'Failed to initialize Mermaid renderer.', {
      cause: err,
    });
  }

  return {
    async render(code: string, id?: string): Promise<MermaidRenderResult> {
      diagramIdCounter += 1;
      const renderId = id ?? `hopeui-mermaid-${diagramIdCounter}`;
      try {
        const result = await api.render(renderId, code);
        if (!result || typeof result.svg !== 'string') {
          throw new Error('Mermaid render() did not return an SVG string.');
        }
        return { svg: result.svg };
      } catch (err) {
        if (isHopeUIError(err)) {
          throw err;
        }
        throw new HopeUIError(
          'HUI-AI-MERMAID-001',
          err instanceof Error ? err.message : 'Failed to render Mermaid diagram.',
          { cause: err },
        );
      }
    },
  };
}
