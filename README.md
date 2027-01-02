# HopeUI

Accessible React 19 design system and AI-native component framework built on Base UI (`@base-ui/react`), `@tanstack/react-table` v9, Class Variance Authority (CVA), and Tailwind CSS v4.

## Packages

| Package                                 | Version | License | Description                                                                                                                                                                    |
| --------------------------------------- | ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`@hopeui/core`](./packages/core)       | `0.3.0` | MIT     | Zero-dependency coded error class (`HopeUIError`), cross-copy `isHopeUIError` guard, and SSR-safe browser environment helpers                                                  |
| [`@hopeui/tokens`](./packages/tokens)   | `0.3.0` | MIT     | WCAG 2.1 AA verified 2x4 theme matrix, density/motion/elevation/z-index/data-viz/AI/syntax tokens, Tailwind v4 `@theme inline` bridge, custom accent generator, and theme APIs |
| [`@hopeui/hooks`](./packages/hooks)     | `0.3.0` | MIT     | 30 SSR-safe React 19 hooks for state, timing, DOM, storage, hotkeys, and cross-tab idle session management                                                                     |
| [`@hopeui/locales`](./packages/locales) | `0.3.0` | MIT     | Typed localization dictionaries (`en-US`, `zh-CN`, 244 keys across 27 namespaces) for `HopeProvider`                                                                           |
| [`@hopeui/ui`](./packages/ui)           | `0.3.0` | MIT     | Accessible React 19 UI primitives and layout shells built on `@base-ui/react`, `@tanstack/react-table` v9, CVA, and Tailwind CSS v4 (52 component + 5 infrastructure subpaths) |
| [`@hopeui/shell`](./packages/shell)     | `0.3.0` | MIT     | Enterprise application shells, virtualized `ProTable`, optional React Hook Form + Zod v4 `./form`, 7 security patterns, and 10 marketing/docs SSG blocks                       |
| [`@hopeui/ai`](./packages/ai)           | `0.3.0` | MIT     | Zero-RxJS AG-UI (31/31 events)/OpenAI/Vercel streaming runtime, 18 AI components, sanitized Markdown/Mermaid, Shiki `CodeBlock`, and MCP Apps `2026-01-26` host/widget         |

## Installation

```bash
npm install @hopeui/core@^0.3.0 @hopeui/tokens@^0.3.0 @hopeui/hooks@^0.3.0 @hopeui/ui@^0.3.0

# Optional enterprise shell, localization, and AI suites:
npm install @hopeui/shell@^0.3.0 @hopeui/locales@^0.3.0 @hopeui/ai@^0.3.0 zod@^4.6.7

# Optional React Hook Form + Zod peers for @hopeui/shell/form:
npm install react-hook-form@^7.94.0 @hookform/resolvers@^7.1.0 zod@^4.6.7

# Optional peers for @hopeui/ai subpaths (math, mermaid, ag-ui-client, mcp-apps):
npm install katex@^0.16.47 rehype-katex@^7.0.1 remark-math@^6.0.0
npm install mermaid@^13.0.0
npm install @ag-ui/client@^1.0.9
npm install @modelcontextprotocol/ext-apps@^2.2.0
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
/* Include when using @hopeui/shell: */
@import '@hopeui/shell/styles.css';
/* Include when using @hopeui/ai: */
@import '@hopeui/ai/styles.css';
@source not './**/__tests__/**';
@source not './**/*.test.ts';
@source not './**/*.test.tsx';
```

`@hopeui/ui/styles.css`, `@hopeui/shell/styles.css`, and `@hopeui/ai/styles.css` declare `@source './dist';` relative to each package root so Tailwind CSS v4 scans the compiled JavaScript output and emits every utility class referenced by the components.

When using optional LaTeX math rendering with `@hopeui/ai`, import the KaTeX stylesheet once in your app entry and load math plugins through `@hopeui/ai/math`:

```ts
import 'katex/dist/katex.min.css';
import { loadMathPlugins } from '@hopeui/ai/math';
```

### Border Token Guidance

