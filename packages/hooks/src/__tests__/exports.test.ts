import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as hooks from '../index.js';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const srcRoot = join(packageRoot, 'src');

const EXPECTED_HOOKS = [
  'useControllableState',
  'useDisclosure',
  'useToggle',
  'usePrevious',
  'useLatest',
  'useEventCallback',
  'useIsomorphicLayoutEffect',
  'useIsClient',
  'useDebouncedValue',
  'useDebouncedCallback',
  'useThrottledCallback',
  'useInterval',
  'useTimeout',
  'useMediaQuery',
  'usePrefersReducedMotion',
  'usePrefersColorScheme',
  'useIsMobile',
  'useElementSize',
  'useIntersectionObserver',
  'useClickOutside',
  'useEventListener',
  'useHotkeys',
  'useDocumentVisibility',
  'useNetworkStatus',
  'useStorageState',
  'useBroadcastChannel',
  'useClipboard',
  'useUnsavedChanges',
  'useIdle',
  'useIdleLogout',
];

const toSlug = (name: string) => name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

interface PackageJson {
  version: string;
  sideEffects: boolean;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  exports: Record<string, unknown>;
}

const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as PackageJson;

describe('package surface', () => {
  it('exports exactly the 30 documented hooks from the root entry', () => {
    const exported = Object.keys(hooks).filter((name) => /^use[A-Z]/.test(name));
    expect(exported.sort()).toEqual([...EXPECTED_HOOKS].sort());
    for (const name of EXPECTED_HOOKS) {
      expect(typeof (hooks as Record<string, unknown>)[name]).toBe('function');
    }
  });

  it('maps one subpath export per hook to a matching entry file', () => {
    const entryFiles = readdirSync(join(srcRoot, 'entries'))
      .map((file) => file.replace(/\.ts$/, ''))
      .sort();
    const slugs = EXPECTED_HOOKS.map(toSlug).sort();
    expect(entryFiles).toEqual(slugs);

    const subpaths = Object.keys(pkg.exports)
      .filter((key) => key !== '.' && key !== './package.json')
      .map((key) => key.slice(2))
      .sort();
    expect(subpaths).toEqual(slugs);
    for (const slug of slugs) {
      expect(pkg.exports[`./${slug}`]).toEqual({
        types: `./dist/entries/${slug}.d.ts`,
        import: `./dist/entries/${slug}.js`,
      });
    }
  });

  it('depends only on @hopeui/core at runtime and has a React 19 peer', () => {
    expect(pkg.dependencies).toEqual({ '@hopeui/core': 'workspace:^' });
    expect(pkg.peerDependencies).toEqual({ react: '>=19' });
    expect(pkg.sideEffects).toBe(false);
  });

  it('declares use client in every hook module and entry barrel', () => {
    const firstStatement = (filePath: string) =>
      readFileSync(filePath, 'utf8')
        .split(/\r?\n/)
        .filter((line) => line.trim() !== '' && !line.trim().startsWith('//'))[0];

    expect(firstStatement(join(srcRoot, 'index.ts')), 'src/index.ts').toBe("'use client';");

    const entries = readdirSync(join(srcRoot, 'entries')).filter((file) => file.endsWith('.ts'));
    expect(entries).toHaveLength(30);
    for (const file of entries) {
      expect(firstStatement(join(srcRoot, 'entries', file)), `entries/${file}`).toBe(
        "'use client';",
      );
    }

    const modules = readdirSync(srcRoot).filter((file) => /^use-.*\.ts$/.test(file));
    expect(modules).toHaveLength(30);
    for (const file of modules) {
      expect(firstStatement(join(srcRoot, file)), file).toBe("'use client';");
    }
  });
});
