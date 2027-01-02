// SPDX-License-Identifier: MIT
'use client';

import { HopeUIError } from '@hopeui/core';
import { cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from '../code/code-block.js';
import type { MermaidRenderer } from './mermaid.js';
import { parseSvgToReactElement } from './svg-to-react.js';

type SanitizeSchema = NonNullable<Parameters<typeof rehypeSanitize>[0]>;
type PluggableList = NonNullable<React.ComponentProps<typeof Markdown>['remarkPlugins']>;
type PluggableEntry = PluggableList[number];
type PluginFn = Extract<PluggableEntry, (...args: never[]) => unknown>;

/**
 * Hardened `rehype-sanitize` schema preserving GFM tables/footnotes (`clobber: []` prevents
 * double `user-content-` prefixes) and whitelisting code language and math class names.
 */
export const hopeSanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  clobber: [],
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, 'math-inline', 'math-display']],
  },
};

/** Security-hardened options passed to `rehype-katex` when math peers are installed. */
export const HOPE_KATEX_OPTIONS = {
  trust: false,
  strict: 'ignore',
  maxSize: 10,
  maxExpand: 1000,
} as const;

/** Optional pair of math remark/rehype plugins (`remark-math` + `rehype-katex`). */
export interface MathPluginPair {
  remarkMath: PluginFn;
  rehypeKatex: PluginFn;
}

