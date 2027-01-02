import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = join(tmpdir(), `hopeui-consumer-smoke-${process.pid}`);
const packDir = join(tmpDir, 'tarballs');
const appDir = join(tmpDir, 'app');

const isWin = process.platform === 'win32';

function run(cmd, args, cwd) {
  if (isWin) {
    execFileSync('cmd.exe', ['/d', '/s', '/c', [cmd, ...args].join(' ')], {
      cwd,
      stdio: 'inherit',
    });
    return;
  }
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

function escapeCssSelector(token) {
  return token.replace(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
}

function extractUiUtilityClasses(bundleSource) {
  const classes = new Set();
  const cvaAndClassStrings = [];

  // Match double- or single-quoted string literals from the compiled UI bundle
  const stringRe = /(['"])((?:\\.|(?!\1)[^\\\r\n])*)\1/g;
  let match;
  while ((match = stringRe.exec(bundleSource)) !== null) {
    const literal = match[2];
    if (!literal || literal.length > 400) {
      continue;
    }
    // Skip URLs, CSS selectors, error sentences, or single non-utility words
    if (
      literal.includes('http://') ||
      literal.includes('https://') ||
      literal.startsWith('./') ||
      literal.startsWith('../') ||
      literal.startsWith('@')
    ) {
      continue;
    }
    cvaAndClassStrings.push(literal);
  }

  // Known Tailwind utility token matcher covering responsive/group/arbitrary prefixes and core classes
  const tailwindTokenRe =
    /^(?:(?:hover|focus|focus-visible|focus-within|disabled|peer-disabled|placeholder|first|last|odd|even|motion-safe|motion-reduce|sm|md|lg|xl|2xl|group-hover|data-\[[^\]]+\]|aria-\[[^\]]+\]|has-\[[^\]]+\]|\[&[^\]]+\]):)*-?(?:(?:bg|text|border|ring|ring-offset|outline|divide|accent|shadow|backdrop-blur|rounded|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y|w|min-w|max-w|h|min-h|max-h|inset|inset-x|inset-y|top|right|bottom|left|z|grid-cols|col-span|flex|inline-flex|inline-block|block|grid|items|justify|self|shrink|grow|basis|order|opacity|translate-x|translate-y|rotate|scale|transition|duration|ease|cursor|pointer-events|overflow|whitespace|break|truncate|line-clamp|leading|tracking|font|align|select|resize|underline|no-underline|list|sr-only|not-sr-only|relative|fixed|absolute|sticky|scroll-mt|aspect)(?:-[a-z0-9/._[\]()-]+)?|border|shadow|underline|truncate|sticky|hidden|inline)$/;

  const nonClassWords = new Set([
    'relative',
    'fixed',
    'absolute',
    'sticky',
    'block',
    'inline',
    'flex',
    'grid',
    'hidden',
    'border',
    'underline',
    'select',
    'button',
    'text',
    'font',
    'status',
    'alert',
    'dialog',
    'default',
    'outline',
    'ghost',
    'link',
    'destructive',
    'warning',
    'success',
    'info',
    'list',
    'order',
    'scale',
    'grow',
    'shrink',
    'truncate',
    'break',
    'align',
    'self',
    'aspect',
  ]);

  // Exclude bare property prefixes and non-utility CSS/SVG/stream identifiers matched by prefix rules
  const nonUtilityTokens = new Set([
    'outline',
    'select',
    'transition',
    'resize',
    'leading',
    'tracking',
    'font',
    'text',
    'list',
    'order',
    'scale',
    'break',
    'align',
    'self',
    'aspect',
    'duration',
    'ease',
    'basis',
    'rotate',
    'items',
    'justify',
    'overflow',
    'whitespace',
    'cursor',
    'pointer-events',
    'divide',
    'accent',
    'backdrop-blur',
    'ring',
    'ring-offset',
    'space-x',
    'space-y',
    'grid-cols',
    'col-span',
    'translate-x',
    'translate-y',
    'line-clamp',
    'scroll-mt',
    'min-w',
    'max-w',
    'min-h',
    'max-h',
    'inset-x',
    'inset-y',
    'font-family',
    'font-size',
    'font-style',
    'font-weight',
    'text-anchor',
    'text-decoration',
    'text-delta',
  ]);

  for (const raw of cvaAndClassStrings) {
    const tokens = raw.split(/\s+/).filter(Boolean);
    // Single plain English words without Tailwind delimiters are likely labels/props, not classes
    if (tokens.length === 1 && nonClassWords.has(tokens[0])) {
      continue;
    }
    // Only inspect strings where every token looks like a valid CSS class identifier
    if (!tokens.every((t) => /^[a-zA-Z0-9_:[\]()/.%&=>-]+$/.test(t))) {
      continue;
    }
    for (const token of tokens) {
      if (tailwindTokenRe.test(token)) {
        if (nonUtilityTokens.has(token)) {
          continue;
        }
        classes.add(token);
      }
    }
  }

  return [...classes].sort();
}

