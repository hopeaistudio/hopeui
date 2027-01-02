// SPDX-License-Identifier: MIT

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HopeProvider } from '@hopeui/ui';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { CodeBlock, SUPPORTED_CODE_LANGUAGES, resolveCodeLanguage } from '../code/code-block.js';
import {
  HOPE_KATEX_OPTIONS,
  StreamingMarkdown,
  hopeSanitizeSchema,
} from '../markdown/streaming-markdown.js';

const testDir = dirname(fileURLToPath(import.meta.url));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('StreamingMarkdown — sanitization, GFM, footnotes & math', () => {
  it('strips script, img onerror, iframe, javascript:, data:, and vbscript: XSS payloads', async () => {
    const xssMarkdown = [
      '<script>window.__pwned = true;</script>',
      '<img src="x" onerror="window.__pwned = true" alt="bad" />',
      '<iframe src="https://evil.example/embed"></iframe>',
      '[js-link](javascript:alert(1))',
      '[mixed-case](JaVaScRiPt:alert(1))',
      '[data-link](data:text/html,<script>alert(1)</script>)',
      '[vbs-link](vbscript:msgbox(1))',
      '[safe-ext](https://hopeai.studio/docs)',
      '[safe-rel](/guides/start)',
    ].join('\n\n');

    const { container } = render(
      <HopeProvider>
        <StreamingMarkdown content={xssMarkdown} mathPlugins={null} />
      </HopeProvider>,
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.innerHTML).not.toContain('onerror');
    expect(container.innerHTML).not.toContain('javascript:');
    expect(container.innerHTML).not.toContain('vbscript:');
    expect(container.innerHTML).not.toContain('data:text/html');

    const extLink = screen.getByRole('link', { name: 'safe-ext' });
    expect(extLink).toHaveAttribute('href', 'https://hopeai.studio/docs');
    expect(extLink).toHaveAttribute('target', '_blank');
    expect(extLink).toHaveAttribute('rel', 'noopener noreferrer nofollow');

    const relLink = screen.getByRole('link', { name: 'safe-rel' });
    expect(relLink).toHaveAttribute('href', '/guides/start');
    expect(relLink).not.toHaveAttribute('target');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders GFM tables, lists, blockquotes, and single-prefix footnotes (clobber: [])', () => {
    expect(hopeSanitizeSchema.clobber).toEqual([]);
    const md = [
      'A claim with a footnote[^1].',
      '',
      '| Name | Value |',
      '| --- | --- |',
      '| Alpha | 100 |',
      '',
      '> Important quote',
      '',
      '- item one',
      '1. ordered one',
      '',
      '[^1]: Footnote explanation.',
    ].join('\n');

    const { container } = render(
      <HopeProvider>
        <StreamingMarkdown content={md} mathPlugins={null} />
      </HopeProvider>,
    );

    expect(container.querySelector('table')).not.toBeNull();
    expect(container.querySelector('blockquote')).not.toBeNull();
    expect(container.querySelector('ul')).not.toBeNull();
    expect(container.querySelector('ol')).not.toBeNull();

    const footnoteLink = container.querySelector('a[href="#user-content-fn-1"]');
    const footnoteTarget = container.querySelector('#user-content-fn-1');
    expect(footnoteLink).not.toBeNull();
    expect(footnoteTarget).not.toBeNull();
    expect(container.innerHTML).not.toContain('user-content-user-content-');
  });

  it('blocks dangerous KaTeX macros (trust: false) while rendering valid formulas and falling back when peers are absent', async () => {
    expect(HOPE_KATEX_OPTIONS).toEqual({
      trust: false,
      strict: 'ignore',
      maxSize: 10,
      maxExpand: 1000,
    });

    const mathMd = [
      'Inline math: $E = mc^2$',
      '',
      'Blocked macros: $\\href{javascript:alert(1)}{click}$ $\\url{javascript:alert(1)}$ $\\htmlId{pwn}{x}$ $\\htmlData{x=1}{y}$',
    ].join('\n');

    const { container: withMath } = render(
      <HopeProvider>
        <StreamingMarkdown content={mathMd} mathPlugins={{ remarkMath, rehypeKatex }} />
      </HopeProvider>,
    );

    expect(withMath.querySelector('.katex')).not.toBeNull();
    expect(withMath.querySelector('a')).toBeNull();
    expect(withMath.querySelector('[href]')).toBeNull();
    expect(withMath.querySelector('#pwn')).toBeNull();
    expect(withMath.querySelector('[data-x]')).toBeNull();

    // Plain-text fallback when optional peers are unavailable
    const { container: withoutMath } = render(
      <HopeProvider>
        <StreamingMarkdown content="Formula: $E = mc^2$" mathPlugins={null} />
      </HopeProvider>,
    );
    expect(withoutMath.querySelector('.katex')).toBeNull();
    expect(withoutMath.textContent).toContain('$E = mc^2$');

    // Lazy auto-detection path when optional peers are installed
    const { container: lazyMath } = render(
      <HopeProvider>
        <StreamingMarkdown content="Auto: $a^2 + b^2 = c^2$" />
      </HopeProvider>,
    );
    await waitFor(() => {
      expect(lazyMath.querySelector('.katex')).not.toBeNull();
    });
  });

  it('delegates fenced code blocks to CodeBlock without nested <pre> tags', async () => {
    const md = '```ts\nconst answer = 42;\n```\n\nInline `code` sample.';
    const { container } = render(
      <HopeProvider>
        <StreamingMarkdown content={md} mathPlugins={null} />
      </HopeProvider>,
    );

    await waitFor(() => {
      expect(container.querySelector('[data-language="ts"]')).not.toBeNull();
    });
    expect(container.querySelector('pre pre')).toBeNull();
    expect(container.textContent).toContain('Inline code sample.');
  });
});

