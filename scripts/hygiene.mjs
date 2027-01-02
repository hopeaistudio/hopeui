import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = join(tmpdir(), `hopeui-hygiene-${process.pid}`);
const isWin = process.platform === 'win32';
const isInternalRepo = existsSync(resolve(rootDir, 'spec'));

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/;
const FULLWIDTH_PUNCT_RE = /[\u3000-\u303f\uff00-\uffef\u201c\u201d\u2018\u2019]/;

const SECRET_REGEXES = [
  new RegExp(['-----BEGIN ', '(?:RSA |EC |OPENSSH )?PRIVATE KEY-----'].join('')),
  new RegExp(['\\b', 'ghp_', '[A-Za-z0-9]{20,}'].join('')),
  new RegExp(['\\b', 'gho_', '[A-Za-z0-9]{20,}'].join('')),
  new RegExp(['\\b', 'github_pat_', '[A-Za-z0-9_]{20,}'].join('')),
  new RegExp(['\\b', 'npm_', '[A-Za-z0-9]{20,}'].join('')),
  new RegExp(['\\b', 'AKIA', '[0-9A-Z]{16}\\b'].join('')),
  new RegExp(['\\b_', 'authToken\\b'].join('')),
];

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.css',
  '.html',
  '.md',
  '.mdx',
  '.yml',
  '.yaml',
  '.txt',
  '.d.ts',
  '.map',
  '',
]);

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.tmp',
  '.turbo',
  '.source',
  '.react-router',
  '_export',
  'build',
  'coverage',
  'playwright-report',
  'test-results',
]);

const PUBLIC_DIRS = ['packages', 'apps', 'fixtures', 'scripts', 'public-docs'];
const PUBLIC_ROOT_FILES = [
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'package.json',
  'pnpm-workspace.yaml',
  '.npmrc',
  '.prettierrc',
  '.prettierignore',
  'eslint.config.mjs',
  'tsconfig.base.json',
  'turbo.json',
];

// Only locale dictionary JSON sources and compiled @hopeui/locales dist outputs may contain CJK.
const LOCALE_CJK_EXEMPT_RES = [
  /^packages\/locales\/src\/messages\/[a-z]{2}(?:-[A-Z]{2})?\.json$/,
  /^packages\/locales\/dist\//,
  /^tarball\(@hopeui\/locales\)\/package\/dist\//,
];

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) {
    return out;
  }
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) {
      continue;
    }
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      const relDir = relative(rootDir, full).replace(/\\/g, '/');
      if (/^fixtures\/[^/]+\/dist$/.test(relDir)) {
        continue;
      }
      walkFiles(full, out);
    } else if (stat.isFile()) {
      const ext = extname(entry);
      if (TEXT_EXTENSIONS.has(ext) || entry.startsWith('.')) {
        out.push(full);
      }
    }
  }
  return out;
}

function collectPublicScopeFiles() {
  if (!isInternalRepo) {
    return walkFiles(rootDir).filter((f) => !f.endsWith('pnpm-lock.yaml') && !f.endsWith('.tgz'));
  }
  const files = [];
  for (const rel of PUBLIC_ROOT_FILES) {
    const full = resolve(rootDir, rel);
    if (existsSync(full) && statSync(full).isFile()) {
      files.push(full);
    }
  }
  for (const dir of PUBLIC_DIRS) {
    walkFiles(resolve(rootDir, dir), files);
  }
  return files.filter((f) => !f.endsWith('pnpm-lock.yaml') && !f.endsWith('.tgz'));
}

function scanContent(label, content, violations) {
  const cjkExempt = LOCALE_CJK_EXEMPT_RES.some((re) => re.test(label));
  if (!cjkExempt && CJK_RE.test(content)) {
    const sample = content.match(CJK_RE)?.[0] ?? '';
    violations.push(`${label}: contains CJK character ("${sample}")`);
  }
  if (!cjkExempt && FULLWIDTH_PUNCT_RE.test(content)) {
    const sample = content.match(FULLWIDTH_PUNCT_RE)?.[0] ?? '';
    violations.push(`${label}: contains fullwidth or curly punctuation ("${sample}")`);
  }
  for (const re of SECRET_REGEXES) {
    if (re.test(content)) {
      violations.push(`${label}: matches secret/token pattern ${re}`);
    }
  }
}

function run(cmd, args, cwd) {
  if (isWin) {
    execFileSync('cmd.exe', ['/d', '/s', '/c', [cmd, ...args].join(' ')], {
      cwd,
      stdio: 'pipe',
    });
    return;
  }
  execFileSync(cmd, args, { cwd, stdio: 'pipe' });
}

const violations = [];

try {
  // 1. Scan all public-scope files (entire repo in public distribution; public surfaces + dist/ in internal repo)
  const files = collectPublicScopeFiles();
  for (const file of files) {
    const rel = relative(rootDir, file).replace(/\\/g, '/');
    const content = readFileSync(file, 'utf8');
    scanContent(rel, content, violations);
  }

  // 2. Verify MIT LICENSE text at root and all public packages
  const publicPackageDirs = readdirSync(resolve(rootDir, 'packages'))
    .filter((name) => existsSync(resolve(rootDir, 'packages', name, 'package.json')))
    .filter(
      (name) =>
        JSON.parse(readFileSync(resolve(rootDir, 'packages', name, 'package.json'), 'utf8'))
          .private !== true,
    )
    .sort();

  for (const licRel of [
    'LICENSE',
    ...publicPackageDirs.map((name) => `packages/${name}/LICENSE`),
  ]) {
    const full = resolve(rootDir, licRel);
    if (!existsSync(full)) {
      violations.push(`${licRel}: missing LICENSE file`);
      continue;
    }
    const text = readFileSync(full, 'utf8');
    if (
      !text.includes('MIT License') ||
      !text.includes('Permission is hereby granted, free of charge')
    ) {
      violations.push(`${licRel}: does not contain full MIT License text`);
    }
  }

  // 3. Pack every public package tarball, extract, and scan every file inside the release tarballs
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });

  for (const pkgName of publicPackageDirs) {
    const pkgDir = resolve(rootDir, 'packages', pkgName);
    const outDir = join(tmpDir, pkgName);
    const extractDir = join(outDir, 'extracted');
    mkdirSync(extractDir, { recursive: true });
    run('pnpm', ['pack', '--pack-destination', outDir], pkgDir);
    const tgz = readdirSync(outDir).find((f) => f.endsWith('.tgz'));
    if (!tgz) {
      violations.push(`packages/${pkgName}: failed to create tarball for hygiene scan`);
      continue;
    }
    execFileSync('tar', ['-xzf', join(outDir, tgz), '-C', extractDir], { stdio: 'pipe' });
    const extractedFiles = walkFiles(extractDir);
    for (const file of extractedFiles) {
      const rel = `tarball(@hopeui/${pkgName})/${relative(extractDir, file).replace(/\\/g, '/')}`;
      scanContent(rel, readFileSync(file, 'utf8'), violations);
    }
  }

  if (violations.length > 0) {
    console.error(`[HUI-REL-HYG-001] Hygiene check FAILED with ${violations.length} violation(s):`);
    for (const v of violations) {
      console.error(`  - ${v}`);
    }
    process.exit(1);
  }

  console.log(
    `Hygiene check PASSED: scanned ${files.length} public-scope files plus all public release tarballs (0 CJK/fullwidth chars, 0 secret patterns, valid MIT LICENSE).`,
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
