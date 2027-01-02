import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packagesDir = resolve(rootDir, 'packages');
const writeMode = process.argv.includes('--write');

function listPublicPackages() {
  return readdirSync(packagesDir)
    .filter((name) => existsSync(join(packagesDir, name, 'package.json')))
    .filter(
      (name) =>
        JSON.parse(readFileSync(join(packagesDir, name, 'package.json'), 'utf8')).private !== true,
    )
    .sort();
}

function walkEntryFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walkEntryFiles(full, out);
    } else if (stat.isFile() && /\.(?:ts|tsx)$/.test(entry) && !entry.endsWith('.d.ts')) {
      out.push(full);
    }
  }
  return out;
}

function listEntrySlugs(pkgDir) {
  const entriesDir = join(pkgDir, 'src', 'entries');
  if (!existsSync(entriesDir)) {
    return [];
  }
  return walkEntryFiles(entriesDir)
    .map((file) =>
      relative(entriesDir, file)
        .replace(/\\/g, '/')
        .replace(/\.(?:ts|tsx)$/, ''),
    )
    .sort();
}

const failures = [];

for (const name of listPublicPackages()) {
  const pkgDir = join(packagesDir, name);
  const pkgPath = join(pkgDir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const slugs = listEntrySlugs(pkgDir);
  const currentExports = pkg.exports ?? {};

  const expectedExports = {};
  if (currentExports['.']) {
    expectedExports['.'] = currentExports['.'];
  } else {
    expectedExports['.'] = { types: './dist/index.d.ts', import: './dist/index.js' };
  }

  for (const slug of slugs) {
    expectedExports[`./${slug}`] = {
      types: `./dist/entries/${slug}.d.ts`,
      import: `./dist/entries/${slug}.js`,
    };
  }

  // Preserve static CSS/asset exports and ./package.json in deterministic order.
  for (const [key, value] of Object.entries(currentExports)) {
    if (key.endsWith('.css')) {
      expectedExports[key] = value;
    }
  }
  expectedExports['./package.json'] = './package.json';

  if (writeMode) {
    pkg.exports = expectedExports;
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
    console.log(`Synced exports for ${pkg.name} (${slugs.length} subpath entries).`);
    continue;
  }

  const currentKeys = Object.keys(currentExports);
  const expectedKeys = Object.keys(expectedExports);

  for (const slug of slugs) {
    const key = `./${slug}`;
    const entry = currentExports[key];
    if (!entry || typeof entry !== 'object') {
      failures.push(`${pkg.name}: missing exports["${key}"] for src/entries/${slug}.ts`);
      continue;
    }
    const keys = Object.keys(entry);
    if (keys[0] !== 'types' || entry.types !== `./dist/entries/${slug}.d.ts`) {
      failures.push(
        `${pkg.name}: exports["${key}"].types must be first and equal "./dist/entries/${slug}.d.ts"`,
      );
    }
    if (entry.import !== `./dist/entries/${slug}.js`) {
      failures.push(`${pkg.name}: exports["${key}"].import must equal "./dist/entries/${slug}.js"`);
    }
  }

  for (const key of currentKeys) {
    if (key === '.' || key === './package.json' || key.endsWith('.css')) {
      continue;
    }
    if (!expectedKeys.includes(key)) {
      failures.push(
        `${pkg.name}: exports["${key}"] has no matching file in src/entries/${key.slice(2)}.ts`,
      );
    }
  }
}

if (!writeMode) {
  if (failures.length > 0) {
    console.error(`[HUI-REL-EXPORTS-001] Export check FAILED (${failures.length} issue(s)):`);
    for (const issue of failures) {
      console.error(`  - ${issue}`);
    }
    process.exit(1);
  }
  console.log('Exports check PASSED: every package.json#exports matches src/entries/*.ts.');
}
