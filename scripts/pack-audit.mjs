import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

const ALLOWED_LICENSES = new Set(['MIT', 'ISC']);
const APACHE_ALLOWLIST = new Set(['class-variance-authority']);

function auditPackage(pkgRel, requiredFiles) {
  const pkgDir = resolve(rootDir, pkgRel);
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));

  if (pkg.version !== '0.1.0') {
    throw new Error(`${pkg.name}: expected version 0.1.0, got ${pkg.version}`);
  }
  if (pkg.license !== 'MIT') {
    throw new Error(`${pkg.name}: expected license MIT, got ${pkg.license}`);
  }
  if (pkg.type !== 'module') {
    throw new Error(`${pkg.name}: expected type module`);
  }
  if (pkg.publishConfig?.access !== 'public') {
    throw new Error(`${pkg.name}: expected publishConfig.access === "public"`);
  }
  if (!pkg.exports || !pkg.types || !Array.isArray(pkg.files)) {
    throw new Error(`${pkg.name}: missing exports, types, or files field`);
  }

  // Runtime dependency license audit
  const notices = readFileSync(join(pkgDir, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  for (const dep of Object.keys(pkg.dependencies ?? {})) {
    const depPkgPath = join(pkgDir, 'node_modules', dep, 'package.json');
    const depPkg = JSON.parse(readFileSync(depPkgPath, 'utf8'));
    const license = typeof depPkg.license === 'string' ? depPkg.license : depPkg.license?.type;
    if (ALLOWED_LICENSES.has(license)) {
      continue;
    }
    if (license === 'Apache-2.0' && APACHE_ALLOWLIST.has(dep)) {
      if (!notices.includes(dep) || !notices.includes('Apache License')) {
        throw new Error(`${pkg.name}: ${dep} (Apache-2.0) missing from THIRD_PARTY_NOTICES.md`);
      }
      continue;
    }
    throw new Error(
      `${pkg.name}: disallowed runtime dependency license ${dep}@${depPkg.version} (${license})`,
    );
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
      throw new Error(`${pkg.name}: tarball missing required file "${expected}"`);
    }
  }

  const forbiddenPatterns = [
    /^src\//,
    /\.test\./,
    /__tests__/,
    /^coverage\//,
    /^tsconfig/,
    /^tsup\.config/,
    /^vitest\.config/,
    /^\.npmrc$/,
    /\.tgz$/,
    /^scripts\//,
  ];
  for (const filePath of packedPaths) {
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(filePath)) {
        throw new Error(`${pkg.name}: tarball contains forbidden file "${filePath}"`);
      }
    }
  }

  return { name: pkg.name, files: [...packedPaths].sort() };
}

try {
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });

  console.log('1. Auditing npm pack --dry-run manifests and runtime dependency licenses...');
  const tokensAudit = auditPackage('packages/tokens', [
    'package.json',
    'README.md',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'dist/index.js',
    'dist/index.d.ts',
    'dist/tokens.css',
    'dist/tailwind.css',
    'dist/legacy-aliases.css',
  ]);
  const uiAudit = auditPackage('packages/ui', [
    'package.json',
    'README.md',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'styles.css',
    'dist/index.js',
    'dist/index.d.ts',
  ]);

  console.log(
    `  ${tokensAudit.name} files (${tokensAudit.files.length}): ${tokensAudit.files.join(', ')}`,
  );
  console.log(`  ${uiAudit.name} files (${uiAudit.files.length}): ${uiAudit.files.join(', ')}`);

  console.log('2. Verifying clean tarball installation via npm install + npm ci...');
  const tarballsDir = join(tmpDir, 'tarballs');
  const installDir = join(tmpDir, 'install-check');
  mkdirSync(tarballsDir, { recursive: true });
  mkdirSync(installDir, { recursive: true });

  runInherit(
    'pnpm',
    ['pack', '--pack-destination', tarballsDir],
    resolve(rootDir, 'packages/tokens'),
  );
  runInherit('pnpm', ['pack', '--pack-destination', tarballsDir], resolve(rootDir, 'packages/ui'));

  const tarballs = readdirSync(tarballsDir).filter((f) => f.endsWith('.tgz'));
  const tokensTgz = tarballs.find((f) => f.includes('tokens'));
  const uiTgz = tarballs.find((f) => f.includes('ui') && !f.includes('tokens'));
  if (!tokensTgz || !uiTgz) {
    throw new Error('Failed to locate packed tarballs');
  }

  const tokensUrl = `file:${join(tarballsDir, tokensTgz).replace(/\\/g, '/')}`;
  const uiUrl = `file:${join(tarballsDir, uiTgz).replace(/\\/g, '/')}`;

  writeFileSync(
    join(installDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'pack-install-verify',
        private: true,
        type: 'module',
        dependencies: {
          react: '^19.2.8',
          'react-dom': '^19.2.8',
          tailwindcss: '^4.3.5',
          '@hopeui/tokens': tokensUrl,
          '@hopeui/ui': uiUrl,
        },
        overrides: {
          '@hopeui/tokens': tokensUrl,
        },
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(join(installDir, '.npmrc'), 'registry=https://registry.npmjs.org/\n');

  runInherit('npm', ['install', '--no-audit', '--no-fund'], installDir);
  runInherit('npm', ['ci', '--no-audit', '--no-fund'], installDir);

  // Verify JS imports and CSS subpaths resolve cleanly
  execFileSync(
    process.execPath,
    [
      '-e',
      "import('@hopeui/tokens').then(async (t) => { if (typeof t.initTheme !== 'function') throw new Error('missing initTheme'); const ui = await import('@hopeui/ui'); for (const k of ['Button','Alert','Progress','Skeleton','ToastProvider','Toaster','useToast','Select','NativeSelect','DataTable']) { if (!(k in ui)) throw new Error('missing ' + k); } console.log('Installed ESM imports verified cleanly.'); });",
    ],
    { cwd: installDir, stdio: 'inherit' },
  );

  for (const subpath of [
    'node_modules/@hopeui/tokens/dist/tokens.css',
    'node_modules/@hopeui/tokens/dist/tailwind.css',
    'node_modules/@hopeui/tokens/dist/legacy-aliases.css',
    'node_modules/@hopeui/ui/styles.css',
  ]) {
    if (!existsSync(join(installDir, subpath))) {
      throw new Error(`Missing installed CSS asset: ${subpath}`);
    }
  }

  console.log(
    'Pack audit PASSED: manifests, licenses, exports, and npm ci tarball installation verified.',
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
