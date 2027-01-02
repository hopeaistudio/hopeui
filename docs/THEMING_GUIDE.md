# Theming and Design Tokens Guide

`@hopeui/tokens` provides a multi-axis CSS custom property system (`data-theme`, `data-accent`, and `data-density`) paired with a 43-variable Tailwind CSS v4 `@theme inline` bridge, custom WCAG 2.1 AA accent generation, and framework-free runtime helpers.

## Theme, Accent & Density Axes

Apply the attributes to `<html>`:

```html
<html lang="en" data-theme="dark" data-accent="crimson" data-density="default"></html>
```

- **Mode axis (`data-theme`)**: `dark`, `light`
- **Accent axis (`data-accent`)**: `crimson`, `violet`, `gold`, `green` (or custom IDs registered via `registerAccent`)
- **Density axis (`data-density`)**: `compact`, `default`, `comfortable` (can be set on `<html>` or scoped to any subtree)

All color variables in `@hopeui/tokens/tokens.css` store space-separated RGB triplets so applications can compose alpha values directly:

```css
.custom-surface {
  background-color: rgb(var(--color-panel-bg));
  border-color: rgb(var(--color-accent) / 0.4);
}
```

## Extended Semantic Token Families

Beyond base surface, navigation, form field, border, text, and status tokens, `@hopeui/tokens/tokens.css` defines the following exact CSS custom properties:

- **Motion**: `--token-duration-fast` (`120ms`), `--token-duration-normal` (`200ms`), `--token-duration-slow` (`320ms`), `--token-ease-standard`, `--token-ease-enter`, `--token-ease-exit`
- **Stacking Order (z-index)**: `--token-z-base` (`0`), `--token-z-raised` (`10`), `--token-z-sticky` (`20`), `--token-z-overlay` (`40`), `--token-z-modal` (`50`), `--token-z-popover` (`60`, sits above modals so dropdowns and popovers inside dialogs stay visible), `--token-z-toast` (`70`), `--token-z-tooltip` (`80`), `--token-z-skiplink` (`90`)
- **Elevation**: `--token-shadow-raised`, `--token-shadow-overlay`, `--token-shadow-modal`, `--token-shadow-toast`
- **Density Metrics**: `--token-control-h-sm`, `--token-control-h-md`, `--token-control-h-lg`, `--token-cell-px`, `--token-cell-py`, `--token-panel-p`
  - `compact`: control heights `28px / 32px / 36px`, cell padding `12px / 6px`, panel padding `12px`
  - `default`: control heights `32px / 36px / 40px`, cell padding `16px / 10px`, panel padding `16px`
  - `comfortable`: control heights `36px / 40px / 44px`, cell padding `20px / 14px`, panel padding `24px`
- **Data Visualization**: 8-series accessible RGB palette (`--color-dataviz-1` through `--color-dataviz-8`), exposed in Tailwind CSS v4 as `--color-chart-1` through `--color-chart-8`
- **AI & Code Syntax**: `--color-ai-reasoning`, `--color-ai-tool`, `--color-code-bg`, plus 11 syntax tokens (`--color-syntax-keyword`, `--color-syntax-string`, `--color-syntax-comment`, `--color-syntax-function`, `--color-syntax-constant`, `--color-syntax-parameter`, `--color-syntax-punctuation`, `--color-syntax-string-expression`, `--color-syntax-link`, `--color-syntax-inserted`, `--color-syntax-deleted`) bridged to Shiki CSS variables by `@hopeui/ai/styles.css`

### Reduced Motion Behavior

Under `@media (prefers-reduced-motion: reduce)`, `@hopeui/tokens/tokens.css` automatically sets `--token-duration-fast`, `--token-duration-normal`, and `--token-duration-slow` to `0.01ms` on `:root`. This preserves `transitionend` event delivery for JavaScript animations while eliminating distracting motion. Components such as `Spinner`, `Skeleton`, and indeterminate `Progress` also halt animations when reduced motion is active.

## WCAG 2.1 AA Semantic Tokens & Custom Accent Validation

Every combination in the 2x4 theme matrix and mode-level palette is verified automatically by `pnpm test:contrast`:

- Normal text (`--color-text-primary`, `--color-text-secondary`, `--color-text-muted`, `--color-accent-text`, `--color-success-text`, `--color-danger-text`, `--color-warn-text`) achieves **>= 4.5:1** across `--color-surface`, `--color-panel-bg`, `--color-panel-bg-subtle`, `--color-input-bg`, and `--color-nav`.
- Primary button labels (`--color-on-accent`) achieve **>= 4.5:1** on both `--color-accent` and `--color-accent-hover`.
- Focus rings and primary UI indicators (`--color-accent`) achieve **>= 3.0:1** on `--color-surface`, `--color-panel-bg`, and `--color-input-bg`.
- Data visualization tokens (`--color-dataviz-1..8`) achieve **>= 3.0:1** on surface and panel backgrounds; AI and syntax tokens achieve **>= 4.5:1** on their target backgrounds.

