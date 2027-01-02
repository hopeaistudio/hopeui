# @hopeui/tokens

Accessible 2x4 design token matrix (`dark` | `light` x `crimson` | `violet` | `gold` | `green`), density presets, motion/elevation/z-index/data-viz/AI/syntax tokens, Tailwind CSS v4 `@theme inline` bridge, custom WCAG 2.1 AA accent generator, optional legacy aliases, and framework-free theme persistence utilities.

## Installation

```bash
npm install @hopeui/tokens@^0.3.0
```

## CSS Subpath Exports

- `@hopeui/tokens/tokens.css`: Core RGB triplet color tokens, typography, spacing, border radius (`--token-radius-sm/md/lg`), breakpoints (`--bp-sm/md/lg/xl`), motion (`--token-duration-fast/normal/slow`, `--token-ease-standard/enter/exit`), z-index (`--token-z-base/raised/sticky/overlay/modal/popover/toast/tooltip/skiplink`), density presets (`compact`, `default`, `comfortable` via `--token-control-h-sm/md/lg`, `--token-cell-px`, `--token-cell-py`, `--token-panel-p`), elevation shadows (`--token-shadow-raised/overlay/modal/toast`), 8-series data visualization palette (`--color-dataviz-1..8`), AI/code/syntax tokens (`--color-ai-reasoning`, `--color-ai-tool`, `--color-code-bg`, `--color-syntax-*`), and WCAG 2.1 AA semantic text tokens (`--color-on-accent`, `--color-accent-text`, `--color-success-text`, `--color-danger-text`, `--color-warn-text`).
- `@hopeui/tokens/tailwind.css`: 43-variable Tailwind CSS v4 `@theme inline` semantic bridge (mapping `--color-chart-1..8`, `--shadow-raised/overlay/modal/toast`, `--ease-standard/enter/exit`, `--spacing-control-sm/md/lg`, `--color-reasoning`, `--color-tool`, `--color-code`, and surface/accent tokens). Import after `@import 'tailwindcss';` and `@import '@hopeui/tokens/tokens.css';`.
- `@hopeui/tokens/legacy-aliases.css`: Optional opt-in aliases mapping older variable names to current token names for incremental migrations. Not imported by default.

### Decorative Border Note

`--color-border` (`--color-line` in Tailwind) is intended as a decorative structural separator. Interactive controls should pair distinct surfaces, focus rings (`--color-accent`, >= 3:1 contrast), or explicit active indicators rather than relying solely on `--color-border`.

## JavaScript / TypeScript API

```ts
import {
  ACCENT_PRESETS,
  DEFAULT_STORAGE_KEY,
  DENSITY_PRESETS,
  THEME_MODES,
  applyTheme,
  getStoredTheme,
  getThemeState,
  initTheme,
  registerAccent,
  setAccent,
  setDensity,
  setThemeMode,
} from '@hopeui/tokens';

initTheme({ storageKey: 'my-app-theme', defaultAccent: 'violet' });
setThemeMode('light', { storageKey: 'my-app-theme' });
setAccent('green', { storageKey: 'my-app-theme' });
setDensity('compact', { storageKey: 'my-app-theme' });
```

`initTheme(options)` accepts `{ storageKey, defaultTheme, defaultAccent }` and restores persisted preferences when present (re-evaluating `prefers-color-scheme` whenever `followSystem: true` is persisted). Density is configured separately with `setDensity('compact' | 'default' | 'comfortable', options)` or via `applyTheme({ theme, accent, density, followSystem }, options)`. Every `applyTheme` call updates `document.documentElement` (including `data-theme-preference="system"` when `followSystem: true`), persists to `localStorage`, and dispatches a `hopeui:theme-change` `CustomEvent` on `document.defaultView` with the applied state in `event.detail`.

## Custom Brand Accent Generator (`@hopeui/tokens/accent`)

Generate WCAG 2.1 AA compliant custom brand accents for both `dark` and `light` themes. `createAccentTheme`, `accentThemeToCss`, and `validateContrast` are available from both `@hopeui/tokens/accent` and `@hopeui/tokens`; DOM registration via `registerAccent` is exported from `@hopeui/tokens`:

```ts
import { registerAccent } from '@hopeui/tokens';
import { accentThemeToCss, createAccentTheme, validateContrast } from '@hopeui/tokens/accent';

const brand = createAccentTheme('#2563eb', { id: 'cobalt' });
const unregister = registerAccent(brand);
const cssText = accentThemeToCss(brand);
const check = validateContrast(brand.light.onAccent, brand.light.accent, 'text');
if (check.pass) {
  // Meets WCAG 2.1 AA (>= 4.5:1 for 'text', >= 3.0:1 for 'ui').
}
unregister();
```

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
