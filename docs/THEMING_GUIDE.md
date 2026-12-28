# Theming and Design Tokens Guide

`@hopeui/tokens` provides a two-axis CSS custom property system (`data-theme` and `data-accent`) paired with a Tailwind CSS v4 `@theme inline` bridge and framework-free runtime helpers.

## Two-Axis Theme Matrix

Apply both attributes to `<html>`:

```html
<html lang="en" data-theme="dark" data-accent="crimson"></html>
```

- **Mode axis (`data-theme`)**: `dark`, `light`
- **Accent axis (`data-accent`)**: `crimson`, `violet`, `gold`, `green`

All color variables in `@hopeui/tokens/tokens.css` store space-separated RGB triplets so applications can compose alpha values directly:

```css
.custom-surface {
  background-color: rgb(var(--color-panel-bg));
  border-color: rgb(var(--color-accent) / 0.4);
}
```

## WCAG 2.1 AA Semantic Tokens

Every combination in the 2x4 matrix is verified by `pnpm test:contrast`:

- Normal text (`--color-text-primary`, `--color-text-secondary`, `--color-text-muted`, `--color-accent-text`, `--color-success-text`, `--color-danger-text`, `--color-warn-text`) achieves **>= 4.5:1** across `--color-surface`, `--color-panel-bg`, `--color-panel-bg-subtle`, `--color-input-bg`, and `--color-nav`.
- Primary button labels (`--color-on-accent`) achieve **>= 4.5:1** on both `--color-accent` and `--color-accent-hover`.
- Focus rings and primary UI indicators (`--color-accent`) achieve **>= 3.0:1** on `--color-surface`, `--color-panel-bg`, and `--color-input-bg`.

## Tailwind CSS v4 `@theme inline` Bridge

Import `@hopeui/tokens/tailwind.css` after `@import 'tailwindcss';` and `@import '@hopeui/tokens/tokens.css';`. Because every declaration maps a distinct Tailwind theme name (for example `--color-panel`, `--radius-sm`) to an underlying token variable (`--color-panel-bg`, `--token-radius-sm`) with `inline`, switching `data-theme` or `data-accent` updates the entire UI immediately without recompiling CSS.

## Optional Legacy Compatibility Aliases

`@hopeui/tokens/legacy-aliases.css` maps earlier custom property names (`--color-sidebar*`, `--color-main-bg*`, `--color-brand*`, `--radius-sm/md/lg`) to the current generic tokens. It is never imported automatically; opt in explicitly only during incremental migrations.

## Runtime Theme Utilities

```ts
import { initTheme, setThemeMode, setAccent, getThemeState } from '@hopeui/tokens';

initTheme({ storageKey: 'my-app-theme', defaultAccent: 'violet' });
setThemeMode('light', { storageKey: 'my-app-theme' });
setAccent('green', { storageKey: 'my-app-theme' });
console.log(getThemeState({ storageKey: 'my-app-theme' }));
```

All storage and `matchMedia` accesses are guarded against privacy mode, quota exceptions, corrupted JSON, and non-browser SSR environments.
