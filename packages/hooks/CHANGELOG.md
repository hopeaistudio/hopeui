# @hopeui/hooks

## 0.3.0

### Minor Changes

- Release v0.3.0 introducing `@hopeui/shell` (enterprise application shells, React Compiler-safe virtualized `ProTable`, optional-peer `@hopeui/shell/form` with React Hook Form + Zod v4, 7 security interaction components, and 10 marketing/docs SSG blocks), completing `@hopeui/ai` (all 31 AG-UI events, 18 conversation/agent components, zero-raw-HTML `@hopeui/ai/mermaid`, OpenAI/Vercel/`@ag-ui/client` adapters, and MCP Apps `2026-01-26` dual-format host/widget theme sync across 27 JS subpaths), expanding `@hopeui/locales` and `HopeMessages` by 165 bilingual keys (244 total across 27 namespaces), and shipping the Fumadocs SSG interactive documentation site (with static client-side search and configurable `HOPEUI_DOCS_BASENAME`) and online 8-theme contrast workbench in `apps/docs`.

### Patch Changes

- Updated dependencies:
  - @hopeui/core@0.3.0

## 0.2.0

### Minor Changes

- Add `@hopeui/core` with coded `HopeUIError`, cross-copy `isHopeUIError`, and SSR-safe environment guards. Extend `@hopeui/tokens` with motion, stacking, density, elevation, data visualization, AI, code, and syntax tokens, 24 new Tailwind bridge variables, density state, and a WCAG 2.1 AA custom accent generator (`createAccentTheme`, `accentThemeToCss`, `registerAccent`, `validateContrast`). Introduce `@hopeui/hooks` with 30 SSR-safe React 19 hooks, including cross-tab idle logout and hotkeys.

### Patch Changes

- Updated dependencies:
  - @hopeui/core@0.2.0
