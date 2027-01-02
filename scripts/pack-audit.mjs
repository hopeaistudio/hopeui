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
  if (isWin && cmd !== process.execPath) {
    return execFileSync('cmd.exe', ['/d', '/s', '/c', [cmd, ...args].join(' ')], {
      cwd,
      encoding: 'utf8',
    });
  }
  return execFileSync(cmd, args, { cwd, encoding: 'utf8' });
}

function runInherit(cmd, args, cwd) {
  if (isWin && cmd !== process.execPath) {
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

  // Zero @radix-ui/*, @tanstack/react-virtual, @hopeui/ai + 100% MIT/ISC runtime tree for @hopeui/shell
  if (pkg.name === '@hopeui/shell') {
    const radixHits = [...transitive.keys()].filter((name) => name.startsWith('@radix-ui/'));
    if (radixHits.length > 0) {
      throw new Error(
        `[HUI-REL-LIC-001] @hopeui/shell runtime dependency tree contains forbidden Radix packages: ${radixHits.join(', ')}`,
      );
    }
    if (transitive.has('@tanstack/react-virtual')) {
      throw new Error(
        '[HUI-REL-LIC-001] @hopeui/shell runtime dependency tree contains forbidden @tanstack/react-virtual package',
      );
    }
    if (transitive.has('@hopeui/ai')) {
      throw new Error(
        '[HUI-REL-LIC-001] @hopeui/shell runtime dependency tree contains forbidden @hopeui/ai package',
      );
    }
    for (const [depName, info] of transitive.entries()) {
      if (!ALLOWED_LICENSES.has(info.license)) {
        throw new Error(
          `[HUI-REL-LIC-001] @hopeui/shell transitive runtime dependency ${depName}@${info.version} has disallowed license (${info.license})`,
        );
      }
    }
  }

  // Zero rxjs/@hopeui/shell/@modelcontextprotocol/* + 100% MIT/ISC runtime tree + approved optional peer audits for @hopeui/ai
  if (pkg.name === '@hopeui/ai') {
    if (transitive.has('rxjs')) {
      throw new Error(
        '[HUI-REL-LIC-001] @hopeui/ai runtime dependency tree contains forbidden rxjs package',
      );
    }
    if (transitive.has('@hopeui/shell')) {
      throw new Error(
        '[HUI-REL-LIC-001] @hopeui/ai runtime dependency tree contains forbidden @hopeui/shell package',
      );
    }
    const mcpHits = [...transitive.keys()].filter((name) =>
      name.startsWith('@modelcontextprotocol/'),
    );
    if (mcpHits.length > 0) {
      throw new Error(
        `[HUI-REL-LIC-001] @hopeui/ai runtime dependency tree contains forbidden MCP packages: ${mcpHits.join(', ')}`,
      );
    }
    for (const [depName, info] of transitive.entries()) {
      if (!ALLOWED_LICENSES.has(info.license)) {
        throw new Error(
          `[HUI-REL-LIC-001] @hopeui/ai transitive runtime dependency ${depName}@${info.version} has disallowed license (${info.license})`,
        );
      }
    }

    const normalizeLicense = (raw) =>
      typeof raw === 'string' ? raw.trim().replace(/^\((.+)\)$/, '$1') : '';

    const assertNoticeKeywords = (groupLabel, keywords) => {
      for (const keyword of keywords) {
        if (!notices.includes(keyword) || !rootNotices.includes(keyword)) {
          throw new Error(
            `[HUI-REL-LIC-001] ${pkg.name}: optional ${groupLabel} peer notice missing "${keyword}" in package or root THIRD_PARTY_NOTICES.md`,
          );
        }
      }
    };

    const OPTIONAL_PEER_GROUPS = [
      {
        label: 'math',
        peers: ['remark-math', 'rehype-katex', 'katex'],
        exceptions: new Map([
          ['entities', { license: 'BSD-2-Clause', noticeKeywords: ['entities', 'BSD-2-Clause'] }],
        ]),
        requiredNotices: ['entities', 'BSD-2-Clause'],
      },
      {
        label: 'mermaid',
        peers: ['mermaid'],
        exceptions: new Map(),
        requiredNotices: ['mermaid', 'BSD-3-Clause', 'ISC', 'd3-sankey', 'd3-hierarchy', 'fmin'],
      },
      {
        label: 'ag-ui-client',
        peers: ['@ag-ui/client'],
        exceptions: new Map([
          ['rxjs', { license: 'Apache-2.0', noticeKeywords: ['rxjs', 'Apache License'] }],
          [
            '@bufbuild/protobuf',
            {
              license: 'Apache-2.0 AND BSD-3-Clause',
              noticeKeywords: ['@bufbuild/protobuf', 'Apache License', 'BSD-3-Clause'],
            },
          ],
          ['tslib', { license: '0BSD', noticeKeywords: ['tslib', '0BSD'] }],
        ]),
        requiredNotices: ['@ag-ui/client', 'rxjs', '@bufbuild/protobuf', 'tslib', '0BSD'],
      },
      {
        label: 'mcp-apps',
        peers: [
          '@modelcontextprotocol/ext-apps',
          '@modelcontextprotocol/core',
          '@modelcontextprotocol/client',
        ],
        exceptions: new Map([
          [
            '@modelcontextprotocol/core',
            {
              license: 'Apache-2.0',
              noticeKeywords: ['@modelcontextprotocol/core', 'Apache License'],
            },
          ],
          [
            '@modelcontextprotocol/client',
            {
              license: 'Apache-2.0',
              noticeKeywords: ['@modelcontextprotocol/client', 'Apache License'],
            },
          ],
          [
            '@opentelemetry/api',
            { license: 'Apache-2.0', noticeKeywords: ['@opentelemetry/api', 'Apache License'] },
          ],
        ]),
        requiredNotices: [
          '@modelcontextprotocol/ext-apps',
          '@modelcontextprotocol/core',
          '@modelcontextprotocol/client',
          '@opentelemetry/api',
          'Apache License',
        ],
      },
    ];

    for (const group of OPTIONAL_PEER_GROUPS) {
      assertNoticeKeywords(group.label, group.requiredNotices);
      const groupTransitive = collectTransitiveRuntimeDeps(pkgDir, {
        dependencies: Object.fromEntries(group.peers.map((peer) => [peer, '*'])),
      });
      for (const [depName, info] of groupTransitive.entries()) {
        if (ALLOWED_LICENSES.has(info.license)) {
          continue;
        }
        const allowedException = group.exceptions.get(depName);
        if (
          allowedException &&
          normalizeLicense(info.license) === normalizeLicense(allowedException.license)
        ) {
          assertNoticeKeywords(group.label, allowedException.noticeKeywords);
          continue;
        }
        throw new Error(
          `[HUI-REL-LIC-001] ${pkg.name}: disallowed optional ${group.label} peer dependency license ${depName}@${info.version} (${info.license})`,
        );
      }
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
        "const shell = await import('@hopeui/shell');",
        "for (const k of ['AppShell','PageHeader','WorkspaceSwitcher','NotificationBell','StatusPage','ProTable','ProTableToolbar','ProTableBatchBar','useProTableUrlState','NameConfirmDialog','StepUpAuthDialog','MaskedText','SecurityBanner','WatermarkOverlay','AsyncOperationProgress','HeroSection','FeatureGrid','PricingTable','CtaBanner','Prose','DocsLayout','TocNav']) { if (!(k in shell)) throw new Error('missing @hopeui/shell ' + k); }",
        "if ('Form' in shell || 'useZodForm' in shell) throw new Error('@hopeui/shell root must exclude ./form exports');",
        "const shellTable = await import('@hopeui/shell/table');",
        "const shellSecurity = await import('@hopeui/shell/security');",
        "const shellMarketing = await import('@hopeui/shell/marketing');",
        "const shellDocs = await import('@hopeui/shell/docs');",
        "if (typeof shellTable.ProTable !== 'function' || typeof shellSecurity.NameConfirmDialog !== 'function' || typeof shellMarketing.HeroSection !== 'object' && typeof shellMarketing.HeroSection !== 'function' || typeof shellDocs.Prose !== 'object' && typeof shellDocs.Prose !== 'function') throw new Error('missing @hopeui/shell subpath exports');",
        "const ai = await import('@hopeui/ai');",
        "for (const k of ['createAgUiHttpTransport','createPostSseTransport','createWebSocketTransport','withResilience','createAiThreadStore','useAiThread','StreamingMarkdown','CodeBlock','ThoughtChain','MessageBubble','PromptComposer','ChatThread','ToolCallCard','AgentPlanCards','TokenUsageMeter','CitationList','FeedbackBar','WelcomePrompts','CopilotDrawer','McpAppFrame']) { if (!(k in ai)) throw new Error('missing @hopeui/ai ' + k); }",
        "const aiTransport = await import('@hopeui/ai/transport');",
        "const aiRuntime = await import('@hopeui/ai/runtime');",
        "const aiMarkdown = await import('@hopeui/ai/markdown');",
        "const aiCode = await import('@hopeui/ai/code-block');",
        "const aiOpenai = await import('@hopeui/ai/adapters/openai');",
        "const aiVercel = await import('@hopeui/ai/adapters/vercel');",
        "const aiMermaid = await import('@hopeui/ai/mermaid');",
        "const aiMcpWidget = await import('@hopeui/ai/mcp-widget');",
        "const aiMcpFrame = await import('@hopeui/ai/mcp-frame');",
        "const aiMcpApps = await import('@hopeui/ai/mcp-apps');",
        "const aiAgUiClient = await import('@hopeui/ai/ag-ui-client');",
        "if (typeof aiTransport.withResilience !== 'function' || typeof aiRuntime.createAiThreadStore !== 'function' || typeof aiMarkdown.StreamingMarkdown !== 'function' || typeof aiCode.CodeBlock !== 'function' || typeof aiOpenai.createOpenAiResponsesTransport !== 'function' || typeof aiVercel.createVercelAiStreamTransport !== 'function' || typeof aiMermaid.loadMermaidRenderer !== 'function' || typeof aiMcpWidget.useMcpHostTheme !== 'function' || typeof aiMcpFrame.McpAppFrame !== 'function' || typeof aiMcpApps.loadMcpAppBridge !== 'function' || typeof aiAgUiClient.loadAgUiClient !== 'function') throw new Error('missing @hopeui/ai subpath exports');",
        ...(hasAiMath
          ? [
              "const aiMath = await import('@hopeui/ai/math');",
              "if (typeof aiMath.loadMathPlugins !== 'function') throw new Error('missing @hopeui/ai/math exports');",
            ]
          : []),
        "console.log('Installed ESM imports verified cleanly across all 7 public packages and subpaths.');",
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
    '4. Verifying dual clean consumer installs for @hopeui/shell (no-form vs with-form + skipLibCheck: false)...',
  );
  const tsgoBin = join(rootDir, 'node_modules', '@typescript', 'native', 'bin', 'tsc');
  const shellStackTarballs = Object.fromEntries(
    Object.entries(tarballUrls).filter(([name]) => name !== '@hopeui/ai'),
  );
  const consumerTsConfig = {
    compilerOptions: {
      target: 'ES2022',
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      module: 'ESNext',
      moduleResolution: 'bundler',
      jsx: 'react-jsx',
      strict: true,
      skipLibCheck: false,
      noEmit: true,
    },
    include: ['verify.tsx'],
  };

  // 4a. Clean consumer WITHOUT react-hook-form, @hookform/resolvers, or zod
  const noFormDir = join(tmpDir, 'consumer-no-form');
  mkdirSync(noFormDir, { recursive: true });
  writeFileSync(
    join(noFormDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'pack-shell-no-form-verify',
        private: true,
        type: 'module',
        dependencies: {
          react: '^19.3.1',
          'react-dom': '^19.3.1',
          tailwindcss: '^4.3.5',
          '@types/react': '^19.3.4',
          '@types/react-dom': '^19.3.0',
          ...shellStackTarballs,
        },
        overrides: shellStackTarballs,
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(noFormDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');
  runInherit('npm', ['install', '--no-audit', '--no-fund'], noFormDir);
  runInherit('npm', ['ci', '--no-audit', '--no-fund'], noFormDir);

  for (const absentPkg of ['react-hook-form', '@hookform/resolvers', 'zod']) {
    if (existsSync(join(noFormDir, 'node_modules', ...absentPkg.split('/')))) {
      throw new Error(
        `[HUI-REL-LIC-001] no-form consumer unexpectedly installed optional peer "${absentPkg}"`,
      );
    }
  }

  execFileSync(
    process.execPath,
    [
      '-e',
      [
        "const root = await import('@hopeui/shell');",
        "const table = await import('@hopeui/shell/table');",
        "const sec = await import('@hopeui/shell/security');",
        "const mkt = await import('@hopeui/shell/marketing');",
        "const docs = await import('@hopeui/shell/docs');",
        "if (typeof root.AppShell !== 'function' || typeof table.ProTable !== 'function' || typeof sec.StepUpAuthDialog !== 'function' || !mkt.HeroSection || !docs.DocsLayout) throw new Error('missing @hopeui/shell exports in no-form consumer');",
        "console.log('  [no-form] ESM imports verified with zero react-hook-form/@hookform/resolvers/zod installed.');",
      ].join(' '),
    ],
    { cwd: noFormDir, stdio: 'inherit' },
  );

  writeFileSync(join(noFormDir, 'tsconfig.json'), `${JSON.stringify(consumerTsConfig, null, 2)}\n`);
  writeFileSync(
    join(noFormDir, 'verify.tsx'),
    [
      "import { AppShell, PageHeader, ProTable, SecurityBanner, HeroSection, Prose } from '@hopeui/shell';",
      "import { useProTableUrlState, type ProTableColumnDef } from '@hopeui/shell/table';",
      "import { NameConfirmDialog, StepUpAuthDialog } from '@hopeui/shell/security';",
      "import { CtaBanner } from '@hopeui/shell/marketing';",
      "import { TocNav } from '@hopeui/shell/docs';",
      '',
      'interface Item { id: string; name: string }',
      "const cols: readonly ProTableColumnDef<Item>[] = [{ id: 'name', accessorKey: 'name', header: 'Name' }];",
      '',
      'export function NoFormVerify() {',
      '  const urlState = useProTableUrlState();',
      '  void urlState;',
      '  return (',
      '    <AppShell navGroups={[]}>',
      '      <SecurityBanner level="info" title="Info" />',
      '      <PageHeader title="Home" />',
      '      <ProTable columns={cols} data={[{ id: "1", name: "Alpha" }]} />',
      '      <NameConfirmDialog open={false} onOpenChange={() => undefined} expectedName="alpha" title="Delete" onConfirm={() => undefined} />',
      '      <StepUpAuthDialog open={false} onOpenChange={() => undefined} onVerify={() => true} />',
      '      <HeroSection title="Hero" />',
      '      <CtaBanner title="CTA" actions={null} />',
      '      <Prose><p>Copy</p></Prose>',
      '      <TocNav items={[]} />',
      '    </AppShell>',
      '  );',
      '}',
      '',
    ].join('\n'),
  );
  runInherit(process.execPath, [tsgoBin, '-p', 'tsconfig.json', '--noEmit'], noFormDir);
  console.log('  [no-form] tsc --noEmit --skipLibCheck false PASSED.');

  // 4b. Clean consumer WITH react-hook-form + @hookform/resolvers + zod for @hopeui/shell/form
  const withFormDir = join(tmpDir, 'consumer-with-form');
  mkdirSync(withFormDir, { recursive: true });
  writeFileSync(
    join(withFormDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'pack-shell-with-form-verify',
        private: true,
        type: 'module',
        dependencies: {
          react: '^19.3.1',
          'react-dom': '^19.3.1',
          tailwindcss: '^4.3.5',
          'react-hook-form': '^7.94.0',
          '@hookform/resolvers': '^7.1.0',
          zod: '^4.6.7',
          '@types/react': '^19.3.4',
          '@types/react-dom': '^19.3.0',
          ...shellStackTarballs,
        },
        overrides: shellStackTarballs,
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(withFormDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');
  runInherit('npm', ['install', '--no-audit', '--no-fund'], withFormDir);
  runInherit('npm', ['ci', '--no-audit', '--no-fund'], withFormDir);

  execFileSync(
    process.execPath,
    [
      '-e',
      [
        "const form = await import('@hopeui/shell/form');",
        "for (const k of ['Form','FormField','FieldArray','FormWizard','FormDrawer','useZodForm','loadZodResolver']) { if (!(k in form)) throw new Error('missing @hopeui/shell/form ' + k); }",
        'const resolverFactory = await form.loadZodResolver();',
        "if (typeof resolverFactory !== 'function') throw new Error('loadZodResolver did not resolve a function');",
        "console.log('  [with-form] @hopeui/shell/form ESM exports and loadZodResolver verified.');",
      ].join(' '),
    ],
    { cwd: withFormDir, stdio: 'inherit' },
  );

  writeFileSync(
    join(withFormDir, 'tsconfig.json'),
    `${JSON.stringify(consumerTsConfig, null, 2)}\n`,
  );
  writeFileSync(
    join(withFormDir, 'verify.tsx'),
    [
      "import { FieldArray, Form, FormDrawer, FormField, FormWizard, loadZodResolver, useZodForm } from '@hopeui/shell/form';",
      "import { z } from 'zod';",
      '',
      'const schema = z.object({',
      '  name: z.string().min(1),',
      '  tags: z.array(z.object({ label: z.string() })),',
      '});',
      '',
      'export function WithFormVerify() {',
      "  const form = useZodForm({ schema, defaultValues: { name: 'Alpha', tags: [{ label: 'core' }] } });",
      '  void loadZodResolver;',
      '  void FormWizard;',
      '  void FormDrawer;',
      '  return (',
      '    <Form form={form} onValidSubmit={() => undefined}>',
      '      <FormField control={form.control} name="name" label="Name">',
      '        {(field) => <input {...field} />}',
      '      </FormField>',
      '      <FieldArray',
      '        control={form.control}',
      '        name="tags"',
      '        createDefaultItem={() => ({ label: "" })}',
      '        renderItem={(item, index) => <span key={item.id}>{index}</span>}',
      '      />',
      '    </Form>',
      '  );',
      '}',
      '',
    ].join('\n'),
  );
  runInherit(process.execPath, [tsgoBin, '-p', 'tsconfig.json', '--noEmit'], withFormDir);
  console.log('  [with-form] @hopeui/shell/form tsc --noEmit --skipLibCheck false PASSED.');

  // 4c. Clean consumer for @hopeui/ai WITHOUT optional peers (mermaid, @ag-ui/client, @modelcontextprotocol/ext-apps, math)
  const aiNoOptDir = join(tmpDir, 'consumer-ai-no-optional-peers');
  mkdirSync(aiNoOptDir, { recursive: true });
  const aiStackTarballs = Object.fromEntries(
    Object.entries(tarballUrls).filter(([name]) => name !== '@hopeui/shell'),
  );
  writeFileSync(
    join(aiNoOptDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'pack-ai-no-optional-peers-verify',
        private: true,
        type: 'module',
        dependencies: {
          react: '^19.3.1',
          'react-dom': '^19.3.1',
          tailwindcss: '^4.3.5',
          zod: '^4.6.7',
          '@types/react': '^19.3.4',
          '@types/react-dom': '^19.3.0',
          ...aiStackTarballs,
        },
        overrides: aiStackTarballs,
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(aiNoOptDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');
  runInherit('npm', ['install', '--no-audit', '--no-fund'], aiNoOptDir);
  runInherit('npm', ['ci', '--no-audit', '--no-fund'], aiNoOptDir);

  for (const absentPkg of [
    'mermaid',
    '@ag-ui/client',
    '@modelcontextprotocol/ext-apps',
    'remark-math',
    'rehype-katex',
    'katex',
    'rxjs',
    '@hopeui/shell',
  ]) {
    if (existsSync(join(aiNoOptDir, 'node_modules', ...absentPkg.split('/')))) {
      throw new Error(
        `[HUI-REL-LIC-001] @hopeui/ai clean consumer unexpectedly installed optional/forbidden package "${absentPkg}"`,
      );
    }
  }

  writeFileSync(
    join(aiNoOptDir, 'tsconfig.json'),
    `${JSON.stringify(consumerTsConfig, null, 2)}\n`,
  );
  writeFileSync(
    join(aiNoOptDir, 'verify.tsx'),
    [
      "import { ChatThread, CodeBlock, McpAppFrame, StreamingMarkdown, createAiThreadStore, withResilience } from '@hopeui/ai';",
      "import { createOpenAiResponsesTransport } from '@hopeui/ai/adapters/openai';",
      "import { createVercelAiStreamTransport } from '@hopeui/ai/adapters/vercel';",
      "import { loadAgUiClient, fromAgUiAgent } from '@hopeui/ai/ag-ui-client';",
      "import { loadMathPlugins } from '@hopeui/ai/math';",
      "import { loadMermaidRenderer, parseSvgToReactElement } from '@hopeui/ai/mermaid';",
      "import { loadMcpAppBridge } from '@hopeui/ai/mcp-apps';",
      "import { useMcpHostTheme } from '@hopeui/ai/mcp-widget';",
      '',
      'export function AiNoOptionalPeersVerify() {',
      "  const t1 = withResilience(createOpenAiResponsesTransport({ url: '/api/openai' }));",
      "  const t2 = createVercelAiStreamTransport({ url: '/api/vercel' });",
      '  const store = createAiThreadStore({ transport: t1 });',
      '  void t2; void loadAgUiClient; void fromAgUiAgent; void loadMathPlugins; void loadMermaidRenderer; void parseSvgToReactElement; void loadMcpAppBridge; void useMcpHostTheme;',
      '  return (',
      '    <div>',
      '      <ChatThread store={store} />',
      '      <StreamingMarkdown content="Hello" />',
      '      <CodeBlock code="const x = 1;" language="ts" />',
      '      <McpAppFrame srcDoc="<p>Hi</p>" allowedOrigins={["null"]} />',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n'),
  );
  runInherit(process.execPath, [tsgoBin, '-p', 'tsconfig.json', '--noEmit'], aiNoOptDir);
  console.log(
    '  [ai-no-optional-peers] @hopeui/ai tsc --noEmit --skipLibCheck false PASSED with zero optional peers.',
  );

  console.log(
    'Pack audit PASSED: manifests, licenses, optional peer notices, exports, publint, attw, and triple clean tarball installs verified.',
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
