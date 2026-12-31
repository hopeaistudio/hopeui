import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as React from 'react';
import { renderToString } from 'react-dom/server';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packagesDir = resolve(rootDir, 'packages');

const CLIENT_HOOKS_RE =
  /\b(?:useState|useEffect|useLayoutEffect|useRef|useContext|createContext|useSyncExternalStore|useReducer|useCallback|useMemo|useId|useTransition|useDeferredValue|useActionState|useOptimistic|useImperativeHandle|useInsertionEffect)\b/;
const REACT_IMPORT_RE = /from\s+["']react["']/;
const USE_CLIENT_FIRST_RE = /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*(['"])use client\1\s*;?/;
const RELATIVE_IMPORT_RE =
  /(?:^|\n)\s*(?:import|export)\s+(?:[^'"]*?from\s+)?['"](\.\.?\/[^'"]+)['"]/g;
const CLIENT_BARREL_PACKAGES = new Set(['hooks', 'ui', 'ai']);

function findImportedClientTarget(filePath, distDir, visited = new Set()) {
  if (visited.has(filePath) || !existsSync(filePath)) {
    return null;
  }
  visited.add(filePath);
  const source = readFileSync(filePath, 'utf8');
  RELATIVE_IMPORT_RE.lastIndex = 0;
  const specifiers = [];
  let match;
  while ((match = RELATIVE_IMPORT_RE.exec(source)) !== null) {
    specifiers.push(match[1]);
  }
  for (const specifier of specifiers) {
    const target = resolve(dirname(filePath), specifier);
    const relFromDist = relative(distDir, target);
    if (relFromDist.startsWith('..') || !existsSync(target) || !statSync(target).isFile()) {
      continue;
    }
    const targetSource = readFileSync(target, 'utf8');
    if (USE_CLIENT_FIRST_RE.test(targetSource)) {
      return relFromDist.replace(/\\/g, '/');
    }
    const nested = findImportedClientTarget(target, distDir, visited);
    if (nested) {
      return nested;
    }
  }
  return null;
}

function walkJs(dir, out = []) {
  if (!existsSync(dir)) {
    return out;
  }
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walkJs(full, out);
    } else if (stat.isFile() && entry.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

function listPublicPackages() {
  return readdirSync(packagesDir)
    .filter((name) => existsSync(join(packagesDir, name, 'package.json')))
    .filter(
      (name) =>
        JSON.parse(readFileSync(join(packagesDir, name, 'package.json'), 'utf8')).private !== true,
    )
    .sort();
}

const directiveFailures = [];
const publicPackages = listPublicPackages();

// 1. Verify every dist/**/*.js file importing React hooks/context starts with "use client",
//    and every client entry barrel in packages/{hooks,ui,ai}/dist/entries/*.js preserves
//    leading "use client" whenever it re-exports a "use client" module.
for (const pkgName of publicPackages) {
  const distDir = join(packagesDir, pkgName, 'dist');
  for (const file of walkJs(distDir)) {
    const rel = relative(rootDir, file).replace(/\\/g, '/');
    const source = readFileSync(file, 'utf8');
    if (REACT_IMPORT_RE.test(source) && CLIENT_HOOKS_RE.test(source)) {
      if (!USE_CLIENT_FIRST_RE.test(source)) {
        directiveFailures.push(`${rel}: imports React hooks/context without leading "use client"`);
      }
    }
  }

  if (CLIENT_BARREL_PACKAGES.has(pkgName)) {
    const entriesDir = join(distDir, 'entries');
    if (existsSync(entriesDir)) {
      for (const entry of readdirSync(entriesDir)
        .filter((f) => f.endsWith('.js'))
        .sort()) {
        const entryFile = join(entriesDir, entry);
        const entrySource = readFileSync(entryFile, 'utf8');
        if (USE_CLIENT_FIRST_RE.test(entrySource)) {
          continue;
        }
        const clientTarget = findImportedClientTarget(entryFile, distDir);
        if (clientTarget) {
          const rel = relative(rootDir, entryFile).replace(/\\/g, '/');
          directiveFailures.push(
            `${rel}: re-exports client module "${clientTarget}" without leading "use client"`,
          );
        }
      }
    }
  }
}

if (directiveFailures.length > 0) {
  console.error(
    `[HUI-REL-DIRECTIVE-001] Directive audit FAILED (${directiveFailures.length} file(s)):`,
  );
  for (const item of directiveFailures) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

// 2. Dynamically import every dist/index.js and dist/entries/*.js in pure Node (no window)
let importedEntries = 0;
try {
  for (const pkgName of publicPackages) {
    const distDir = join(packagesDir, pkgName, 'dist');
    const indexFile = join(distDir, 'index.js');
    if (existsSync(indexFile)) {
      await import(pathToFileURL(indexFile).href);
      importedEntries += 1;
    }
    const entriesDir = join(distDir, 'entries');
    if (existsSync(entriesDir)) {
      for (const file of readdirSync(entriesDir).filter((f) => f.endsWith('.js'))) {
        await import(pathToFileURL(join(entriesDir, file)).href);
        importedEntries += 1;
      }
    }
  }

  // 3. Render representative @hopeui/ui and @hopeui/ai primitives via react-dom/server renderToString
  const ui = await import(pathToFileURL(join(packagesDir, 'ui', 'dist', 'index.js')).href);
  const ai = await import(pathToFileURL(join(packagesDir, 'ai', 'dist', 'index.js')).href);
  const locales = await import(
    pathToFileURL(join(packagesDir, 'locales', 'dist', 'index.js')).href
  );

  const tree = React.createElement(
    ui.HopeProvider,
    { locale: 'zh-CN', messages: locales.zhCN },
    React.createElement(
      ui.ToastProvider,
      null,
      React.createElement(
        ui.TooltipProvider,
        null,
        React.createElement(
          'div',
          null,
          React.createElement(ui.SkipLink),
          React.createElement(ui.Heading, { level: 1 }, 'SSR'),
          React.createElement(ui.Text, null, 'Body'),
          React.createElement(ui.Code, null, 'npm'),
          React.createElement(ui.Kbd, null, 'K'),
          React.createElement(ui.Button, null, 'Click'),
          React.createElement(ui.Badge, null, 'OK'),
          React.createElement(ui.StatusPill, null, 'Online'),
          React.createElement(ui.Alert, null, React.createElement(ui.AlertTitle, null, 'Notice')),
          React.createElement(ui.Banner, null, 'Announcement'),
          React.createElement(ui.EmptyState, { description: 'Empty' }),
          React.createElement(ui.Progress, { value: 50 }),
          React.createElement(ui.Skeleton, { className: 'h-4 w-20' }),
          React.createElement(ui.Spinner),
          React.createElement(ui.Separator),
          React.createElement(ui.Avatar, { alt: 'User', fallback: 'U' }),
          React.createElement(ui.Checkbox, { 'aria-label': 'Agree' }),
          React.createElement(ui.Switch, {
            checked: false,
            onCheckedChange: () => {},
            'aria-label': 'Toggle',
          }),
          React.createElement(ui.Input, { 'aria-label': 'Name' }),
          React.createElement(ui.PasswordInput, { 'aria-label': 'Secret' }),
          React.createElement(ui.NumberInput, { 'aria-label': 'Count', defaultValue: 1 }),
          React.createElement(ui.OTPInput, { length: 4 }),
          React.createElement(ui.Slider, { defaultValue: 25, 'aria-label': 'Volume' }),
          React.createElement(ui.SegmentedControl, {
            defaultValue: 'a',
            items: [
              { value: 'a', label: 'A' },
              { value: 'b', label: 'B' },
            ],
          }),
          React.createElement(ui.Breadcrumb, {
            items: [
              { label: 'Home', href: '/' },
              { label: 'Docs', current: true },
            ],
          }),
          React.createElement(ui.Pagination, { page: 1, pageCount: 3, onPageChange: () => {} }),
          React.createElement(ui.CursorPagination, {
            hasPrevious: false,
            hasNext: true,
            onPrevious: () => {},
            onNext: () => {},
          }),
          React.createElement(ui.CopyButton, { value: 'hello' }),
          React.createElement(ui.DataTable, {
            columns: [{ id: 'name', accessorKey: 'name', header: 'Name' }],
            data: [{ name: 'Alpha' }],
          }),
          React.createElement(ai.ThoughtChain, {
            text: 'Checking inputs.',
            startedAt: 1000,
            endedAt: 3000,
          }),
          React.createElement(ai.ThoughtChain, {
            text: 'Expanded trace.',
            startedAt: 1000,
            endedAt: 4000,
            defaultOpen: true,
          }),
          React.createElement(ai.StreamingMarkdown, {
            content:
              'Hello **world**\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n```ts\nconst x = 1;\n```',
          }),
          React.createElement(ai.CodeBlock, { code: 'const ok = true;', language: 'ts' }),
          React.createElement(ai.MessageBubble, {
            message: { id: 'm1', role: 'user', content: 'Hi' },
          }),
          React.createElement(ai.MessageBubble, {
            message: { id: 'm2', role: 'assistant', content: 'Hello from AI' },
          }),
          React.createElement(ai.PromptComposer, { onSend: () => {} }),
          React.createElement(ai.ChatThread, {
            messages: [
              { id: 'c1', role: 'user', content: 'Ping' },
              { id: 'c2', role: 'assistant', content: 'Pong' },
            ],
            onSend: () => {},
          }),
          React.createElement(ui.Toaster),
        ),
      ),
    ),
  );

  const html = renderToString(tree);
  if (!html || html.length < 100) {
    throw new Error('renderToString produced unexpectedly short output');
  }
  // Also verify rendering outside HopeProvider works cleanly
  const bareHtml = renderToString(React.createElement(ui.Button, null, 'Standalone'));
  if (!bareHtml.includes('Standalone')) {
    throw new Error('Standalone renderToString failed');
  }
  const bareAiHtml = renderToString(
    React.createElement(ai.ChatThread, {
      messages: [{ id: 'ssr-1', role: 'assistant', content: 'Hello SSR' }],
    }),
  );
  if (!bareAiHtml.includes('Hello SSR')) {
    throw new Error('Standalone @hopeui/ai renderToString failed');
  }

  console.log(
    `SSR/RSC smoke PASSED: 0 directive violations, ${importedEntries} entry modules imported in Node, renderToString produced ${html.length} bytes.`,
  );
} catch (error) {
  console.error('[HUI-REL-DIRECTIVE-001] SSR smoke FAILED:', error);
  process.exit(1);
}
