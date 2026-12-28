import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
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

  // Known Tailwind utility token matcher covering prefixes, variants, arbitrary values, and core classes
  const tailwindTokenRe =
    /^(?:(?:hover|focus|focus-visible|disabled|peer-disabled|placeholder|motion-safe|motion-reduce|md|xl|data-\[[^\]]+\]):)*-?(?:(?:bg|text|border|ring|ring-offset|outline|divide|accent|shadow|backdrop-blur|rounded|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y|w|min-w|max-w|h|min-h|max-h|inset|inset-y|top|right|bottom|left|z|grid-cols|col-span|flex|inline-flex|inline-block|block|grid|items|justify|shrink|opacity|translate-x|translate-y|transition|cursor|pointer-events|overflow|whitespace|leading|tracking|font|align|select|resize|underline|sr-only|relative|fixed|absolute)(?:-[a-z0-9/._[\]()-]+)?|border|shadow|underline)$/;

  const nonClassWords = new Set([
    'relative',
    'fixed',
    'absolute',
    'block',
    'flex',
    'grid',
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
  ]);

  for (const raw of cvaAndClassStrings) {
    const tokens = raw.split(/\s+/).filter(Boolean);
    // Single plain English words without Tailwind delimiters are likely labels/props, not classes
    if (tokens.length === 1 && nonClassWords.has(tokens[0])) {
      continue;
    }
    // Only inspect strings where every token looks like a valid CSS class identifier
    if (!tokens.every((t) => /^[a-zA-Z0-9_:[\]()/.%-]+$/.test(t))) {
      continue;
    }
    for (const token of tokens) {
      if (tailwindTokenRe.test(token)) {
        // Exclude pure non-utility property names accidentally matched alone
        if (
          token === 'outline' ||
          token === 'select' ||
          token === 'transition' ||
          token === 'resize' ||
          token === 'leading' ||
          token === 'tracking' ||
          token === 'font' ||
          token === 'text' ||
          token === 'border-collapse'
        ) {
          if (token === 'border-collapse') {
            classes.add(token);
          }
          continue;
        }
        classes.add(token);
      }
    }
  }

  return [...classes].sort();
}

function startStaticServer(distDir) {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
  };

  return new Promise((resolvePromise, rejectPromise) => {
    const server = createServer((req, res) => {
      const reqPath = (req.url ?? '/').split('?')[0];
      const filePath = join(distDir, reqPath === '/' ? 'index.html' : reqPath);
      if (!existsSync(filePath)) {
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
let browser;

try {
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(packDir, { recursive: true });
  mkdirSync(appDir, { recursive: true });

  console.log('1. Packing @hopeui/tokens and @hopeui/ui tarballs...');
  run('pnpm', ['pack', '--pack-destination', packDir], resolve(rootDir, 'packages/tokens'));
  run('pnpm', ['pack', '--pack-destination', packDir], resolve(rootDir, 'packages/ui'));

  const tarballs = readdirSync(packDir).filter((f) => f.endsWith('.tgz'));
  const tokensTgz = tarballs.find((f) => f.includes('tokens'));
  const uiTgz = tarballs.find((f) => f.includes('ui') && !f.includes('tokens'));
  if (!tokensTgz || !uiTgz) {
    throw new Error(`Expected tokens and ui tarballs in ${packDir}, found: ${tarballs.join(', ')}`);
  }

  console.log('2. Preparing isolated Vite 8 consumer app from tarballs...');
  cpSync(resolve(rootDir, 'fixtures/vite8-consumer'), appDir, {
    recursive: true,
    filter: (src) =>
      !src.includes('node_modules') && !src.includes(`${join('vite8-consumer', 'dist')}`),
  });

  const consumerPkgPath = join(appDir, 'package.json');
  const consumerPkg = JSON.parse(readFileSync(consumerPkgPath, 'utf8'));
  const tokensTarballUrl = `file:${join(packDir, tokensTgz).replace(/\\/g, '/')}`;
  const uiTarballUrl = `file:${join(packDir, uiTgz).replace(/\\/g, '/')}`;
  consumerPkg.dependencies['@hopeui/tokens'] = tokensTarballUrl;
  consumerPkg.dependencies['@hopeui/ui'] = uiTarballUrl;
  consumerPkg.overrides = {
    '@hopeui/tokens': tokensTarballUrl,
  };
  writeFileSync(consumerPkgPath, `${JSON.stringify(consumerPkg, null, 2)}\n`);
  writeFileSync(join(appDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');

  console.log('3. Installing consumer dependencies with npm install + npm ci...');
  run('npm', ['install', '--no-audit', '--no-fund'], appDir);
  run('npm', ['ci', '--no-audit', '--no-fund'], appDir);

  console.log('4. Building Vite 8 consumer application...');
  run('npm', ['run', 'build'], appDir);

  console.log('5. Verifying Tailwind v4 cross-package utility class scan...');
  const installedUiBundle = readFileSync(
    join(appDir, 'node_modules/@hopeui/ui/dist/index.js'),
    'utf8',
  );
  const assetsDir = join(appDir, 'dist/assets');
  const cssFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
  if (cssFiles.length === 0) {
    throw new Error('No CSS asset emitted by Vite 8 consumer build');
  }
  const builtCss = cssFiles.map((f) => readFileSync(join(assetsDir, f), 'utf8')).join('\n');

  const expectedClasses = extractUiUtilityClasses(installedUiBundle);
  if (expectedClasses.length < 40) {
    throw new Error(
      `Expected >= 40 utility classes from @hopeui/ui, found ${expectedClasses.length}`,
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
      `Missing ${missingClasses.length} utility classes in consumer CSS:\n  - ${missingClasses.join('\n  - ')}`,
    );
    process.exit(1);
  }
  console.log(
    `Tailwind v4 scan PASSED: ${expectedClasses.length}/${expectedClasses.length} @hopeui/ui utility classes present in consumer CSS (0 missing).`,
  );

  console.log('6. Running Playwright + @axe-core/playwright WCAG 2.1 AA audit across 8 themes...');
  const started = await startStaticServer(join(appDir, 'dist'));
  server = started.server;

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(started.url, { waitUntil: 'networkidle' });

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
      await page.evaluate(async () => {
        const transitions = document
          .getAnimations()
          .filter((anim) => anim.constructor?.name === 'CSSTransition');
        await Promise.all(transitions.map((anim) => anim.finished.catch(() => {})));
      });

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

  if (pageErrors.length > 0) {
    throw new Error(`Consumer page runtime errors: ${pageErrors.join('; ')}`);
  }

  if (bgByMode.get('dark') === bgByMode.get('light')) {
    throw new Error(
      `Expected body background color to differ between dark and light themes, both were ${bgByMode.get('dark')}`,
    );
  }

  if (axeViolations.length > 0) {
    for (const item of axeViolations) {
      console.error(`\nAxe serious/critical violations in ${item.mode} x ${item.accent}:`);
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
    'Consumer smoke PASSED: 0 missing Tailwind classes, 0 serious/critical axe violations across all 8 themes.',
  );
} finally {
  if (browser) {
    await browser.close();
  }
  if (server) {
    await new Promise((res) => server.close(res));
  }
  rmSync(tmpDir, { recursive: true, force: true });
}
