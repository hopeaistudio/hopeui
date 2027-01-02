// SPDX-License-Identifier: MIT
'use client';

import { CopyButton, cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import { jsx, jsxs } from 'react/jsx-runtime';
import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import {
  createCssVariablesTheme,
  createHighlighterCore,
  type HighlighterCore,
  type LanguageRegistration,
} from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

/**
 * Whitelisted Shiki syntax languages loaded on demand via the pure-JS RegExp engine
 * (zero WASM). Unknown languages safely fall back to plain `text`.
 */
export const SUPPORTED_CODE_LANGUAGES = [
  'ts',
  'tsx',
  'js',
  'jsx',
  'json',
  'bash',
  'shell',
  'python',
  'go',
  'rust',
  'java',
  'sql',
  'yaml',
  'html',
  'css',
  'markdown',
  'diff',
  'dockerfile',
  'toml',
  'xml',
  'c',
  'cpp',
  'php',
] as const;

/** Union of the 23 whitelisted syntax highlighting language identifiers. */
export type SupportedCodeLanguage = (typeof SUPPORTED_CODE_LANGUAGES)[number];

type LangModule = LanguageRegistration[] | { default: LanguageRegistration[] };

const LANGUAGE_LOADERS: Record<SupportedCodeLanguage, () => Promise<LangModule>> = {
  ts: () => import('shiki/langs/ts.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  js: () => import('shiki/langs/js.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  bash: () => import('shiki/langs/bash.mjs'),
  shell: () => import('shiki/langs/shell.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  dockerfile: () => import('shiki/langs/dockerfile.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  php: () => import('shiki/langs/php.mjs'),
};

const LANGUAGE_ALIASES: Record<string, SupportedCodeLanguage> = {
  typescript: 'ts',
  javascript: 'js',
  sh: 'shell',
  zsh: 'shell',
  py: 'python',
  yml: 'yaml',
  md: 'markdown',
  rs: 'rust',
  docker: 'dockerfile',
  'c++': 'cpp',
  cxx: 'cpp',
  cc: 'cpp',
};

const SUPPORTED_LANGUAGE_SET = new Set<string>(SUPPORTED_CODE_LANGUAGES);
const STREAMING_HIGHLIGHT_DEBOUNCE_MS = 300;

/** Normalizes a code fence language tag to a whitelisted language or `'text'`. */
export function resolveCodeLanguage(language?: string): SupportedCodeLanguage | 'text' {
  if (!language) {
    return 'text';
  }
  const normalized = language.trim().toLowerCase();
  if (SUPPORTED_LANGUAGE_SET.has(normalized)) {
    return normalized as SupportedCodeLanguage;
  }
  const aliased = LANGUAGE_ALIASES[normalized];
  return aliased ?? 'text';
}

let highlighterPromise: Promise<HighlighterCore> | null = null;
const loadedLanguages = new Set<string>();
const pendingLanguageLoads = new Map<string, Promise<void>>();

function getHighlighterSingleton(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    const theme = createCssVariablesTheme({
      name: 'hopeui',
      variablePrefix: '--shiki-',
      fontStyle: true,
    });
    highlighterPromise = createHighlighterCore({
      themes: [theme],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    });
  }
  return highlighterPromise;
}

async function ensureLanguageLoaded(
  highlighter: HighlighterCore,
  lang: SupportedCodeLanguage | 'text',
): Promise<void> {
  if (lang === 'text' || loadedLanguages.has(lang)) {
    return;
  }
  const inFlight = pendingLanguageLoads.get(lang);
  if (inFlight) {
    await inFlight;
    return;
  }
  const loadPromise = (async () => {
    const mod = await LANGUAGE_LOADERS[lang]();
    const grammar = Array.isArray(mod) ? mod : mod.default;
    await highlighter.loadLanguage(grammar);
    loadedLanguages.add(lang);
  })().finally(() => {
    pendingLanguageLoads.delete(lang);
  });
  pendingLanguageLoads.set(lang, loadPromise);
  await loadPromise;
}

function renderHighlightedPre(props: React.HTMLAttributes<HTMLPreElement>) {
  const { className, ...rest } = props;
  return (
    <pre
      {...rest}
      className={cn('m-0 overflow-x-auto p-3 font-mono text-sm leading-relaxed', className)}
    />
  );
}

/** Props for the syntax-highlighted {@link CodeBlock} component. */
export interface CodeBlockProps {
  code: string;
  language?: string;
  streaming?: boolean;
  filename?: string;
  showCopyButton?: boolean;
  className?: string;
}

/**
 * Renders a syntax-highlighted code block using Shiki's JS RegExp engine and CSS variables
 * mapped to `@hopeui/tokens`. Outputs pure React elements via `codeToHast` + `toJsxRuntime`
 * (zero `dangerouslySetInnerHTML`) and debounces highlighting during streaming updates.
 */
export function CodeBlock({
  code,
  language,
  streaming = false,
  filename,
  showCopyButton = true,
  className,
}: CodeBlockProps) {
  const { messages } = useHope();
  const resolvedLang = resolveCodeLanguage(language);
  const [highlighted, setHighlighted] = React.useState<{
    code: string;
    lang: string;
    node: React.ReactElement;
  } | null>(null);

  React.useEffect(() => {
    if (resolvedLang === 'text') {
      return;
    }

    let cancelled = false;

    const runHighlight = async () => {
      try {
        const highlighter = await getHighlighterSingleton();
        await ensureLanguageLoaded(highlighter, resolvedLang);
        if (cancelled) {
          return;
        }
        const hast = highlighter.codeToHast(code, {
          lang: resolvedLang,
          theme: 'hopeui',
        });
        const element = toJsxRuntime(hast, {
          Fragment: React.Fragment,
          jsx,
          jsxs,
          components: {
            pre: renderHighlightedPre,
          },
        }) as React.ReactElement;
        if (!cancelled) {
          setHighlighted({ code, lang: resolvedLang, node: element });
        }
      } catch {
        if (!cancelled) {
          setHighlighted(null);
        }
      }
    };

    if (streaming) {
      const timer = globalThis.setTimeout(() => {
        void runHighlight();
      }, STREAMING_HIGHLIGHT_DEBOUNCE_MS);
      return () => {
        cancelled = true;
        globalThis.clearTimeout(timer);
      };
    }

    void runHighlight();
    return () => {
      cancelled = true;
    };
  }, [code, resolvedLang, streaming]);

  const activeNode =
    resolvedLang !== 'text' &&
    highlighted &&
    highlighted.code === code &&
    highlighted.lang === resolvedLang
      ? highlighted.node
      : null;

  const headerLabel = filename ?? (language?.trim() || 'text');

  return (
    <div
      className={cn(
        'my-2 overflow-hidden rounded-md border border-line bg-code text-fg',
        className,
      )}
      data-language={resolvedLang}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line bg-panel-2 px-3 py-1.5 text-xs text-fg-muted">
        <span className="font-mono">{headerLabel}</span>
        {showCopyButton ? (
          <CopyButton
            value={code}
            copyLabel={messages.ai.copyCode}
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          />
        ) : null}
      </div>
      {activeNode ?? (
        <pre className="m-0 overflow-x-auto p-3 font-mono text-sm leading-relaxed text-fg">
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}
CodeBlock.displayName = 'CodeBlock';
