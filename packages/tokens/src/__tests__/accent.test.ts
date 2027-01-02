import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HopeUIError } from '@hopeui/core';
import { contrastRatio, parseColor } from '../accent.js';
import {
  type RgbTriplet,
  accentThemeToCss,
  createAccentTheme,
  validateContrast,
} from '../entries/accent.js';

const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokensCss = readFileSync(resolve(srcDir, 'tokens.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

function block(selector: string): Map<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^{}]+)\\}`).exec(tokensCss);
  const props = new Map<string, string>();
  if (!match) {
    return props;
  }
  for (const decl of match[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    props.set(decl[1], decl[2].trim());
  }
  return props;
}

function rgb(value: string | undefined): RgbTriplet {
  const parts = (value ?? '').split(/\s+/).map(Number);
  return [parts[0], parts[1], parts[2]];
}

function expectClose(actual: RgbTriplet, expected: RgbTriplet): void {
  for (let i = 0; i < 3; i += 1) {
    expect(
      Math.abs(actual[i] - expected[i]),
      `${actual.join(' ')} vs ${expected.join(' ')}`,
    ).toBeLessThanOrEqual(1);
  }
}

const TEXT_BGS = [
  '--color-surface',
  '--color-panel-bg',
  '--color-panel-bg-subtle',
  '--color-input-bg',
  '--color-nav',
];
const UI_BGS = ['--color-surface', '--color-panel-bg', '--color-input-bg'];

describe('@hopeui/tokens v0.2.0 CSS contracts', () => {
  it('defines motion, stacking, and default density tokens on :root', () => {
    const root = block(':root');
    expect(root.get('--token-duration-fast')).toBe('120ms');
    expect(root.get('--token-duration-normal')).toBe('200ms');
    expect(root.get('--token-duration-slow')).toBe('320ms');
    expect(root.get('--token-ease-standard')).toBe('cubic-bezier(0.2, 0, 0, 1)');
    expect(root.get('--token-ease-enter')).toBe('cubic-bezier(0.05, 0.7, 0.1, 1)');
    expect(root.get('--token-ease-exit')).toBe('cubic-bezier(0.3, 0, 0.8, 0.15)');
    const z = [
      'base',
      'raised',
      'sticky',
      'overlay',
      'modal',
      'popover',
      'toast',
      'tooltip',
      'skiplink',
    ];
    expect(z.map((name) => root.get(`--token-z-${name}`))).toEqual([
      '0',
      '10',
      '20',
      '40',
      '50',
      '60',
      '70',
      '80',
      '90',
    ]);
    expect(root.get('--token-control-h-md')).toBe('36px');
    expect(root.get('--token-cell-px')).toBe('16px');
    expect(root.get('--token-cell-py')).toBe('10px');
  });

  it('defines all three density tiers with exact metrics', () => {
    const expected: Record<string, string[]> = {
      compact: ['28px', '32px', '36px', '12px', '6px', '12px'],
      default: ['32px', '36px', '40px', '16px', '10px', '16px'],
      comfortable: ['36px', '40px', '44px', '20px', '14px', '24px'],
    };
    const keys = [
      '--token-control-h-sm',
      '--token-control-h-md',
      '--token-control-h-lg',
      '--token-cell-px',
      '--token-cell-py',
      '--token-panel-p',
    ];
    for (const [tier, values] of Object.entries(expected)) {
      const props = block(`[data-density='${tier}']`);
      expect(
        keys.map((key) => props.get(key)),
        tier,
      ).toEqual(values);
    }
  });

  it('collapses durations under prefers-reduced-motion', () => {
    expect(tokensCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*:root\s*\{[^}]*--token-duration-fast:\s*0\.01ms;[^}]*--token-duration-normal:\s*0\.01ms;[^}]*--token-duration-slow:\s*0\.01ms;/,
    );
  });

  it('defines shadows, dataviz, AI, code, and syntax tokens for both modes (all 8 themes)', () => {
    const required = [
      '--token-shadow-raised',
      '--token-shadow-overlay',
      '--token-shadow-modal',
      '--token-shadow-toast',
      ...Array.from({ length: 8 }, (_, i) => `--color-dataviz-${i + 1}`),
      '--color-ai-reasoning',
      '--color-ai-tool',
      '--color-code-bg',
      ...[
        'keyword',
        'string',
        'comment',
        'function',
        'constant',
        'parameter',
        'punctuation',
        'string-expression',
        'link',
        'inserted',
        'deleted',
      ].map((role) => `--color-syntax-${role}`),
    ];
    for (const mode of ['dark', 'light']) {
      const props = block(`[data-theme='${mode}']`);
      for (const token of required) {
        expect(props.has(token), `${mode} missing ${token}`).toBe(true);
      }
      expect(props.get('--color-dataviz-1')).toBe(mode === 'dark' ? '96 165 250' : '37 99 235');
      expect(props.get('--color-code-bg')).toBe(mode === 'dark' ? '18 18 32' : '243 244 246');
    }
  });

  it('keeps the accent generator surfaces in sync with tokens.css', () => {
    for (const mode of ['dark', 'light'] as const) {
      const props = block(`[data-theme='${mode}']`);
      const theme = createAccentTheme('#2563EB', { id: 'sync-check' });
      const tokens = theme[mode];
      for (const bg of UI_BGS) {
        expect(contrastRatio(tokens.accent, rgb(props.get(bg)))).toBeGreaterThanOrEqual(3);
      }
      for (const bg of TEXT_BGS) {
        expect(contrastRatio(tokens.accentText, rgb(props.get(bg)))).toBeGreaterThanOrEqual(4.5);
      }
      const onAccent = rgb(
        block(`[data-theme='${mode}'][data-accent='crimson']`).get('--color-on-accent'),
      );
      expect(tokens.onAccent).toEqual(onAccent);
    }
  });
});

describe('createAccentTheme', () => {
  const regression: Array<
    [string, 'light' | 'dark', RgbTriplet, RgbTriplet, RgbTriplet, RgbTriplet]
  > = [
    ['#2563EB', 'light', [37, 99, 235], [18, 79, 214], [71, 126, 241], [37, 99, 235]],
    ['#2563EB', 'dark', [58, 121, 255], [85, 141, 255], [54, 106, 216], [111, 159, 255]],
    ['#FFFF00', 'light', [122, 122, 0], [104, 104, 0], [142, 143, 62], [118, 118, 0]],
    ['#000000', 'dark', [129, 129, 129], [144, 144, 144], [111, 111, 111], [160, 160, 160]],
  ];

  it.each(regression)(
    'matches the regression fixture for %s (%s)',
    (color, mode, accent, hover, muted, text) => {
      const tokens = createAccentTheme(color, { id: 'brand' })[mode];
      expectClose(tokens.accent, accent);
      expectClose(tokens.accentHover, hover);
      expectClose(tokens.accentMuted, muted);
      expectClose(tokens.accentText, text);
    },
  );

  it.each([
    ['#2563EB'],
    ['#9B0A1E'],
    ['#FF3B5C'],
    ['#FFFF00'],
    ['#06B6D4'],
    ['#6B7280'],
    ['#000000'],
    ['#FFFFFF'],
    ['#F97316'],
  ])('satisfies every WCAG pairing for %s in both modes', (color) => {
    const theme = createAccentTheme(color, { id: 'brand' });
    const surfaces = {
      dark: {
        text: [
          [26, 26, 46],
          [42, 42, 62],
          [50, 50, 72],
          [53, 53, 80],
          [30, 30, 46],
        ],
        ui: [
          [26, 26, 46],
          [42, 42, 62],
          [53, 53, 80],
        ],
      },
      light: {
        text: [
          [247, 248, 250],
          [255, 255, 255],
        ],
        ui: [
          [247, 248, 250],
          [255, 255, 255],
        ],
      },
    } as const;
    for (const mode of ['dark', 'light'] as const) {
      const tokens = theme[mode];
      expect(contrastRatio(tokens.onAccent, tokens.accent)).toBeGreaterThanOrEqual(4.5);
      for (const bg of surfaces[mode].ui) {
        expect(contrastRatio(tokens.accent, bg as RgbTriplet)).toBeGreaterThanOrEqual(3);
      }
      for (const bg of surfaces[mode].text) {
        expect(contrastRatio(tokens.accentText, bg as RgbTriplet)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(Object.keys(theme.scale)).toEqual([
      '50',
      '100',
      '200',
      '300',
      '400',
      '500',
      '600',
      '700',
      '800',
      '900',
    ]);
  });

  it('accepts #RGB, #RRGGBB, rgb(r g b), r g b, and triplet inputs', () => {
    expect(parseColor('#0af')).toEqual([0, 170, 255]);
    expect(parseColor('#00AAFF')).toEqual([0, 170, 255]);
    expect(parseColor('rgb(0 170 255)')).toEqual([0, 170, 255]);
    expect(parseColor('0 170 255')).toEqual([0, 170, 255]);
    expect(parseColor([0, 170, 255])).toEqual([0, 170, 255]);
  });

  it.each([['red'], ['#12345'], ['rgb(0, 170, 255)'], ['256 0 0'], ['rgb(1 2 300)']])(
    'rejects invalid color %s with HUI-TOK-ACCENT-001',
    (input) => {
      expect(() => createAccentTheme(input, { id: 'brand' })).toThrowError(
        expect.objectContaining({ code: 'HUI-TOK-ACCENT-001' }),
      );
    },
  );

  it('rejects invalid triplets with HUI-TOK-ACCENT-001', () => {
    expect(() => parseColor([1, 2] as unknown as RgbTriplet)).toThrow(HopeUIError);
    expect(() => parseColor([1, 2, 3.5])).toThrow(HopeUIError);
    expect(() => parseColor(42 as unknown as string)).toThrow(HopeUIError);
  });

  it.each([['Brand'], ['a'], ['1brand'], ['crimson'], ['brand_x'], ['x'.repeat(33)]])(
    'rejects invalid or reserved id %s with HUI-TOK-ACCENT-002',
    (id) => {
      expect(() => createAccentTheme('#2563EB', { id })).toThrowError(
        expect.objectContaining({ code: 'HUI-TOK-ACCENT-002' }),
      );
    },
  );

  it('throws in strict mode when the dark blue accent needs adjustment', () => {
    let error: unknown;
    try {
      createAccentTheme('#2563EB', { id: 'brand', strict: true });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(HopeUIError);
    const hopeError = error as HopeUIError;
    expect(hopeError.code).toBe('HUI-TOK-ACCENT-001');
    expect(hopeError.message).toContain('dark');
    expect(hopeError.details?.suggested).toBeDefined();
  });

  it('limits strict checks to the requested mode', () => {
    expect(() => createAccentTheme('#2563EB', { id: 'brand', strict: 'light' })).not.toThrow();
    expect(() => createAccentTheme('#2563EB', { id: 'brand', strict: 'dark' })).toThrowError(
      expect.objectContaining({ code: 'HUI-TOK-ACCENT-001' }),
    );
    expect(() => createAccentTheme('#FFFFFF', { id: 'brand', strict: 'dark' })).not.toThrow();
  });

  it('reports per-mode adjustment flags', () => {
    expect(createAccentTheme('#2563EB', { id: 'brand' }).adjusted).toEqual({
      light: false,
      dark: true,
    });
    expect(createAccentTheme('#000000', { id: 'brand' }).adjusted).toEqual({
      light: false,
      dark: true,
    });
    expect(createAccentTheme('#FFFFFF', { id: 'brand' }).adjusted).toEqual({
      light: true,
      dark: false,
    });
  });

  it('serializes both mode blocks to CSS', () => {
    const css = accentThemeToCss(createAccentTheme('#2563EB', { id: 'ocean' }));
    expect(css).toContain("[data-theme='dark'][data-accent='ocean'] {");
    expect(css).toContain("[data-theme='light'][data-accent='ocean'] {");
    expect(css).toContain('--color-accent: 37 99 235;');
    expect(css).toContain('--color-on-accent: 18 18 32;');
    expect(css).toContain('--color-accent-900:');
    expect(css.match(/--color-accent-text:/g)).toHaveLength(2);
  });

  it('validates contrast with text and ui thresholds', () => {
    expect(validateContrast('#FFFFFF', '#000000', 'text')).toEqual({ ratio: 21, pass: true });
    const ui = validateContrast('#767676', '#FFFFFF', 'ui');
    expect(ui.pass).toBe(true);
    expect(validateContrast('#AAAAAA', '#FFFFFF', 'text').pass).toBe(false);
    expect(validateContrast('#AAAAAA', '#FFFFFF', 'ui').pass).toBe(false);
  });
});
