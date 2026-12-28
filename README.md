# HopeUI

Accessible design tokens (`@hopeui/tokens`) and React 19 UI primitives (`@hopeui/ui`) built on Radix UI, Class Variance Authority (CVA), and Tailwind CSS v4.

## Packages

| Package                               | Version | License | Description                                                                                                                                                       |
| ------------------------------------- | ------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@hopeui/tokens`](./packages/tokens) | `0.1.0` | MIT     | WCAG 2.1 AA verified 2x4 theme matrix CSS tokens, Tailwind CSS v4 `@theme inline` bridge, optional legacy aliases, and framework-free theme persistence utilities |
| [`@hopeui/ui`](./packages/ui)         | `0.1.0` | MIT     | Accessible React 19 UI primitives and shell components built on Radix UI, CVA, `@tanstack/react-table` v8, and Tailwind CSS v4                                    |

## Installation

```bash
npm install @hopeui/tokens@^0.1.0 @hopeui/ui@^0.1.0
```

Peer dependencies required in your application:

- `react` >= 19
- `react-dom` >= 19
- `tailwindcss` >= 4 (with `@tailwindcss/vite` >= 4 for Vite projects)

## CSS Setup (Tailwind CSS v4)

Import stylesheets in the exact order below in your application entry CSS:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
@source not './**/__tests__/**';
@source not './**/*.test.ts';
@source not './**/*.test.tsx';
```

`@hopeui/ui/styles.css` declares `@source './dist';` relative to the package root so Tailwind CSS v4 scans the compiled JavaScript output of `@hopeui/ui` and emits every utility class referenced by the components.

### Border Token Guidance

`--color-border` (`--color-line` in Tailwind) is intended as a decorative divider and subtle structural separator between surfaces. Interactive controls should not rely solely on `--color-border` for boundary identification; components pair distinct field surfaces, focus rings (`--color-accent`, >= 3:1 contrast), or higher-contrast states.

## Theme Initialization

Call `initTheme()` before rendering your React root so `data-theme` and `data-accent` are applied to `<html>` prior to first paint:

```ts
import { initTheme } from '@hopeui/tokens';

initTheme({
  storageKey: 'hopeui-theme',
  defaultAccent: 'crimson',
});
```

Supported theme modes: `dark`, `light`.
Supported accent presets: `crimson`, `violet`, `gold`, `green`.

## Documentation

- [Documentation Index](./docs/README.md)
- [Theming and Design Tokens Guide](./docs/THEMING_GUIDE.md)
- [Components and Accessibility Guide](./docs/COMPONENTS_GUIDE.md)
- [Changelog](./CHANGELOG.md)
- [Contributing](./CONTRIBUTING.md)
- [Security Policy](./SECURITY.md)

## Local Development

Requirements: Node.js >= 20.19 and pnpm 12.

```bash
pnpm install --frozen-lockfile
pnpm verify
```

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