To generate, validate, and register a custom brand accent at runtime or build time, import `registerAccent` from `@hopeui/tokens` and the color generation/validation helpers from `@hopeui/tokens/accent`. Always call `registerAccent` before `initTheme` so a persisted custom accent is restored on reload:

```ts
import { initTheme, registerAccent, setAccent } from '@hopeui/tokens';
import { accentThemeToCss, createAccentTheme, validateContrast } from '@hopeui/tokens/accent';

const brand = createAccentTheme('#2563eb', { id: 'cobalt' });

// validateContrast(fg, bg, kind) accepts 'text' (>= 4.5:1) or 'ui' (>= 3.0:1)
const buttonTextCheck = validateContrast(brand.light.onAccent, brand.light.accent, 'text');
if (buttonTextCheck.pass) {
  console.log(`Light on-accent ratio: ${buttonTextCheck.ratio.toFixed(2)}:1`);
}

// Register before initTheme() so persisted custom accents are accepted
const unregister = registerAccent(brand);
initTheme({ storageKey: 'my-app-theme', defaultAccent: 'cobalt' });
setAccent('cobalt', { storageKey: 'my-app-theme' });

// Or serialize static CSS blocks for SSR / build-time inlining:
const stylesheet = accentThemeToCss(brand);

// Later, clean up the injected <style data-hopeui-accent="cobalt"> node if needed:
// unregister();
```

`createAccentTheme` automatically adjusts OKLCH lightness (preserving hue and chroma) when needed to satisfy WCAG 2.1 AA in both light and dark modes. Pass `{ id: 'cobalt', strict: 'light' }` (or `strict: true`) to throw a `HopeUIError` (`HUI-TOK-ACCENT-001`) instead of auto-adjusting.

You can also experiment with all 8 built-in themes and custom hex accents interactively in the Online Contrast Workbench inside `apps/docs` (`/docs/tokens`, run locally via `pnpm --filter @hopeui/docs dev` or `pnpm docs:build`).

## Tailwind CSS v4 `@theme inline` Bridge

Import `@hopeui/tokens/tailwind.css` after `@import 'tailwindcss';` and `@import '@hopeui/tokens/tokens.css';`. Because every one of the 43 declarations maps a distinct Tailwind theme name (for example `--color-panel`, `--radius-sm`, `--shadow-modal`, `--spacing-control-md`, `--color-chart-1`, `--color-code`, `--color-reasoning`, `--color-tool`) to an underlying token variable with `inline`, switching `data-theme`, `data-accent`, or `data-density` updates the entire UI immediately without recompiling CSS.

Stacking tokens (`--token-z-*`) are referenced directly via CSS variables or Tailwind v4 arbitrary value syntax such as `z-(--token-z-modal)` and `z-(--token-z-popover)`.

## Optional Legacy Compatibility Aliases

`@hopeui/tokens/legacy-aliases.css` maps earlier custom property names (`--radius-sm/md/lg`, `--color-sidebar`, `--color-sidebar-hover`, `--color-sidebar-active`, `--color-sidebar-border`, `--color-main-bg`, `--color-main-bg-light`, and `--color-brand` / `--color-brand-50..900`) to the current generic tokens. It is never imported automatically; opt in explicitly after `tokens.css` only during incremental migrations:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/legacy-aliases.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
@import '@hopeui/shell/styles.css';
@import '@hopeui/ai/styles.css';
```

Remove `@import '@hopeui/tokens/legacy-aliases.css';` once all custom stylesheets reference the current token names directly.

## Runtime Theme Utilities

`initTheme` accepts `{ storageKey?, defaultTheme?, defaultAccent? }` and restores any stored mode, accent, density, and `followSystem` preference from `localStorage`. When `followSystem: true` is persisted (for example via `ThemeSwitcher` selecting System or `applyTheme({ theme, accent, followSystem: true })`), `applyTheme` sets `data-theme-preference="system"` and `initTheme()` re-evaluates `prefers-color-scheme` on every page load; calling `setThemeMode('dark' | 'light')` clears `followSystem`. Set or change density explicitly via `setDensity(...)` or `<HopeProvider density="...">`:

```ts
import { getThemeState, initTheme, setAccent, setDensity, setThemeMode } from '@hopeui/tokens';

const opts = { storageKey: 'my-app-theme' };

initTheme({ ...opts, defaultTheme: 'dark', defaultAccent: 'violet' });
setThemeMode('light', opts);
setAccent('green', opts);
setDensity('compact', opts);

console.log(getThemeState(opts));
// { theme: 'light', accent: 'green', density: 'compact' }
```

When using React, you can also drive density declaratively from `<HopeProvider density="compact" theme={{ storageKey: 'my-app-theme' }}>`. All storage and `matchMedia` accesses are guarded against privacy mode, quota exceptions, corrupted JSON, and non-browser SSR environments.
