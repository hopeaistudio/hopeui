import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokensCssPath = resolve(rootDir, 'packages/tokens/src/tokens.css');
const css = readFileSync(tokensCssPath, 'utf8');

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseBlocks(source) {
  const cleaned = stripComments(source);
  const blocks = new Map();
  const blockRe = /([^{}]+)\{([^{}]+)\}/g;
  let match;
  while ((match = blockRe.exec(cleaned)) !== null) {
    const selector = match[1].trim();
    const body = match[2];
    const props = blocks.get(selector) ?? new Map();
    const declRe = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
    let decl;
    while ((decl = declRe.exec(body)) !== null) {
      props.set(decl[1].trim(), decl[2].trim());
    }
    blocks.set(selector, props);
  }
  return blocks;
}

function parseRgb(triplet, name) {
  const parts = triplet.trim().split(/\s+/).map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    throw new Error(`Invalid RGB triplet for ${name}: "${triplet}"`);
  }
  return parts;
}

function linearize(channel) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance([r, g, b]) {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastRatio(rgbA, rgbB) {
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

const blocks = parseBlocks(css);
const MODES = ['dark', 'light'];
const ACCENTS = ['crimson', 'violet', 'gold', 'green'];

const TEXT_FGS = [
  '--color-text-primary',
  '--color-text-secondary',
  '--color-text-muted',
  '--color-accent-text',
  '--color-success-text',
  '--color-danger-text',
  '--color-warn-text',
];
const TEXT_BGS = [
  '--color-surface',
  '--color-panel-bg',
  '--color-panel-bg-subtle',
  '--color-input-bg',
  '--color-nav',
];
const ON_ACCENT_BGS = ['--color-accent', '--color-accent-hover'];
const UI_BGS = ['--color-surface', '--color-panel-bg', '--color-input-bg'];

const failures = [];
const summaryRows = [];

for (const mode of MODES) {
  const modeBlock = blocks.get(`[data-theme='${mode}']`);
  if (!modeBlock) {
    throw new Error(`Missing [data-theme='${mode}'] block in tokens.css`);
  }

  for (const accent of ACCENTS) {
    const comboSelector = `[data-theme='${mode}'][data-accent='${accent}']`;
    const comboBlock = blocks.get(comboSelector);
    if (!comboBlock) {
      throw new Error(`Missing ${comboSelector} block in tokens.css`);
    }

    const vars = new Map([...modeBlock.entries(), ...comboBlock.entries()]);
    const getRgb = (name) => {
      const value = vars.get(name);
      if (!value) {
        throw new Error(`Missing token ${name} for ${mode} x ${accent}`);
      }
      return parseRgb(value, `${mode}/${accent}/${name}`);
    };

    let minText = { ratio: Infinity, pair: '' };
    let minOnAccent = { ratio: Infinity, pair: '' };
    let minUi = { ratio: Infinity, pair: '' };

    for (const fg of TEXT_FGS) {
      for (const bg of TEXT_BGS) {
        const ratio = contrastRatio(getRgb(fg), getRgb(bg));
        const pair = `${fg} on ${bg}`;
        if (ratio < minText.ratio) {
          minText = { ratio, pair };
        }
        if (ratio < 4.5) {
          failures.push(`${mode} x ${accent} [text < 4.5]: ${pair} = ${ratio.toFixed(2)}:1`);
        }
      }
    }

    for (const bg of ON_ACCENT_BGS) {
      const ratio = contrastRatio(getRgb('--color-on-accent'), getRgb(bg));
      const pair = `--color-on-accent on ${bg}`;
      if (ratio < minOnAccent.ratio) {
        minOnAccent = { ratio, pair };
      }
      if (ratio < minText.ratio) {
        minText = { ratio, pair };
      }
      if (ratio < 4.5) {
        failures.push(`${mode} x ${accent} [on-accent < 4.5]: ${pair} = ${ratio.toFixed(2)}:1`);
      }
    }

    for (const bg of UI_BGS) {
      const ratio = contrastRatio(getRgb('--color-accent'), getRgb(bg));
      const pair = `--color-accent on ${bg}`;
      if (ratio < minUi.ratio) {
        minUi = { ratio, pair };
      }
      if (ratio < 3.0) {
        failures.push(`${mode} x ${accent} [non-text UI < 3.0]: ${pair} = ${ratio.toFixed(2)}:1`);
      }
    }

    summaryRows.push({
      combination: `${mode} x ${accent}`,
      minText: `${minText.ratio.toFixed(2)}:1 (${minText.pair})`,
      minOnAccent: `${minOnAccent.ratio.toFixed(2)}:1 (${minOnAccent.pair})`,
      minUi: `${minUi.ratio.toFixed(2)}:1 (${minUi.pair})`,
    });
  }
}

console.log('WCAG 2.1 AA Contrast Matrix (8 Theme Combinations):');
console.log('----------------------------------------------------------------------------------');
for (const row of summaryRows) {
  console.log(
    `${row.combination.padEnd(16)} | min text: ${row.minText} | on-accent: ${row.minOnAccent} | min UI: ${row.minUi}`,
  );
}
console.log('----------------------------------------------------------------------------------');

if (failures.length > 0) {
  console.error(`\nContrast check FAILED with ${failures.length} violation(s):`);
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  'All 8 combinations passed WCAG 2.1 AA contrast thresholds (text >= 4.5:1, UI >= 3.0:1).',
);