const UNSAFE_HTML_TAG_RE = /<(?:script|iframe|object|embed|base|meta)\b/i;
const INLINE_EVENT_HANDLER_RE = /\son[a-z]+\s*=/i;
const UNSAFE_PROTOCOL_ATTR_RE =
  /\b(?:href|src|action|xlink:href)\s*=\s*["']?\s*(?:javascript:|vbscript:|data:\s*text\/html)/i;

/**
 * Verifies that rendered Markdown HTML satisfies the strict `rehype-sanitize` security boundary
 * (no forbidden executable elements, inline event handlers, or unsafe URL schemes). Throws a
 * `HopeUIError` with code `HUI-AI-XSS-001` if unsanitized markup is detected.
 */
export function assertSanitizedMarkdown(html: string): void {
  if (UNSAFE_HTML_TAG_RE.test(html)) {
    throw new HopeUIError(
      'HUI-AI-XSS-001',
      'Unsanitized Markdown output contains a forbidden HTML element.',
      { violation: 'forbidden-element' },
    );
  }
  if (INLINE_EVENT_HANDLER_RE.test(html)) {
    throw new HopeUIError(
      'HUI-AI-XSS-001',
      'Unsanitized Markdown output contains an inline event handler attribute.',
      { violation: 'inline-event-handler' },
    );
  }
  if (UNSAFE_PROTOCOL_ATTR_RE.test(html)) {
    throw new HopeUIError(
      'HUI-AI-XSS-001',
      'Unsanitized Markdown output contains a disallowed URL protocol.',
      { violation: 'unsafe-protocol' },
    );
  }
}

const MATH_SYNTAX_RE = /(?:^|[^\\])(?:\$\$|\$[^$\n]+\$|\\\(|\\\[)/;
const REMARK_MATH_SPECIFIER = 'remark-math';
const REHYPE_KATEX_SPECIFIER = 'rehype-katex';

let cachedFallbackMathPlugins: MathPluginPair | null | undefined;
let fallbackMathPluginsPromise: Promise<MathPluginPair | null> | null = null;

function canAutoResolveOptionalMathPeers(): boolean {
  if (typeof process === 'undefined' || !process.versions?.node) {
    return false;
  }
  if (typeof window === 'undefined') {
    return true;
  }
  return Boolean(process.env?.VITEST);
}

async function dynamicImportOptional(specifier: string): Promise<unknown> {
  try {
    return await import(/* @vite-ignore */ specifier);
  } catch {
    return null;
  }
}

function unwrapDefaultExport(mod: unknown): PluginFn | null {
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

async function resolveOptionalMathPlugins(): Promise<MathPluginPair | null> {
  if (!canAutoResolveOptionalMathPeers()) {
    return null;
  }
  if (cachedFallbackMathPlugins !== undefined) {
    return cachedFallbackMathPlugins;
  }
  if (!fallbackMathPluginsPromise) {
    fallbackMathPluginsPromise = (async () => {
      const [remarkMod, katexMod] = await Promise.all([
        dynamicImportOptional(REMARK_MATH_SPECIFIER),
        dynamicImportOptional(REHYPE_KATEX_SPECIFIER),
      ]);
      const remarkMath = unwrapDefaultExport(remarkMod);
      const rehypeKatex = unwrapDefaultExport(katexMod);
      if (remarkMath && rehypeKatex) {
        cachedFallbackMathPlugins = { remarkMath, rehypeKatex };
        return cachedFallbackMathPlugins;
      }
      fallbackMathPluginsPromise = null;
      return null;
    })();
  }
  return fallbackMathPluginsPromise;
}

function extractTextFromChildren(children: React.ReactNode): string {
  if (typeof children === 'string') {
    return children;
  }
  if (typeof children === 'number') {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(extractTextFromChildren).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return extractTextFromChildren(children.props.children);
  }
  return '';
}

function isExternalHref(href?: string): boolean {
  return typeof href === 'string' && /^https?:\/\//i.test(href);
}

interface MermaidDiagramBlockProps {
  code: string;
  renderer: MermaidRenderer;
  onSecurityViolation?: (error: HopeUIError) => void;
}

function MermaidDiagramBlock({ code, renderer, onSecurityViolation }: MermaidDiagramBlockProps) {
  const { messages } = useHope();
  const [rendered, setRendered] = React.useState<{
    code: string;
    status: 'ready' | 'error';
    element?: React.ReactElement;
  } | null>(null);

  const violationRef = React.useRef(onSecurityViolation);
  React.useEffect(() => {
    violationRef.current = onSecurityViolation;
  }, [onSecurityViolation]);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await renderer.render(code);
        const element = parseSvgToReactElement(result.svg, {
          onSecurityViolation: (err) => violationRef.current?.(err),
        });
        if (!cancelled) {
          setRendered({ code, status: 'ready', element });
        }
      } catch {
        if (!cancelled) {
          setRendered({ code, status: 'error' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, renderer]);

  const current = rendered?.code === code ? rendered : null;

  if (current?.status === 'ready' && current.element) {
    return (
      <figure
        aria-label={messages.ai.diagramCode}
        data-mermaid-rendered="true"
        className="my-2 overflow-x-auto rounded-md border border-line bg-panel p-3"
      >
        {current.element}
      </figure>
    );
  }

  if (current?.status === 'error') {
    return (
      <div data-mermaid-fallback="true" className="my-2 flex flex-col gap-1.5">
        <p role="status" className="m-0 text-xs text-warning">
          {messages.ai.diagramRenderError}
        </p>
        <CodeBlock code={code} language="mermaid" className="my-0" />
      </div>
    );
  }

  return <CodeBlock code={code} language="mermaid" />;
}

/** Props for {@link StreamingMarkdown}. */
export interface StreamingMarkdownProps {
  content: string;
  streaming?: boolean;
  className?: string;
  mathPlugins?: MathPluginPair | null;
  mermaidRenderer?: MermaidRenderer | null;
  onSecurityViolation?: (error: HopeUIError) => void;
}

/**
 * Renders sanitized GitHub Flavored Markdown (with optional KaTeX math, zero-raw-HTML Mermaid
 * diagrams, and Shiki code blocks) safe for untrusted streaming LLM output. Enforces
 * `rehype-sanitize` strictly prior to KaTeX and never uses `dangerouslySetInnerHTML`.
 */
export function StreamingMarkdown({
  content,
  streaming = false,
  className,
  mathPlugins,
  mermaidRenderer,
  onSecurityViolation,
}: StreamingMarkdownProps) {
  const needsMath = mathPlugins === undefined && MATH_SYNTAX_RE.test(content);
  const [loadedMath, setLoadedMath] = React.useState<MathPluginPair | null>(() =>
    cachedFallbackMathPlugins !== undefined ? cachedFallbackMathPlugins : null,
  );

  React.useEffect(() => {
    if (!needsMath || cachedFallbackMathPlugins !== undefined) {
      return;
    }
    let cancelled = false;
    void resolveOptionalMathPlugins().then((pair) => {
      if (!cancelled) {
        setLoadedMath(pair);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [needsMath]);

  const activeMath: MathPluginPair | null =
    mathPlugins !== undefined ? mathPlugins : needsMath ? loadedMath : null;

  const remarkPlugins = React.useMemo<
    NonNullable<React.ComponentProps<typeof Markdown>['remarkPlugins']>
  >(() => (activeMath ? [remarkGfm, activeMath.remarkMath] : [remarkGfm]), [activeMath]);

  const rehypePlugins = React.useMemo<
    NonNullable<React.ComponentProps<typeof Markdown>['rehypePlugins']>
  >(
    () =>
      activeMath
        ? [
            [rehypeSanitize, hopeSanitizeSchema],
            [activeMath.rehypeKatex, HOPE_KATEX_OPTIONS],
          ]
        : [[rehypeSanitize, hopeSanitizeSchema]],
    [activeMath],
  );

  const components = React.useMemo<Components>(
    () => ({
      a({ node, href, children, className: linkClassName, ...props }) {
        void node;
        const external = isExternalHref(href);
        return (
          <a
            {...props}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer nofollow' : undefined}
            className={cn(
              'text-primary-text underline underline-offset-2 hover:opacity-80',
              linkClassName,
            )}
          >
            {children}
          </a>
        );
      },
      pre({ node, children }) {
        const firstChild = node?.children?.[0];
        if (firstChild && firstChild.type === 'element' && firstChild.tagName === 'code') {
          const child = React.Children.only(children);
          if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(child)) {
            const codeClass = child.props.className ?? '';
            const match = /language-([^\s]+)/.exec(codeClass);
            const lang = match?.[1];
            const rawCode = extractTextFromChildren(child.props.children).replace(/\n$/, '');
            if (lang?.toLowerCase() === 'mermaid' && mermaidRenderer && !streaming) {
              return (
                <MermaidDiagramBlock
                  code={rawCode}
                  renderer={mermaidRenderer}
                  onSecurityViolation={onSecurityViolation}
                />
              );
            }
            return <CodeBlock code={rawCode} language={lang} streaming={streaming} />;
          }
        }
        return (
          <pre className="my-2 overflow-x-auto rounded-md border border-line bg-code p-3 font-mono text-sm text-fg">
            {children}
          </pre>
        );
      },
      code({ node, className: codeClassName, children, ...props }) {
        void node;
        return (
          <code
            {...props}
            className={cn(
              'rounded-sm border border-line bg-code px-1.5 py-0.5 font-mono text-xs text-fg',
              codeClassName,
            )}
          >
            {children}
          </code>
        );
      },
      table({ node, className: tableClassName, children, ...props }) {
        void node;
        return (
          <div className="my-2 overflow-x-auto">
            <table
              {...props}
              className={cn('w-full border-collapse text-left text-sm', tableClassName)}
            >
              {children}
            </table>
          </div>
        );
      },
      th({ node, className: thClassName, children, ...props }) {
        void node;
        return (
          <th
            {...props}
            className={cn(
              'border border-line bg-panel-2 px-3 py-1.5 font-semibold text-fg',
              thClassName,
            )}
          >
            {children}
          </th>
        );
      },
      td({ node, className: tdClassName, children, ...props }) {
        void node;
        return (
          <td {...props} className={cn('border border-line px-3 py-1.5 text-fg', tdClassName)}>
            {children}
          </td>
        );
      },
      blockquote({ node, className: quoteClassName, children, ...props }) {
        void node;
        return (
          <blockquote
            {...props}
            className={cn('my-2 border-l-2 border-line pl-3 text-fg-muted italic', quoteClassName)}
          >
            {children}
          </blockquote>
        );
      },
      p({ node, className: pClassName, children, ...props }) {
        void node;
        return (
          <p {...props} className={cn('my-1.5 leading-relaxed', pClassName)}>
            {children}
          </p>
        );
      },
      ul({ node, className: ulClassName, children, ...props }) {
        void node;
        return (
          <ul {...props} className={cn('my-1.5 list-disc pl-5 space-y-1', ulClassName)}>
            {children}
          </ul>
        );
      },
      ol({ node, className: olClassName, children, ...props }) {
        void node;
        return (
          <ol {...props} className={cn('my-1.5 list-decimal pl-5 space-y-1', olClassName)}>
            {children}
          </ol>
        );
      },
    }),
    [mermaidRenderer, onSecurityViolation, streaming],
  );

  return (
    <div className={cn('text-sm leading-relaxed text-fg', className)}>
      <Markdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        urlTransform={defaultUrlTransform}
        components={components}
      >
        {content}
      </Markdown>
    </div>
  );
}
StreamingMarkdown.displayName = 'StreamingMarkdown';
