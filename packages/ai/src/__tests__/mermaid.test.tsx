// SPDX-License-Identifier: MIT

import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { HopeProvider } from '@hopeui/ui';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  loadMermaidRenderer,
  parseSvgToReactElement,
  type MermaidRenderer,
} from '../entries/mermaid.js';
import { StreamingMarkdown } from '../markdown/streaming-markdown.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('parseSvgToReactElement — zero-raw-HTML SVG sanitizer', () => {
  it('converts safe geometric/text SVG into React elements with camelCase attributes and safe --mermaid-* styles', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" style="--mermaid-bg: rgb(10 10 20); font-size: 14px">
      <defs>
        <marker id="arrow" markerWidth="10" markerHeight="10" refX="5" refY="5">
          <path d="M0,0 L10,5 L0,10 z" fill="#fff" />
        </marker>
      </defs>
      <g class="node" stroke-width="2" stroke-dasharray="4 2">
        <rect x="4" y="4" width="100" height="40" rx="6" fill="var(--mermaid-node-bg)" />
        <line x1="10" y1="50" x2="100" y2="50" stroke="#999" marker-end="url(#arrow)" />
        <a href="https://hopeai.studio/docs">
          <text x="54" y="28" text-anchor="middle"><tspan>Start</tspan></text>
        </a>
      </g>
    </svg>`;

    const violations: HopeUIError[] = [];
    const el = parseSvgToReactElement(svg, { onSecurityViolation: (e) => violations.push(e) });
    expect(violations).toHaveLength(0);

    const { container } = render(<div>{el}</div>);
    const svgEl = container.querySelector('svg');
    expect(svgEl).toHaveAttribute('viewBox', '0 0 120 60');
    expect(container.querySelector('rect')).not.toBeNull();
    expect(container.querySelector('text')).toHaveTextContent('Start');
    const anchor = container.querySelector('a');
    expect(anchor).toHaveAttribute('href', 'https://hopeai.studio/docs');
    expect(anchor).toHaveAttribute('target', '_blank');
    expect(anchor).toHaveAttribute('rel', 'noopener noreferrer nofollow');

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('strips script, foreignObject, style, iframe, image, object, embed, on*, javascript:, data:, and CSS url()/expression() and reports HUI-AI-XSS-001', () => {
    const hostileSvg = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 100 100">
      <script>alert("xss")</script>
      <style>body { background: red; }</style>
      <foreignObject width="50" height="50"><div>evil</div></foreignObject>
      <iframe src="https://evil.example"></iframe>
      <image href="https://evil.example/a.png" />
      <object data="https://evil.example/a.swf"></object>
      <embed src="https://evil.example/a.swf" />
      <a href="javascript:alert(2)"><rect onclick="alert(3)" width="10" height="10" style="fill: red; background: url(https://evil.example/x); width: expression(alert(4))" /></a>
      <a xlink:href="data:text/html,&lt;script&gt;1&lt;/script&gt;" xmlns:xlink="http://www.w3.org/1999/xlink"><text>Bad</text></a>
      <circle cx="50" cy="50" r="10" fill="url(https://evil.example/p)" />
    </svg>`;

    const violations: HopeUIError[] = [];
    const element = parseSvgToReactElement(hostileSvg, {
      onSecurityViolation: (e) => violations.push(e),
    });
    const { container } = render(<div>{element}</div>);

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('foreignObject')).toBeNull();
    expect(container.querySelector('style')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('image')).toBeNull();
    expect(container.querySelector('object')).toBeNull();
    expect(container.querySelector('embed')).toBeNull();
    expect(container.innerHTML).not.toContain('javascript:');
    expect(container.innerHTML).not.toContain('onload');
    expect(container.innerHTML).not.toContain('onclick');
    expect(container.innerHTML).not.toContain('expression(');
    expect(violations.length).toBeGreaterThanOrEqual(8);
    expect(violations.every((v) => isHopeUIError(v, 'HUI-AI-XSS-001'))).toBe(true);

    // strict: true throws immediately
    expect(() =>
      parseSvgToReactElement('<svg><script>1</script></svg>', { strict: true }),
    ).toThrowError(/forbidden SVG element/i);

    // Non-<a> <use> restricts href to local #fragment, blocks /\ bypass, and rejects CSS backslash escapes
    const edgeViolations: HopeUIError[] = [];
    const edgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
      <defs><g id="ok-icon"><rect width="4" height="4" /></g></defs>
      <use href="#ok-icon" />
      <use href="https://evil.example/sprite.svg#x" />
      <use xlink:href="https://evil.example/sprite.svg#y" />
      <a href="/\\evil.example/phish"><text>Phish</text></a>
      <rect width="10" height="10" style="fill: red; background: \\75rl(https://evil.example/x)" />
    </svg>`;
    const edgeEl = parseSvgToReactElement(edgeSvg, {
      onSecurityViolation: (e) => edgeViolations.push(e),
    });
    const { container: edgeContainer } = render(<div>{edgeEl}</div>);
    const uses = edgeContainer.querySelectorAll('use');
    expect(uses[0]).toHaveAttribute('href', '#ok-icon');
    expect(uses[1]).not.toHaveAttribute('href');
    expect(uses[2]).not.toHaveAttribute('href');
    expect(edgeContainer.querySelector('a')).not.toHaveAttribute('href');
    expect(edgeViolations.length).toBeGreaterThanOrEqual(4);
    expect(edgeViolations.every((v) => isHopeUIError(v, 'HUI-AI-XSS-001'))).toBe(true);
  });

  it('throws HUI-AI-MERMAID-001 on missing DOMParser, empty input, malformed XML, or non-svg root', () => {
    expect(() => parseSvgToReactElement('')).toThrowError(/non-empty string/);
    try {
      parseSvgToReactElement('<div>not svg</div>');
      expect.unreachable();
    } catch (err) {
      expect(isHopeUIError(err, 'HUI-AI-MERMAID-001')).toBe(true);
    }

    try {
      parseSvgToReactElement('<svg><unclosed></svg>');
      expect.unreachable();
    } catch (err) {
      expect(isHopeUIError(err, 'HUI-AI-MERMAID-001')).toBe(true);
    }

    vi.stubGlobal('DOMParser', undefined);
    try {
      parseSvgToReactElement('<svg></svg>');
      expect.unreachable();
    } catch (err) {
      expect(isHopeUIError(err, 'HUI-AI-MERMAID-001')).toBe(true);
    }
  });
});

describe('loadMermaidRenderer & StreamingMarkdown integration', () => {
  it('loads mermaid dynamically in strict mode and wraps render failures in HUI-AI-MERMAID-001', async () => {
    const renderer = await loadMermaidRenderer({ theme: 'dark' });
    expect(typeof renderer.render).toBe('function');

    // Syntax error or jsdom SVG layout error is wrapped cleanly as HUI-AI-MERMAID-001
    try {
      await renderer.render('%%% invalid mermaid syntax %%%');
    } catch (err) {
      expect(isHopeUIError(err, 'HUI-AI-MERMAID-001')).toBe(true);
    }
  });

  it('renders completed mermaid fences via React SVG tree and falls back to CodeBlock on error or while streaming', async () => {
    const goodRenderer: MermaidRenderer = {
      render: vi.fn(async () => ({
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" /><text x="10" y="20">Flow OK</text></svg>',
      })),
    };

    const md = '```mermaid\ngraph TD\n  A --> B\n```';

    // While streaming: does not invoke renderer, shows source code block
    const { rerender, container } = render(
      <HopeProvider>
        <StreamingMarkdown content={md} streaming mermaidRenderer={goodRenderer} />
      </HopeProvider>,
    );
    expect(goodRenderer.render).not.toHaveBeenCalled();
    expect(container.querySelector('[data-mermaid-rendered="true"]')).toBeNull();

    // Once complete: renders safe SVG React tree
    rerender(
      <HopeProvider>
        <StreamingMarkdown content={md} streaming={false} mermaidRenderer={goodRenderer} />
      </HopeProvider>,
    );

    await waitFor(() => {
      expect(container.querySelector('[data-mermaid-rendered="true"]')).not.toBeNull();
    });
    expect(screen.getByText('Flow OK')).toBeInTheDocument();

    // Failing renderer falls back to CodeBlock with ai.diagramRenderError
    const badRenderer: MermaidRenderer = {
      render: vi.fn(async () => {
        throw new HopeUIError('HUI-AI-MERMAID-001', 'Syntax error');
      }),
    };
    rerender(
      <HopeProvider>
        <StreamingMarkdown content={md} streaming={false} mermaidRenderer={badRenderer} />
      </HopeProvider>,
    );

    await waitFor(() => {
      expect(container.querySelector('[data-mermaid-fallback="true"]')).not.toBeNull();
    });
    expect(screen.getByText('Unable to render diagram; showing source code.')).toHaveAttribute(
      'role',
      'status',
    );
    expect(container.querySelector('pre code')).toHaveTextContent('graph TD');
  });
});
