# @hopeui/locales

## 0.3.0

### Minor Changes

- Release v0.3.0 introducing `@hopeui/shell` (enterprise application shells, React Compiler-safe virtualized `ProTable`, optional-peer `@hopeui/shell/form` with React Hook Form + Zod v4, 7 security interaction components, and 10 marketing/docs SSG blocks), completing `@hopeui/ai` (all 31 AG-UI events, 18 conversation/agent components, zero-raw-HTML `@hopeui/ai/mermaid`, OpenAI/Vercel/`@ag-ui/client` adapters, and MCP Apps `2026-01-26` dual-format host/widget theme sync across 27 JS subpaths), expanding `@hopeui/locales` and `HopeMessages` by 165 bilingual keys (244 total across 27 namespaces), and shipping the Fumadocs SSG interactive documentation site (with static client-side search and configurable `HOPEUI_DOCS_BASENAME`) and online 8-theme contrast workbench in `apps/docs`.

### Patch Changes

- Updated dependencies:
  - @hopeui/ui@0.3.0

## 0.2.0

### Minor Changes

- Migrate `@hopeui/ui` headless primitives from Radix UI to `@base-ui/react@^1.10.0` (preserving `asChild` via `resolveRenderProps` alongside Base UI `render`), upgrade `DataTable` to `@tanstack/react-table@^9.3.8` with `react-hooks/incompatible-library` re-enabled as an error, add `HopeProvider`, `useHope`, `HopeMessages`, 31 new accessible UI primitives, 57 subpath exports, and publish the new `@hopeui/locales` package (`en-US` and `zh-CN`).

### Patch Changes

- Updated dependencies:
  - @hopeui/ui@0.2.0
