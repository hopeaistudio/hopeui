// SPDX-License-Identifier: MIT

import { isHopeUIError } from '@hopeui/core';
import { HopeProvider } from '@hopeui/ui';
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatThread } from '../components/chat-thread.js';
import { loadMathPlugins } from '../entries/math.js';
import { StreamingMarkdown, assertSanitizedMarkdown } from '../markdown/streaming-markdown.js';

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('remark-math');
  vi.doUnmock('rehype-katex');
  vi.restoreAllMocks();
});

describe('@hopeui/ai/math - loadMathPlugins and browser-safe fallback', () => {
  it('loads remark-math and rehype-katex once, caches the pair, and threads through ChatThread', async () => {
    const [pairA, pairB] = await Promise.all([loadMathPlugins(), loadMathPlugins()]);
    expect(pairA).toBe(pairB);
    expect(typeof pairA.remarkMath).toBe('function');
    expect(typeof pairA.rehypeKatex).toBe('function');

    const { container } = render(
      <HopeProvider>
        <ChatThread
          messages={[
            { id: 'u1', role: 'user', content: 'Show Einstein equation' },
            { id: 'a1', role: 'assistant', content: 'Energy: $E = mc^2$' },
          ]}
          mathPlugins={pairA}
          showComposer={false}
        />
      </HopeProvider>,
    );

    expect(container.querySelector('.katex')).not.toBeNull();
  });

  it('clears in-flight cache on failure so subsequent loadMathPlugins() calls can retry', async () => {
    vi.resetModules();
    vi.doMock('remark-math', () => ({ default: null }));
    vi.doMock('rehype-katex', () => ({ default: null }));

    const freshMath = await import('../markdown/math.js');
    await expect(freshMath.loadMathPlugins()).rejects.toThrow(/must export plugin functions/i);

    vi.doUnmock('remark-math');
    vi.doUnmock('rehype-katex');
    const recovered = await freshMath.loadMathPlugins();
    expect(typeof recovered.remarkMath).toBe('function');
    expect(typeof recovered.rehypeKatex).toBe('function');
  });

  it('degrades gracefully to plain text in non-Node browser environments without poisoning loadMathPlugins', async () => {
    vi.resetModules();
    const originalProcess = globalThis.process;
    vi.stubGlobal('process', undefined);
    try {
      const { StreamingMarkdown: BrowserMarkdown } =
        await import('../markdown/streaming-markdown.js');
      const { container } = render(
        <HopeProvider>
          <BrowserMarkdown content="Browser math: $x^2 + y^2 = z^2$" />
        </HopeProvider>,
      );

      await waitFor(() => {
        expect(container.textContent).toContain('$x^2 + y^2 = z^2$');
      });
      expect(container.querySelector('.katex')).toBeNull();
    } finally {
      vi.stubGlobal('process', originalProcess);
    }

    const explicitPair = await loadMathPlugins();
    expect(typeof explicitPair.remarkMath).toBe('function');
    expect(typeof explicitPair.rehypeKatex).toBe('function');
  });
});

describe('assertSanitizedMarkdown (HUI-AI-XSS-001)', () => {
  it('passes on sanitized HTML output produced by StreamingMarkdown', () => {
    const xssPayload = [
      '<script>window.__xss = true;</script>',
      '<img src="x" onerror="alert(1)" alt="x" />',
      '[click](javascript:alert(1))',
      '[safe](https://hopeai.studio)',
    ].join('\n\n');

    const { container } = render(
      <HopeProvider>
        <StreamingMarkdown content={xssPayload} mathPlugins={null} />
      </HopeProvider>,
    );

    expect(() => assertSanitizedMarkdown(container.innerHTML)).not.toThrow();
  });

  it('throws HopeUIError HUI-AI-XSS-001 for forbidden elements, event handlers, and unsafe URL schemes', () => {
    const unsafeSamples = [
      '<div><script>alert(1)</script></div>',
      '<iframe src="https://evil.example"></iframe>',
      '<img src="x" onerror="alert(1)" />',
      '<a href="javascript:alert(1)">bad</a>',
      '<a href="vbscript:msgbox(1)">bad</a>',
      '<a href="data:text/html,<script>alert(1)</script>">bad</a>',
    ];

    for (const html of unsafeSamples) {
      let thrown: unknown;
      try {
        assertSanitizedMarkdown(html);
      } catch (err) {
        thrown = err;
      }
      expect(isHopeUIError(thrown, 'HUI-AI-XSS-001')).toBe(true);
    }
  });
});
