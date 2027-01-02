import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokensCss = readFileSync(resolve(srcDir, 'tokens.css'), 'utf8');
const tailwindCss = readFileSync(resolve(srcDir, 'tailwind.css'), 'utf8');
const legacyCss = readFileSync(resolve(srcDir, 'legacy-aliases.css'), 'utf8');

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseBlocks(css: string): Map<string, Map<string, string>> {
  const cleaned = stripComments(css);
  const blocks = new Map<string, Map<string, string>>();
  const blockRe = /([^{}]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(cleaned)) !== null) {
    const selector = match[1].trim();
    const body = match[2];
    const props = blocks.get(selector) ?? new Map<string, string>();
    const declRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
    let decl: RegExpExecArray | null;
    while ((decl = declRe.exec(body)) !== null) {
      props.set(decl[1].trim(), decl[2].trim());
    }
    blocks.set(selector, props);
  }
  return blocks;
}

describe('@hopeui/tokens CSS contracts', () => {
  it('defines all 2x4 theme matrix selectors and generic tokens without legacy names', () => {
    const blocks = parseBlocks(tokensCss);

    expect(tokensCss).not.toMatch(/--color-sidebar/);
    expect(tokensCss).not.toMatch(/--color-main-bg/);
    expect(tokensCss).not.toMatch(/--color-brand/);

    const root = blocks.get(':root');
    expect(root).toBeDefined();
    expect(root?.get('--token-radius-sm')).toBe('6px');
    expect(root?.get('--token-radius-md')).toBe('10px');
    expect(root?.get('--token-radius-lg')).toBe('14px');
    expect(root?.has('--radius-sm')).toBe(false);
    expect(root?.has('--radius-md')).toBe(false);
    expect(root?.has('--radius-lg')).toBe(false);
    expect(root?.get('--bp-sm')).toBe('640px');
    expect(root?.get('--bp-md')).toBe('768px');
    expect(root?.get('--bp-lg')).toBe('1024px');
    expect(root?.get('--bp-xl')).toBe('1280px');

    for (const mode of ['dark', 'light']) {
      const modeBlock = blocks.get(`[data-theme='${mode}']`);
      expect(modeBlock).toBeDefined();
      for (const required of [
        '--color-nav',
        '--color-nav-hover',
        '--color-nav-active',
        '--color-border',
        '--color-panel-bg',
        '--color-panel-bg-subtle',
        '--color-input-bg',
        '--color-input-bg-focus',
        '--color-text-primary',
        '--color-text-secondary',
        '--color-text-muted',
        '--color-surface',
        '--color-success-text',
        '--color-danger-text',
        '--color-warn-text',
      ]) {
        expect(modeBlock?.has(required), `${mode} missing ${required}`).toBe(true);
      }
      expect(modeBlock?.has('--color-panel')).toBe(false);
      expect(modeBlock?.has('--color-panel-2')).toBe(false);

      for (const accent of ['crimson', 'violet', 'gold', 'green']) {
        const combo = blocks.get(`[data-theme='${mode}'][data-accent='${accent}']`);
        expect(combo, `missing ${mode}x${accent}`).toBeDefined();
        expect(combo?.has('--color-accent')).toBe(true);
        expect(combo?.has('--color-accent-hover')).toBe(true);
        expect(combo?.has('--color-on-accent')).toBe(true);
        expect(combo?.has('--color-accent-text')).toBe(true);
      }
    }
  });

  it('defines exact 43 @theme inline variables in tailwind.css with zero self-references', () => {
    const blocks = parseBlocks(tailwindCss);
    const themeBlock = blocks.get('@theme inline');
    expect(themeBlock).toBeDefined();

    const expected: Record<string, string> = {
      '--color-canvas': 'rgb(var(--color-surface))',
      '--color-panel': 'rgb(var(--color-panel-bg))',
      '--color-panel-2': 'rgb(var(--color-panel-bg-subtle))',
      '--color-line': 'rgb(var(--color-border))',
      '--color-fg': 'rgb(var(--color-text-primary))',
      '--color-fg-muted': 'rgb(var(--color-text-secondary))',
      '--color-fg-faint': 'rgb(var(--color-text-muted))',
      '--color-field': 'rgb(var(--color-input-bg))',
      '--color-field-focus': 'rgb(var(--color-input-bg-focus))',
      '--color-primary': 'rgb(var(--color-accent))',
      '--color-primary-hover': 'rgb(var(--color-accent-hover))',
      '--color-on-primary': 'rgb(var(--color-on-accent))',
      '--color-primary-text': 'rgb(var(--color-accent-text))',
      '--color-ok': 'rgb(var(--color-success-text))',
      '--color-destructive': 'rgb(var(--color-danger-text))',
      '--color-warning': 'rgb(var(--color-warn-text))',
      '--radius-sm': 'var(--token-radius-sm)',
      '--radius-md': 'var(--token-radius-md)',
      '--radius-lg': 'var(--token-radius-lg)',
      '--shadow-raised': 'var(--token-shadow-raised)',
      '--shadow-overlay': 'var(--token-shadow-overlay)',
      '--shadow-modal': 'var(--token-shadow-modal)',
      '--shadow-toast': 'var(--token-shadow-toast)',
      '--ease-standard': 'var(--token-ease-standard)',
      '--ease-enter': 'var(--token-ease-enter)',
      '--ease-exit': 'var(--token-ease-exit)',
      '--spacing-control-sm': 'var(--token-control-h-sm)',
      '--spacing-control-md': 'var(--token-control-h-md)',
      '--spacing-control-lg': 'var(--token-control-h-lg)',
      '--spacing-cell-x': 'var(--token-cell-px)',
      '--spacing-cell-y': 'var(--token-cell-py)',
      '--spacing-panel': 'var(--token-panel-p)',
      '--color-chart-1': 'rgb(var(--color-dataviz-1))',
      '--color-chart-2': 'rgb(var(--color-dataviz-2))',
      '--color-chart-3': 'rgb(var(--color-dataviz-3))',
      '--color-chart-4': 'rgb(var(--color-dataviz-4))',
      '--color-chart-5': 'rgb(var(--color-dataviz-5))',
      '--color-chart-6': 'rgb(var(--color-dataviz-6))',
      '--color-chart-7': 'rgb(var(--color-dataviz-7))',
      '--color-chart-8': 'rgb(var(--color-dataviz-8))',
      '--color-reasoning': 'rgb(var(--color-ai-reasoning))',
      '--color-tool': 'rgb(var(--color-ai-tool))',
      '--color-code': 'rgb(var(--color-code-bg))',
    };

    expect(themeBlock?.size).toBe(43);
    for (const [key, value] of Object.entries(expected)) {
      expect(themeBlock?.get(key)).toBe(value);
      const referenced = value.match(/var\((--[a-z0-9-]+)\)/i)?.[1];
      expect(referenced).toBeDefined();
      expect(referenced).not.toBe(key);
    }

    expect(tailwindCss).not.toContain('@import');
    expect(tokensCss).not.toContain('legacy-aliases');
  });

  it('maps every legacy alias in legacy-aliases.css to an existing generic token', () => {
    const tokenBlocks = parseBlocks(tokensCss);
    const legacyBlocks = parseBlocks(legacyCss);

    const rootLegacy = legacyBlocks.get(':root');
    const themeLegacy = legacyBlocks.get('[data-theme]');
    expect(rootLegacy).toBeDefined();
    expect(themeLegacy).toBeDefined();

    const expectedRootAliases: Record<string, string> = {
      '--radius-sm': '--token-radius-sm',
      '--radius-md': '--token-radius-md',
      '--radius-lg': '--token-radius-lg',
    };
    for (const [alias, target] of Object.entries(expectedRootAliases)) {
      expect(rootLegacy?.get(alias)).toBe(`var(${target})`);
      expect(tokenBlocks.get(':root')?.has(target)).toBe(true);
    }

    const expectedThemeAliases: Record<string, string> = {
      '--color-sidebar': '--color-nav',
      '--color-sidebar-hover': '--color-nav-hover',
      '--color-sidebar-active': '--color-nav-active',
      '--color-sidebar-border': '--color-border',
      '--color-main-bg': '--color-panel-bg',
      '--color-main-bg-light': '--color-panel-bg-subtle',
      '--color-brand': '--color-accent',
      '--color-brand-50': '--color-accent-50',
      '--color-brand-100': '--color-accent-100',
      '--color-brand-200': '--color-accent-200',
      '--color-brand-300': '--color-accent-300',
      '--color-brand-400': '--color-accent-400',
      '--color-brand-500': '--color-accent-500',
      '--color-brand-600': '--color-accent-600',
      '--color-brand-700': '--color-accent-700',
      '--color-brand-800': '--color-accent-800',
      '--color-brand-900': '--color-accent-900',
    };

    const darkTokens = tokenBlocks.get("[data-theme='dark']");
    const darkCrimson = tokenBlocks.get("[data-theme='dark'][data-accent='crimson']");

    for (const [alias, target] of Object.entries(expectedThemeAliases)) {
      expect(themeLegacy?.get(alias)).toBe(`var(${target})`);
      const existsInTokens = Boolean(darkTokens?.has(target) || darkCrimson?.has(target));
      expect(existsInTokens, `target ${target} missing from tokens.css`).toBe(true);
    }

    // Verify resolved values of all legacy aliases match their target generic tokens across all 8 combinations
    const rootTokens = tokenBlocks.get(':root')!;
    for (const [alias, target] of Object.entries(expectedRootAliases)) {
      const refTarget = rootLegacy?.get(alias)?.match(/^var\((--[a-z0-9-]+)\)$/)?.[1];
      expect(refTarget).toBe(target);
      expect(rootTokens.get(refTarget!)).toBe(rootTokens.get(target));
    }
    for (const mode of ['dark', 'light']) {
      const modeMap = tokenBlocks.get(`[data-theme='${mode}']`)!;
      for (const accent of ['crimson', 'violet', 'gold', 'green']) {
        const accentMap = tokenBlocks.get(`[data-theme='${mode}'][data-accent='${accent}']`)!;
        const combined = new Map([...modeMap.entries(), ...accentMap.entries()]);
        for (const [alias, target] of Object.entries(expectedThemeAliases)) {
          const refTarget = themeLegacy?.get(alias)?.match(/^var\((--[a-z0-9-]+)\)$/)?.[1];
          expect(refTarget).toBe(target);
          expect(combined.get(refTarget!)).toBeDefined();
          expect(combined.get(refTarget!)).toBe(combined.get(target));
        }
      }
    }
  });
});