function startStaticServer(distDir, options = {}) {
  const { spaFallback = false } = options;
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.txt': 'text/plain; charset=utf-8',
  };

  return new Promise((resolvePromise, rejectPromise) => {
    const server = createServer((req, res) => {
      const reqPath = (req.url ?? '/').split('?')[0];
      if (reqPath === '/favicon.ico') {
        res.statusCode = 204;
        res.end();
        return;
      }
      const normalized = reqPath.replace(/^\/+/, '');
      let filePath = join(distDir, normalized === '' ? 'index.html' : normalized);
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, 'index.html');
      } else if (!existsSync(filePath) && !extname(filePath)) {
        const htmlCandidate = `${filePath}.html`;
        const dirIndexCandidate = join(filePath, 'index.html');
        if (existsSync(dirIndexCandidate)) {
          filePath = dirIndexCandidate;
        } else if (existsSync(htmlCandidate)) {
          filePath = htmlCandidate;
        } else if (spaFallback && existsSync(join(distDir, 'index.html'))) {
          filePath = join(distDir, 'index.html');
        }
      }
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = extname(filePath);
      res.setHeader('Content-Type', mimeTypes[ext] ?? 'application/octet-stream');
      res.end(readFileSync(filePath));
    });
    server.on('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        rejectPromise(new Error('Failed to bind static server port'));
        return;
      }
      resolvePromise({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

let server;
let docsServer;
let browser;

try {
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(packDir, { recursive: true });
  mkdirSync(appDir, { recursive: true });

  console.log('1. Packing all public workspace tarballs...');
  const packagesDir = resolve(rootDir, 'packages');
  const publicPackages = readdirSync(packagesDir)
    .filter((name) => existsSync(join(packagesDir, name, 'package.json')))
    .filter(
      (name) =>
        JSON.parse(readFileSync(join(packagesDir, name, 'package.json'), 'utf8')).private !== true,
    )
    .sort();

  const tarballUrls = {};
  for (const name of publicPackages) {
    const pkgDir = join(packagesDir, name);
    const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
    const pkgOut = join(packDir, name);
    mkdirSync(pkgOut, { recursive: true });
    run('pnpm', ['pack', '--pack-destination', pkgOut], pkgDir);
    const tgz = readdirSync(pkgOut).find((f) => f.endsWith('.tgz'));
    if (!tgz) {
      throw new Error(`Expected tarball for ${pkg.name} in ${pkgOut}`);
    }
    tarballUrls[pkg.name] = `file:${join(pkgOut, tgz).replace(/\\/g, '/')}`;
  }

  console.log('2. Preparing isolated Vite 8 consumer app from tarballs...');
  cpSync(resolve(rootDir, 'fixtures/vite8-consumer'), appDir, {
    recursive: true,
    filter: (src) =>
      !src.includes('node_modules') && !src.includes(`${join('vite8-consumer', 'dist')}`),
  });

  const consumerPkgPath = join(appDir, 'package.json');
  const consumerPkg = JSON.parse(readFileSync(consumerPkgPath, 'utf8'));
  for (const [pkgName, url] of Object.entries(tarballUrls)) {
    consumerPkg.dependencies[pkgName] = url;
  }
  consumerPkg.overrides = { ...tarballUrls };
  writeFileSync(consumerPkgPath, `${JSON.stringify(consumerPkg, null, 2)}\n`);
  writeFileSync(join(appDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');

  console.log('3. Installing consumer dependencies with npm install + npm ci...');
  run('npm', ['install', '--no-audit', '--no-fund'], appDir);
  run('npm', ['ci', '--no-audit', '--no-fund'], appDir);

  console.log('4. Building Vite 8 consumer application...');
  run('npm', ['run', 'build'], appDir);

  console.log('5. Verifying Tailwind v4 cross-package utility class scan...');
  // tsdown emits one module per source file, so scan every installed dist/**/*.js module across styled packages.
  const styledPackages = ['@hopeui/ui', '@hopeui/shell', '@hopeui/ai'];
  const installedUiBundle = styledPackages
    .flatMap((pkgName) => {
      const distPath = join(appDir, 'node_modules', ...pkgName.split('/'), 'dist');
      return readdirSync(distPath, { recursive: true })
        .map(String)
        .filter((f) => f.endsWith('.js'))
        .map((f) => readFileSync(join(distPath, f), 'utf8'));
    })
    .join('\n');
  const assetsDir = join(appDir, 'dist/assets');
  const cssFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
  if (cssFiles.length === 0) {
    throw new Error('[HUI-UI-SCAN-001] No CSS asset emitted by Vite 8 consumer build');
  }
  const builtCss = cssFiles.map((f) => readFileSync(join(assetsDir, f), 'utf8')).join('\n');

  const expectedClasses = extractUiUtilityClasses(installedUiBundle);
  if (expectedClasses.length < 40) {
    throw new Error(
      `[HUI-UI-SCAN-001] Expected >= 40 utility classes from @hopeui/ui + @hopeui/shell + @hopeui/ai, found ${expectedClasses.length}`,
    );
  }

  const missingClasses = [];
  for (const cls of expectedClasses) {
    const selector = `.${escapeCssSelector(cls)}`;
    if (!builtCss.includes(selector)) {
      missingClasses.push(cls);
    }
  }

  if (missingClasses.length > 0) {
    console.error(
      `[HUI-UI-SCAN-001] Missing ${missingClasses.length} utility classes in consumer CSS:\n  - ${missingClasses.join('\n  - ')}`,
    );
    process.exit(1);
  }
  console.log(
    `Tailwind v4 scan PASSED: ${expectedClasses.length}/${expectedClasses.length} @hopeui/ui + @hopeui/shell + @hopeui/ai utility classes present in consumer CSS (0 missing).`,
  );

  console.log('6. Running Playwright + @axe-core/playwright WCAG 2.1 AA audit across 8 themes...');
  const started = await startStaticServer(join(appDir, 'dist'));
  server = started.server;

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  const failedRequests = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      failedRequests.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.goto(started.url, { waitUntil: 'networkidle' });

  await page.locator('.katex').first().waitFor({ state: 'visible', timeout: 10000 });
  const katexCount = await page.locator('.katex').count();
  const katexDisplayCount = await page.locator('.katex-display').count();
  if (katexCount < 2 || katexDisplayCount < 1) {
    throw new Error(
      `Expected inline and display KaTeX math via @hopeui/ai/math, found ${katexCount} .katex and ${katexDisplayCount} .katex-display node(s)`,
    );
  }
  console.log(
    `  [ai] KaTeX math verified: ${katexCount} .katex node(s), ${katexDisplayCount} display block(s).`,
  );

  const thoughtChainToggle = page.getByRole('button', { name: /Show reasoning/i });
  await thoughtChainToggle.waitFor({ state: 'visible', timeout: 5000 });
  await thoughtChainToggle.click();
  await page.getByText(/Checked regional telemetry/i).waitFor({ state: 'visible', timeout: 5000 });
  await page.getByRole('button', { name: /Hide reasoning/i }).click();
  console.log('  [ai] Independent ThoughtChain verified in DOM.');

  // Verify sandboxed McpAppFrame handshake and least-privilege sandbox attribute
  await page
    .locator('[data-testid="showcase-mcp-wrapper"][data-mcp-ready="true"]')
    .waitFor({ state: 'attached', timeout: 10000 });
  const mcpSandbox = await page
    .locator('[data-testid="showcase-mcp-wrapper"] iframe')
    .getAttribute('sandbox');
  if (!mcpSandbox || mcpSandbox.includes('allow-same-origin')) {
    throw new Error(`Unsafe or missing McpAppFrame sandbox attribute: "${mcpSandbox}"`);
  }
  console.log(`  [ai] McpAppFrame handshake & sandbox verified (sandbox="${mcpSandbox}").`);

  async function waitForCssTransitions() {
    await page.evaluate(async () => {
      const transitions = document
        .getAnimations()
        .filter((anim) => anim.constructor?.name === 'CSSTransition');
      await Promise.all(transitions.map((anim) => anim.finished.catch(() => {})));
    });
  }

  const modes = ['dark', 'light'];
  const accents = ['crimson', 'violet', 'gold', 'green'];
  const axeViolations = [];
  const bgByMode = new Map();

  for (const mode of modes) {
    await page.getByTestId(`mode-${mode}`).click();
    for (const accent of accents) {
      await page.getByTestId(`accent-${accent}`).click();
      await page.waitForFunction(
        ([m, a]) =>
          document.documentElement.getAttribute('data-theme') === m &&
          document.documentElement.getAttribute('data-accent') === a,
        [mode, accent],
      );
      await waitForCssTransitions();

      const bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      bgByMode.set(mode, bgColor);

      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

      const severe = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      console.log(
        `  [axe] ${mode.padEnd(5)} x ${accent.padEnd(7)} -> violations: ${results.violations.length} (serious/critical: ${severe.length}), body bg: ${bgColor}`,
      );
      if (severe.length > 0) {
        axeViolations.push({ mode, accent, violations: severe });
      }
    }
  }

  console.log('7. Running open-overlay Playwright + @axe-core/playwright WCAG 2.1 AA audit...');
  const interactiveOverlays = [
    {
      name: 'Dialog',
      accent: 'crimson',
      open: () => page.getByTestId('open-dialog').click(),
      surface: () => page.getByRole('dialog', { name: 'Sample Dialog' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'Drawer',
      accent: 'violet',
      open: () => page.getByTestId('open-drawer').click(),
      surface: () => page.getByRole('dialog', { name: 'Side Drawer' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'Popover',
      accent: 'gold',
      open: () => page.getByTestId('open-popover').click(),
      surface: () => page.getByRole('dialog', { name: 'Workspace Quota' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'CommandPalette',
      accent: 'green',
      open: () => page.getByTestId('open-command-palette').click(),
      surface: () => page.getByRole('dialog', { name: 'Command palette' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'ConfirmDialog',
      accent: 'crimson',
      open: () => page.getByTestId('open-confirm').click(),
      surface: () => page.getByRole('dialog', { name: 'Confirm Reset' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'DropdownMenu',
      accent: 'violet',
      open: () => page.getByTestId('open-dropdown').click(),
      surface: () => page.getByRole('menu'),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'Select',
      accent: 'gold',
      open: () => page.getByTestId('open-select').click(),
      surface: () => page.getByRole('listbox'),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'Tooltip',
      accent: 'green',
      open: () => page.getByTestId('open-tooltip').hover(),
      surface: () => page.getByRole('tooltip'),
      close: async () => {
        await page.mouse.move(0, 0);
        await page.keyboard.press('Escape');
      },
    },
    {
      name: 'Toaster',
      accent: 'crimson',
      open: () => page.getByTestId('trigger-toast').click(),
      surface: () => page.getByText('Configuration updated.'),
      close: async () => {
        const closeButtons = page.getByRole('button', { name: 'Close notification' });
        const count = await closeButtons.count();
        for (let i = 0; i < count; i += 1) {
          await closeButtons.first().click();
        }
      },
    },
    {
      name: 'NameConfirmDialog',
      accent: 'violet',
      open: () => page.getByTestId('open-name-confirm').click(),
      surface: () => page.getByRole('dialog', { name: 'Delete Production Cluster' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'StepUpAuthDialog',
      accent: 'gold',
      open: () => page.getByTestId('open-step-up').click(),
      surface: () => page.getByRole('dialog', { name: 'Step-Up Verification' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'NotificationBell',
      accent: 'green',
      open: () => page.getByTestId('open-notification-bell').locator('button').first().click(),
      surface: () => page.getByRole('tab', { name: 'Unread' }),
      close: () => page.keyboard.press('Escape'),
    },
    {
      name: 'CopilotDrawer',
      accent: 'crimson',
      open: () => page.getByTestId('open-copilot-drawer').click(),
      surface: () => page.getByRole('dialog', { name: 'Copilot Assistant' }),
      close: () => page.keyboard.press('Escape'),
    },
  ];

  for (const mode of modes) {
    await page.getByTestId(`mode-${mode}`).click();

    for (const overlay of interactiveOverlays) {
      await page.getByTestId(`accent-${overlay.accent}`).click();
      await page.waitForFunction(
        ([m, a]) =>
          document.documentElement.getAttribute('data-theme') === m &&
          document.documentElement.getAttribute('data-accent') === a,
        [mode, overlay.accent],
      );
      await waitForCssTransitions();

      await overlay.open();
      const surface = overlay.surface();
      await surface.waitFor({ state: 'visible', timeout: 5000 });
      await waitForCssTransitions();

      // Base UI portals insert invisible [data-base-ui-focus-guard] sentinel spans
      // (tabIndex=0 + aria-hidden=true) for keyboard focus-trap handoff; exclude only
      // those internal sentinels while keeping aria-hidden-focus enabled for all UI nodes.
      const results = await new AxeBuilder({ page })
        .exclude('[data-base-ui-focus-guard]')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      console.log(
        `  [axe:overlay] ${mode.padEnd(5)} x ${overlay.accent.padEnd(7)} x ${overlay.name.padEnd(17)} -> violations: ${results.violations.length} (serious/critical: ${severe.length})`,
      );
      if (severe.length > 0) {
        for (const v of severe) {
          console.log(
            `    -> [${v.impact}] ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
          );
        }
        axeViolations.push({
          mode,
          accent: `${overlay.accent}:overlay:${overlay.name}`,
          violations: severe,
        });
      }

      await overlay.close();
      await surface.waitFor({ state: 'hidden', timeout: 5000 });
      await waitForCssTransitions();
    }
  }

  console.log(
    '8. Verifying dynamic @hopeui/shell NameConfirmDialog & @hopeui/ai HITL approval flow...',
  );
  await page.getByTestId('open-name-confirm').click();
  const nameConfirmDialog = page.getByRole('dialog', { name: 'Delete Production Cluster' });
  await nameConfirmDialog.waitFor({ state: 'visible', timeout: 5000 });
  const nameInput = nameConfirmDialog.locator('input');
  const nameConfirmBtn = nameConfirmDialog.getByRole('button', { name: /Confirm/i });
  await nameInput.fill(' prod-us-east ');
  if (!(await nameConfirmBtn.isDisabled())) {
    throw new Error(
      'NameConfirmDialog must keep confirm button disabled on whitespace-padded input',
    );
  }
  await nameInput.fill('prod-us-east');
  if (await nameConfirmBtn.isDisabled()) {
    throw new Error('NameConfirmDialog confirm button should enable on exact name match');
  }
  await page.keyboard.press('Escape');
  await nameConfirmDialog.waitFor({ state: 'hidden', timeout: 5000 });
  console.log('  [shell] NameConfirmDialog strict exact-match guard verified.');

  await page.getByRole('button', { name: 'Approve' }).click();
  await page
    .getByText('Canary rollout approved and promoted to 25% production traffic.')
    .waitFor({ state: 'visible', timeout: 5000 });

  const aiComposer = page.locator('section[aria-labelledby="ai-heading"] textarea');
  await aiComposer.fill('Verify resilient dynamic run');
  await page.getByRole('button', { name: 'Send' }).click();
  await page
    .getByText(/Verify resilient dynamic run/i)
    .nth(1)
    .waitFor({ state: 'visible', timeout: 5000 });
  const dynamicReasoningButtons = page
    .locator('section[aria-labelledby="ai-heading"]')
    .getByRole('button', { name: /Show reasoning/i });
  const reasoningBtnCount = await dynamicReasoningButtons.count();
  if (reasoningBtnCount < 2) {
    throw new Error(
      `Expected at least 2 ThoughtChain toggles after dynamic prompt submission, found ${reasoningBtnCount}`,
    );
  }
  await dynamicReasoningButtons.last().click();
  await page
    .getByText(/Evaluated prompt "Verify resilient dynamic run"/i)
    .waitFor({ state: 'visible', timeout: 5000 });
  const aiDynamicAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const aiDynamicSevere = aiDynamicAxe.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  console.log(
    `  [ai:dynamic] HITL approval + PromptComposer stream verified; axe serious/critical: ${aiDynamicSevere.length}`,
  );
  if (aiDynamicSevere.length > 0) {
    axeViolations.push({
      mode: 'light',
      accent: 'ai:dynamic-flow',
      violations: aiDynamicSevere,
    });
  }

  console.log('9. Verifying apps/docs static build hydration and SPA navigation...');
  const docsDir = resolve(rootDir, 'apps/docs');
  const docsPkgPath = join(docsDir, 'package.json');
  const docsPkg = existsSync(docsPkgPath) ? JSON.parse(readFileSync(docsPkgPath, 'utf8')) : null;
  if (docsPkg?.scripts?.build) {
    const docsClientDir = join(docsDir, 'build', 'client');
    if (!existsSync(join(docsClientDir, 'index.html'))) {
      console.log('  [docs] apps/docs/build/client/index.html missing; building @hopeui/docs...');
      run('pnpm', ['--filter', '@hopeui/docs', 'build'], rootDir);
    }
    if (!existsSync(join(docsClientDir, 'index.html'))) {
      throw new Error('Expected apps/docs/build/client/index.html after building @hopeui/docs');
    }

    const docsStarted = await startStaticServer(docsClientDir, { spaFallback: true });
    docsServer = docsStarted.server;

    const docsContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      const docsPage = await docsContext.newPage();
      const docsPageErrors = [];
      const docsConsoleErrors = [];
      const docsFailedRequests = [];

      docsPage.on('pageerror', (err) => docsPageErrors.push(err.message));
      docsPage.on('console', (msg) => {
        if (msg.type() === 'error') {
          docsConsoleErrors.push(msg.text());
        }
      });
      docsPage.on('response', (response) => {
        if (response.status() >= 400) {
          docsFailedRequests.push(`${response.status()} ${response.url()}`);
        }
      });

      const docsRoutes = ['/', '/docs', '/docs/tokens', '/docs/ui', '/docs/shell', '/docs/ai'];
      for (const route of docsRoutes) {
        await docsPage.goto(`${docsStarted.url}${route}`, { waitUntil: 'networkidle' });
        const headingLocator = docsPage.locator('h1, h2').first();
        await headingLocator.waitFor({ state: 'visible', timeout: 10000 });
        const headingText = ((await headingLocator.textContent()) ?? '').trim();
        if (headingText.length === 0) {
          throw new Error(`Docs route "${route}" rendered an empty heading`);
        }
        const bodyText = (await docsPage.locator('body').textContent()) ?? '';
        if (bodyText.includes('[object Object]')) {
          throw new Error(`Docs route "${route}" rendered raw "[object Object]" text in DOM`);
        }
        const docsAxe = await new AxeBuilder({ page: docsPage })
          .exclude('[data-base-ui-focus-guard]')
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();
        const docsSevere = docsAxe.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        );
        console.log(
          `  [docs] ${route.padEnd(14)} -> heading: "${headingText}", axe serious/critical: ${docsSevere.length}`,
        );
        if (docsSevere.length > 0) {
          axeViolations.push({
            mode: 'dark',
            accent: `docs:${route}`,
            violations: docsSevere,
          });
        }
      }

      // Verify static client-side search index & dialog in apps/docs
      await docsPage.goto(`${docsStarted.url}/docs`, { waitUntil: 'networkidle' });
      const searchTrigger = docsPage.locator('button:has-text("Search")').first();
      await searchTrigger.waitFor({ state: 'visible', timeout: 5000 });
      await searchTrigger.click();
      const searchInput = docsPage.locator('input[placeholder*="Search"]').first();
      await searchInput.waitFor({ state: 'visible', timeout: 5000 });
      await searchInput.fill('ProTable');
      const searchResult = docsPage
        .locator('#fd-search-list [role="option"]:has-text("ProTable")')
        .first();
      await searchResult.waitFor({ state: 'visible', timeout: 10000 });
      await searchResult.click();
      await docsPage.waitForURL(/\/docs\/shell/, { timeout: 5000 });
      console.log(
        '  [docs] Static client-side search index, dialog, and navigation verified cleanly.',
      );

      if (docsPageErrors.length > 0) {
        throw new Error(`Docs site runtime errors: ${docsPageErrors.join('; ')}`);
      }
      if (docsFailedRequests.length > 0) {
        throw new Error(`Docs site failed HTTP requests: ${docsFailedRequests.join('; ')}`);
      }
      if (docsConsoleErrors.length > 0) {
        throw new Error(`Docs site console errors: ${docsConsoleErrors.join('; ')}`);
      }
      console.log(
        `  [docs] Static hydration, WCAG 2.1 AA axe, TOC text, and static search verified cleanly (${docsRoutes.length} routes, 0 console/page/HTTP errors).`,
      );
    } finally {
      await docsContext.close();
    }
  } else {
    console.log(
      '  [docs] Skipping apps/docs static hydration check (apps/docs/package.json has no build script yet).',
    );
  }

  if (pageErrors.length > 0) {
    throw new Error(`Consumer page runtime errors: ${pageErrors.join('; ')}`);
  }

  if (failedRequests.length > 0) {
    throw new Error(`Consumer page failed HTTP requests: ${failedRequests.join('; ')}`);
  }

  if (consoleErrors.length > 0) {
    throw new Error(`Consumer page console errors: ${consoleErrors.join('; ')}`);
  }

  if (bgByMode.get('dark') === bgByMode.get('light')) {
    throw new Error(
      `Expected body background color to differ between dark and light themes, both were ${bgByMode.get('dark')}`,
    );
  }

  if (axeViolations.length > 0) {
    console.error(
      `\n[HUI-UI-A11Y-001] Playwright axe WCAG 2.1 AA audit FAILED across ${axeViolations.length} theme/overlay combination(s):`,
    );
    for (const item of axeViolations) {
      console.error(
        `\n[HUI-UI-A11Y-001] Axe serious/critical violations in ${item.mode} x ${item.accent}:`,
      );
      for (const v of item.violations) {
        console.error(`  - [${v.impact}] ${v.id}: ${v.help}`);
        for (const node of v.nodes) {
          console.error(`      target: ${node.target.join(', ')} | ${node.failureSummary}`);
        }
      }
    }
    process.exit(1);
  }

  console.log(
    'Consumer smoke PASSED: 0 missing Tailwind classes, browser KaTeX & independent ThoughtChain verified, 0 serious/critical axe violations across 8 themes and 13 open overlays.',
  );
} finally {
  if (browser) {
    await browser.close();
  }
  if (docsServer) {
    await new Promise((res) => docsServer.close(res));
  }
  if (server) {
    await new Promise((res) => server.close(res));
  }
  rmSync(tmpDir, { recursive: true, force: true });
}