describe('CodeBlock — Shiki JS engine, 23-language whitelist, throttling & safety', () => {
  it('supports all 23 whitelisted languages plus aliases and falls back unknown tags to text', () => {
    expect(SUPPORTED_CODE_LANGUAGES).toHaveLength(23);
    for (const lang of SUPPORTED_CODE_LANGUAGES) {
      expect(resolveCodeLanguage(lang)).toBe(lang);
    }
    expect(resolveCodeLanguage('TypeScript')).toBe('ts');
    expect(resolveCodeLanguage('javascript')).toBe('js');
    expect(resolveCodeLanguage('py')).toBe('python');
    expect(resolveCodeLanguage('yml')).toBe('yaml');
    expect(resolveCodeLanguage('md')).toBe('markdown');
    expect(resolveCodeLanguage('rs')).toBe('rust');
    expect(resolveCodeLanguage('sh')).toBe('shell');
    expect(resolveCodeLanguage('c++')).toBe('cpp');
    expect(resolveCodeLanguage('docker')).toBe('dockerfile');
    expect(resolveCodeLanguage('nonexistent-lang')).toBe('text');
    expect(resolveCodeLanguage(undefined)).toBe('text');
  });

  it('highlights code into React elements with --shiki- CSS variables and zero dangerouslySetInnerHTML', async () => {
    const sourceCode = readFileSync(resolve(testDir, '../code/code-block.tsx'), 'utf8');
    const codeWithoutComments = sourceCode.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(codeWithoutComments).not.toContain('dangerouslySetInnerHTML');

    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const { container } = render(
      <HopeProvider>
        <CodeBlock code={'export const count: number = 42;'} language="ts" filename="demo.ts" />
      </HopeProvider>,
    );

    expect(screen.getByText('demo.ts')).toBeInTheDocument();

    await waitFor(() => {
      const shikiSpan = container.querySelector('span[style*="--shiki-"]');
      expect(shikiSpan).not.toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('export const count: number = 42;');
    });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('keeps plain text while streaming rapidly and highlights after 300ms idle or stream completion', async () => {
    vi.useFakeTimers();

    const { container, rerender } = render(
      <HopeProvider>
        <CodeBlock code="const a = 1" language="ts" streaming />
      </HopeProvider>,
    );

    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(container.querySelector('span[style*="--shiki-"]')).toBeNull();

    rerender(
      <HopeProvider>
        <CodeBlock code="const a = 123;" language="ts" streaming />
      </HopeProvider>,
    );
    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(container.querySelector('span[style*="--shiki-"]')).toBeNull();

    // After 300ms quiet period, highlighting runs
    vi.useRealTimers();
    rerender(
      <HopeProvider>
        <CodeBlock code="const a = 123;" language="ts" streaming={false} />
      </HopeProvider>,
    );
    await waitFor(() => {
      expect(container.querySelector('span[style*="--shiki-"]')).not.toBeNull();
    });
  });

  it('renders unknown language as plain text without invoking Shiki grammar loading', () => {
    const { container } = render(
      <HopeProvider>
        <CodeBlock code="plain output" language="unknown-xyz" showCopyButton={false} />
      </HopeProvider>,
    );
    expect(container.querySelector('[data-language="text"]')).not.toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(container.textContent).toContain('plain output');
  });

  it('loads and highlights every whitelisted language via the Shiki JS engine', async () => {
    const samples: Record<(typeof SUPPORTED_CODE_LANGUAGES)[number], string> = {
      ts: 'const a: number = 1;',
      tsx: 'export const X = () => <div />;',
      js: 'const b = 2;',
      jsx: 'const Y = () => <span />;',
      json: '{"ok": true}',
      bash: 'echo "hi"',
      shell: 'ls -la',
      python: 'def f(x): return x',
      go: 'package main',
      rust: 'fn main() {}',
      java: 'class A {}',
      sql: 'SELECT 1;',
      yaml: 'key: value',
      html: '<p>hi</p>',
      css: '.a { color: red; }',
      markdown: '# Title',
      diff: '+added\n-removed',
      dockerfile: 'FROM node:26',
      toml: 'name = "hopeui"',
      xml: '<root />',
      c: 'int main(void) { return 0; }',
      cpp: 'int main() { return 0; }',
      php: '<?php echo 1;',
    };

    for (const lang of SUPPORTED_CODE_LANGUAGES) {
      const { container, unmount } = render(
        <HopeProvider>
          <CodeBlock code={samples[lang]} language={lang} showCopyButton={false} />
        </HopeProvider>,
      );
      await waitFor(
        () => {
          expect(container.querySelector('pre.shiki')).not.toBeNull();
        },
        { timeout: 3000 },
      );
      unmount();
    }
  }, 30000);
});
