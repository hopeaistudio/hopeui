import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = join(tmpdir(), `hopeui-pack-audit-${process.pid}`);
const isWin = process.platform === 'win32';

function runCapture(cmd, args, cwd) {
  if (isWin) {
    return execFileSync('cmd.exe', ['/d', '/s', '/c', [cmd, ...args].join(' ')], {
      cwd,
      encoding: 'utf8',
    });
  }
  return execFileSync(cmd, args, { cwd, encoding: 'utf8' });
}

function runInherit(cmd, args, cwd) {
  if (isWin) {
    execFileSync('cmd.exe', ['/d', '/s', '/c', [cmd, ...args].join(' ')], {
      cwd,
      stdio: 'inherit',
    });
    return;
  }
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

function collectExportTargets(exportsField, out = []) {
  for (const value of Object.values(exportsField ?? {})) {
    if (typeof value === 'string') {
      out.push(value.replace(/^\.\//, ''));
    } else if (value && typeof value === 'object') {
      collectExportTargets(value, out);
    }
  }
  return out;
}

const rootVersion = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')).version;

// Every non-private workspace package under packages/* is a public release candidate.
const publicPackages = readdirSync(join(rootDir, 'packages'))
  .map((dir) => `packages/${dir}`)
  .filter((rel) => existsSync(join(rootDir, rel, 'package.json')))
  .filter(
    (rel) => JSON.parse(readFileSync(join(rootDir, rel, 'package.json'), 'utf8')).private !== true,
  )
  .sort();

const BASE_REQUIRED_FILES = ['package.json', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md'];

const ALLOWED_LICENSES = new Set(['MIT', 'ISC']);
const APACHE_ALLOWLIST = new Set(['class-variance-authority']);

function assertNoStaleRadixNotice(filePath, label) {
  const text = readFileSync(filePath, 'utf8');
  if (text.includes('@radix-ui/')) {
    throw new Error(
      `[HUI-REL-LIC-001] ${label}: contains stale @radix-ui/ reference in THIRD_PARTY_NOTICES.md`,
    );
  }
}

function collectTransitiveRuntimeDeps(startDir, pkgJson, visited = new Map()) {
  const realStart = realpathSync(startDir);
  for (const dep of Object.keys(pkgJson.dependencies ?? {})) {
    if (visited.has(dep)) {
      continue;
    }
    // Resolve from package's node_modules, walking up to repo root node_modules
    let dir = realStart;
    let depDir = null;
    while (true) {
      const candidate = join(dir, 'node_modules', ...dep.split('/'));
      if (existsSync(join(candidate, 'package.json'))) {
        depDir = realpathSync(candidate);
        break;
      }
      const parent = dirname(dir);
      if (parent === dir) {
        break;
      }
      dir = parent;
    }
    if (!depDir) {
      throw new Error(
        `[HUI-REL-LIC-001] Failed to resolve runtime dependency "${dep}" from ${startDir}`,
      );
    }
    const depPkg = JSON.parse(readFileSync(join(depDir, 'package.json'), 'utf8'));
    const license = typeof depPkg.license === 'string' ? depPkg.license : depPkg.license?.type;
    visited.set(dep, { version: depPkg.version, license });
    collectTransitiveRuntimeDeps(depDir, depPkg, visited);
  }
  return visited;
}

function auditPackage(pkgRel, requiredFiles) {
  const pkgDir = resolve(rootDir, pkgRel);
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));

  if (pkg.version !== rootVersion) {
    throw new Error(
      `[HUI-REL-LIC-001] ${pkg.name}: expected version ${rootVersion}, got ${pkg.version}`,
    );
  }
  if (pkg.license !== 'MIT') {
    throw new Error(`[HUI-REL-LIC-001] ${pkg.name}: expected license MIT, got ${pkg.license}`);
  }
  if (pkg.type !== 'module') {
    throw new Error(`[HUI-REL-LIC-001] ${pkg.name}: expected type module`);
  }
  if (pkg.publishConfig?.access !== 'public') {
    throw new Error(`[HUI-REL-LIC-001] ${pkg.name}: expected publishConfig.access === "public"`);
  }
  if (!pkg.exports || !pkg.types || !Array.isArray(pkg.files)) {
    throw new Error(`[HUI-REL-LIC-001] ${pkg.name}: missing exports, types, or files field`);
  }

  // Full transitive runtime dependency license audit and stale-notice check for every public package
  const noticesPath = join(pkgDir, 'THIRD_PARTY_NOTICES.md');
  assertNoStaleRadixNotice(noticesPath, pkg.name);
  const notices = readFileSync(noticesPath, 'utf8');
  const rootNotices = readFileSync(join(rootDir, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  const transitive = collectTransitiveRuntimeDeps(pkgDir, pkg);

  for (const [depName, info] of transitive.entries()) {
    if (ALLOWED_LICENSES.has(info.license)) {
      continue;
    }
    if (info.license === 'Apache-2.0' && APACHE_ALLOWLIST.has(depName)) {
      if (
        !notices.includes(depName) ||
        !notices.includes('Apache License') ||
        !rootNotices.includes(depName) ||
        !rootNotices.includes('Apache License')
      ) {
        throw new Error(
          `[HUI-REL-LIC-001] ${pkg.name}: ${depName} (Apache-2.0) missing from THIRD_PARTY_NOTICES.md`,
        );
      }
      continue;
    }
    throw new Error(
      `[HUI-REL-LIC-001] ${pkg.name}: disallowed transitive runtime dependency license ${depName}@${info.version} (${info.license})`,
    );
  }

  // Zero @radix-ui/* assertion across @hopeui/ui's full runtime dependency tree
  if (pkg.name === '@hopeui/ui') {
    const radixHits = [...transitive.keys()].filter((name) => name.startsWith('@radix-ui/'));
    if (radixHits.length > 0) {
      throw new Error(
        `[HUI-REL-LIC-001] @hopeui/ui runtime dependency tree still contains Radix packages: ${radixHits.join(', ')}`,
      );
    }
  }

  // Zero rxjs + 100% MIT/ISC runtime tree + documented BSD-2-Clause optional math peer audit for @hopeui/ai
  if (pkg.name === '@hopeui/ai') {
    if (transitive.has('rxjs')) {
      throw new Error(
        '[HUI-REL-LIC-001] @hopeui/ai runtime dependency tree contains forbidden rxjs package',
      );
    }
    for (const [depName, info] of transitive.entries()) {
      if (!ALLOWED_LICENSES.has(info.license)) {
        throw new Error(
          `[HUI-REL-LIC-001] @hopeui/ai transitive runtime dependency ${depName}@${info.version} has disallowed license (${info.license})`,
        );
      }
    }

    const OPTIONAL_MATH_PEERS = ['remark-math', 'rehype-katex', 'katex'];
    const OPTIONAL_BSD_ALLOWLIST = new Set(['entities']);
    const mathTransitive = collectTransitiveRuntimeDeps(pkgDir, {
      dependencies: Object.fromEntries(OPTIONAL_MATH_PEERS.map((peer) => [peer, '*'])),
    });
    for (const [depName, info] of mathTransitive.entries()) {
      if (ALLOWED_LICENSES.has(info.license)) {
        continue;
      }
      if (info.license === 'BSD-2-Clause' && OPTIONAL_BSD_ALLOWLIST.has(depName)) {
        if (
          !notices.includes(depName) ||
          !notices.includes('BSD-2-Clause') ||
          !rootNotices.includes(depName) ||
          !rootNotices.includes('BSD-2-Clause')
        ) {
          throw new Error(
            `[HUI-REL-LIC-001] ${pkg.name}: optional math peer dependency ${depName} (BSD-2-Clause) missing from THIRD_PARTY_NOTICES.md`,
          );
        }
        continue;
      }
      throw new Error(
        `[HUI-REL-LIC-001] ${pkg.name}: disallowed optional math peer dependency license ${depName}@${info.version} (${info.license})`,
      );
    }
  }

  // Run npm pack --dry-run --json (supports npm <=11 array and npm >=12 object-keyed schemas)
  const jsonOutput = runCapture('npm', ['pack', '--dry-run', '--json'], pkgDir);
  const parsed = JSON.parse(jsonOutput);
  const entry = Array.isArray(parsed)
    ? parsed[0]
    : Array.isArray(parsed?.files)
      ? parsed
      : (parsed?.[pkg.name] ?? Object.values(parsed ?? {})[0]);
  const packedPaths = new Set((entry?.files ?? []).map((f) => f.path));

  const exportTargets = collectExportTargets(pkg.exports);
  for (const expected of [...requiredFiles, ...exportTargets]) {
    if (!packedPaths.has(expected)) {
      throw new Error(`[HUI-REL-LIC-001] ${pkg.name}: tarball missing required file "${expected}"`);
    }
  }

  const forbiddenPatterns = [
    /^src\//,
    /\.test\./,
    /__tests__/,
    /^coverage\//,
    /^tsconfig/,
    /^tsup\.config/,
    /^tsdown\.config/,
    /^\.turbo\//,
    /^vitest\.config/,
    /^\.npmrc$/,
    /\.tgz$/,
    /^scripts\//,
  ];
  for (const filePath of packedPaths) {
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(filePath)) {
        throw new Error(
          `[HUI-REL-LIC-001] ${pkg.name}: tarball contains forbidden file "${filePath}"`,
        );
      }
    }
  }

  return { name: pkg.name, files: [...packedPaths].sort() };
}

try {
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });

  console.log('1. Auditing npm pack --dry-run manifests and runtime dependency licenses...');
  assertNoStaleRadixNotice(join(rootDir, 'THIRD_PARTY_NOTICES.md'), 'root');
  const audits = publicPackages.map((rel) => auditPackage(rel, BASE_REQUIRED_FILES));
  for (const audit of audits) {
    console.log(`  ${audit.name} files (${audit.files.length}): ${audit.files.join(', ')}`);
  }

  console.log('2. Verifying clean tarball installation via npm install + npm ci...');
  const tarballsDir = join(tmpDir, 'tarballs');
  const installDir = join(tmpDir, 'install-check');
  mkdirSync(tarballsDir, { recursive: true });
  mkdirSync(installDir, { recursive: true });

  const tarballUrls = {};
  for (const rel of publicPackages) {
    const pkg = JSON.parse(readFileSync(join(rootDir, rel, 'package.json'), 'utf8'));
    const pkgOut = join(tarballsDir, rel.replace(/\//g, '-'));
    mkdirSync(pkgOut, { recursive: true });
    runInherit('pnpm', ['pack', '--pack-destination', pkgOut], resolve(rootDir, rel));
    const tgz = readdirSync(pkgOut).find((f) => f.endsWith('.tgz'));
    if (!tgz) {
      throw new Error(`Failed to locate packed tarball for ${pkg.name}`);
    }
    tarballUrls[pkg.name] = `file:${join(pkgOut, tgz).replace(/\\/g, '/')}`;
  }

  writeFileSync(
    join(installDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'pack-install-verify',
        private: true,
        type: 'module',
        dependencies: {
          react: '^19.3.1',
          'react-dom': '^19.3.1',
          tailwindcss: '^4.3.5',
          zod: '^4.6.7',
          ...tarballUrls,
        },
        overrides: tarballUrls,
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(installDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');

  runInherit('npm', ['install', '--no-audit', '--no-fund'], installDir);
  runInherit('npm', ['ci', '--no-audit', '--no-fund'], installDir);

  console.log('3. Linting package manifests (publint) and type resolution (attw esm-only)...');
  for (const rel of publicPackages) {
    const pkg = JSON.parse(readFileSync(join(rootDir, rel, 'package.json'), 'utf8'));
    const cssEntrypoints = Object.keys(pkg.exports ?? {}).filter((key) => key.endsWith('.css'));
    const pkgDir = resolve(rootDir, rel);
    runInherit('pnpm', ['exec', 'publint', '--strict'], pkgDir);
    runInherit(
      'pnpm',
      [
        'exec',
        'attw',
        '--pack',
        '.',
        '--profile',
        'esm-only',
        ...(cssEntrypoints.length > 0 ? ['--exclude-entrypoints', ...cssEntrypoints] : []),
      ],
      pkgDir,
    );
  }

  // Verify JS imports and CSS subpaths resolve cleanly
  const aiPkg = JSON.parse(readFileSync(join(rootDir, 'packages/ai/package.json'), 'utf8'));
  const hasAiMath = Boolean(aiPkg.exports?.['./math']);
  execFileSync(
    process.execPath,
    [
      '-e',
      [
        "const core = await import('@hopeui/core');",
        "if (typeof core.HopeUIError !== 'function' || typeof core.isHopeUIError !== 'function') throw new Error('missing @hopeui/core exports');",
        "const t = await import('@hopeui/tokens');",
        "if (typeof t.initTheme !== 'function' || typeof t.createAccentTheme !== 'function') throw new Error('missing @hopeui/tokens exports');",
        "const hooks = await import('@hopeui/hooks');",
        "if (typeof hooks.useHotkeys !== 'function' || typeof hooks.useIdleLogout !== 'function') throw new Error('missing @hopeui/hooks exports');",
        "const locales = await import('@hopeui/locales');",
        "const zh = await import('@hopeui/locales/zh-CN');",
        "if (!locales.zhCN?.common?.confirm || !zh.zhCN?.pagination?.next) throw new Error('missing @hopeui/locales exports');",
        "const ui = await import('@hopeui/ui');",
        "for (const k of ['Button','Alert','Progress','Skeleton','ToastProvider','Toaster','useToast','Select','NativeSelect','DataTable','HopeProvider','useHope','DropdownMenu','Popover','CommandPalette','DatePicker']) { if (!(k in ui)) throw new Error('missing ' + k); }",
        "const uiBtn = await import('@hopeui/ui/button');",
        "const uiProv = await import('@hopeui/ui/provider');",
        "if (typeof uiBtn.Button !== 'object' && typeof uiBtn.Button !== 'function') throw new Error('missing @hopeui/ui/button');",
        "if (typeof uiProv.HopeProvider !== 'function') throw new Error('missing @hopeui/ui/provider');",
        "const ai = await import('@hopeui/ai');",
        "for (const k of ['createAgUiHttpTransport','createPostSseTransport','createWebSocketTransport','withResilience','createAiThreadStore','useAiThread','StreamingMarkdown','CodeBlock','ThoughtChain','MessageBubble','PromptComposer','ChatThread']) { if (!(k in ai)) throw new Error('missing @hopeui/ai ' + k); }",
        "const aiTransport = await import('@hopeui/ai/transport');",
        "const aiRuntime = await import('@hopeui/ai/runtime');",
        "const aiMarkdown = await import('@hopeui/ai/markdown');",
        "const aiCode = await import('@hopeui/ai/code-block');",
        "if (typeof aiTransport.withResilience !== 'function' || typeof aiRuntime.createAiThreadStore !== 'function' || typeof aiMarkdown.StreamingMarkdown !== 'function' || typeof aiCode.CodeBlock !== 'function') throw new Error('missing @hopeui/ai subpath exports');",
        ...(hasAiMath
          ? [
              "const aiMath = await import('@hopeui/ai/math');",
              "if (typeof aiMath.loadMathPlugins !== 'function') throw new Error('missing @hopeui/ai/math exports');",
            ]
          : []),
        "console.log('Installed ESM imports verified cleanly across all public packages and subpaths.');",
      ].join(' '),
    ],
    { cwd: installDir, stdio: 'inherit' },
  );

  for (const rel of publicPackages) {
    const pkg = JSON.parse(readFileSync(join(rootDir, rel, 'package.json'), 'utf8'));
    for (const target of collectExportTargets(pkg.exports).filter((t) => t.endsWith('.css'))) {
      const subpath = join('node_modules', pkg.name, target);
      if (!existsSync(join(installDir, subpath))) {
        throw new Error(`Missing installed CSS asset: ${subpath}`);
      }
    }
  }

  console.log(
    'Pack audit PASSED: manifests, licenses, exports, publint, attw, and npm ci tarball installation verified.',
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