`--color-border` (`--color-line` in Tailwind) is intended as a decorative divider and subtle structural separator between surfaces. Interactive controls should not rely solely on `--color-border` for boundary identification; components pair distinct field surfaces, focus rings (`--color-accent`, >= 3:1 contrast), or higher-contrast states.

## Theme Initialization & Root Providers

Call `initTheme()` before rendering your React root so `data-theme`, `data-accent`, and any persisted `data-density` are applied to `<html>` prior to first paint. If you use a custom brand accent, call `registerAccent()` before `initTheme()`:

```ts
import { initTheme, registerAccent, setDensity } from '@hopeui/tokens';
import { createAccentTheme, validateContrast } from '@hopeui/tokens/accent';

const brand = createAccentTheme('#2563eb', { id: 'cobalt' });
const check = validateContrast(brand.light.onAccent, brand.light.accent, 'text');
if (check.pass) {
  registerAccent(brand);
}

initTheme({
  storageKey: 'hopeui-theme',
  defaultTheme: 'dark',
  defaultAccent: 'crimson',
});

// Set density explicitly (or pass density="..." to <HopeProvider>):
setDensity('default', { storageKey: 'hopeui-theme' });
```

Wrap your application root with the full 4-layer provider stack (`HopeProvider` + `TooltipProvider` + `ToastProvider` + `<Toaster />`):

```tsx
import { zhCN } from '@hopeui/locales/zh-CN';
import { HopeProvider } from '@hopeui/ui/provider';
import { Toaster, ToastProvider } from '@hopeui/ui/toast';
import { TooltipProvider } from '@hopeui/ui/tooltip';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <HopeProvider
      locale="zh-CN"
      messages={zhCN}
      density="default"
      theme={{ storageKey: 'hopeui-theme' }}
    >
      <TooltipProvider delayDuration={300}>
        <ToastProvider maxToasts={5}>
          {children}
          <Toaster />
        </ToastProvider>
      </TooltipProvider>
    </HopeProvider>
  );
}
```

> **Important Provider Boundaries**: `<HopeProvider>` intentionally does **not** call `initTheme()` and does **not** wrap `<TooltipProvider>`, `<ToastProvider>`, or `<Toaster />`. Mounting `<HopeProvider>` alone will neither initialize persisted theme attributes on `<html>` nor provide toast context; calling `useToast()` outside `<ToastProvider>` throws `HopeUIError` (`HUI-UI-TOAST-001`).

Supported theme modes: `dark`, `light`.
Supported accent presets: `crimson`, `violet`, `gold`, `green` (plus custom accents via `@hopeui/tokens/accent` + `registerAccent`).
Supported density presets: `compact`, `default`, `comfortable`.

## Interactive Documentation Site (`apps/docs`)

Live site: [https://hopeaistudio.github.io/hopeui/](https://hopeaistudio.github.io/hopeui/)

HopeUI ships a 100% English Fumadocs + React Router 8 static documentation site in `apps/docs` featuring an interactive 8-Theme & Custom Hex WCAG 2.1 AA Contrast Workbench, live `en-US` / `zh-CN` component playgrounds, and zero-backend client-side static search (generated into `/api/search.json` at build time):

```bash
# Run locally in development mode:
pnpm docs:dev

# Build static assets to apps/docs/build/client/ (6 prerendered routes + /api/search.json):
pnpm docs:build

# Optional: configure a subpath prefix (e.g. GitHub Pages) before building:
HOPEUI_DOCS_BASENAME=/hopeui/ pnpm docs:build
```

Deploy the generated `apps/docs/build/client/` directory to any static host (Cloudflare Pages, Vercel Static, GitHub Pages, or Nginx).

## Documentation

- [Documentation Index](./docs/README.md)
- [Theming and Design Tokens Guide](./docs/THEMING_GUIDE.md)
- [Components and Accessibility Guide](./docs/COMPONENTS_GUIDE.md)
- [Changelog](./CHANGELOG.md)
- [Contributing](./CONTRIBUTING.md)
- [Security Policy](./SECURITY.md)

## Local Development

Requirements: Node.js `^24.0.0 || >=26.0.0` and pnpm 12.

```bash
pnpm install --frozen-lockfile
pnpm verify
```

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
