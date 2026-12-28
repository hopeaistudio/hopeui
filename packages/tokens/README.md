# @hopeui/tokens

Accessible 2x4 design token matrix (`dark` | `light` x `crimson` | `violet` | `gold` | `green`), Tailwind CSS v4 `@theme inline` bridge, optional legacy compatibility aliases, and framework-free theme persistence utilities.

## Installation

```bash
npm install @hopeui/tokens
```

## CSS Subpath Exports

- `@hopeui/tokens/tokens.css`: Core RGB triplet color tokens, typography, spacing, `--token-radius-sm/md/lg`, breakpoints, and WCAG 2.1 AA semantic text tokens (`--color-on-accent`, `--color-accent-text`, `--color-success-text`, `--color-danger-text`, `--color-warn-text`).
- `@hopeui/tokens/tailwind.css`: Tailwind CSS v4 `@theme inline` semantic bridge. Import after `@import 'tailwindcss';` and `@import '@hopeui/tokens/tokens.css';`.
- `@hopeui/tokens/legacy-aliases.css`: Optional opt-in aliases mapping older variable names to current token names for incremental migrations. Not imported by default.

### Decorative Border Note

`--color-border` (`--color-line` in Tailwind) is intended as a decorative structural separator. Interactive controls should pair distinct surfaces, focus rings (`--color-accent`, >= 3:1 contrast), or explicit active indicators rather than relying solely on `--color-border`.

## JavaScript / TypeScript API

```ts
import {
  ACCENT_PRESETS,
  DEFAULT_STORAGE_KEY,
  THEME_MODES,
  applyTheme,
  getStoredTheme,
  getThemeState,
  initTheme,
  setAccent,
  setThemeMode,
} from '@hopeui/tokens';

initTheme({ storageKey: 'my-app-theme', defaultAccent: 'violet' });
setThemeMode('light', { storageKey: 'my-app-theme' });
setAccent('green', { storageKey: 'my-app-theme' });
```

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
