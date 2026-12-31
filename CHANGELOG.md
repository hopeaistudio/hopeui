# Changelog

All notable changes to HopeUI (`@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, and `@hopeui/ai`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-31

### Added

- **`@hopeui/core@0.2.0`**:
  - Zero-dependency foundation providing coded `HopeUIError`, cross-copy `isHopeUIError` type guard, and SSR-safe browser guards (`getWindow`, `getDocument`, `canUseDOM`, `getStorage`).
- **`@hopeui/tokens@0.2.0`**:
  - Extended `tokens.css` with motion (`--token-duration-fast/normal/slow`, `--token-ease-standard/enter/exit`), stacking order (`--token-z-base/raised/sticky/overlay/modal/popover/toast/tooltip/skiplink`), density presets (`compact`, `default`, `comfortable` controlling `--token-control-h-sm/md/lg`, `--token-cell-px/py`, `--token-panel-p`), elevation shadows (`--token-shadow-raised/overlay/modal/toast`), 8-series data visualization palette (`--color-dataviz-1..8`), AI conversation tones (`--color-ai-reasoning`, `--color-ai-tool`), code surface (`--color-code-bg`), and 11 Shiki syntax tokens (`--color-syntax-*`).
  - Extended `tailwind.css` `@theme inline` bridge to 43 variables (24 new utility mappings including `--color-chart-1..8`, `--shadow-*`, `--ease-*`, `--spacing-control-*`, `--color-reasoning`, `--color-tool`, and `--color-code`).
  - Added density persistence APIs (`setDensity`, `DENSITY_PRESETS`), system color-scheme preference persistence (`ThemeState.followSystem` / `data-theme-preference="system"`), runtime accent registration (`registerAccent` in `@hopeui/tokens`), and `@hopeui/tokens/accent` custom brand accent generator with WCAG 2.1 AA contrast validation (`createAccentTheme`, `accentThemeToCss`, `validateContrast`).
- **`@hopeui/hooks@0.2.0`**:
  - Added 30 SSR-safe React 19 hooks across state, timing, DOM/environment, and storage/sync groups, including `useHotkeys`, `useStorageState`, `useBroadcastChannel`, and cross-tab `useIdleLogout`, each exported from both root and dedicated kebab-case `'use client'` subpaths.
- **`@hopeui/locales@0.2.0`**:
  - Added standalone typed localization dictionaries (`en-US`, `zh-CN`) for `HopeProvider`, importable from root or per-locale subpaths (`@hopeui/locales/en-US`, `@hopeui/locales/zh-CN`).
- **`@hopeui/ui@0.2.0`**:
  - Added `HopeProvider`, `useHope`, `HopeMessages`, `enUS`, `mergeMessages`, `formatMessage`, and `resolveRenderProps` (`render` + backward-compatible `asChild` bridge across 13 polymorphic components).
  - Added 31 new accessible primitives across overlays, form controls, navigation, display, and utilities: `DropdownMenu`, `Popover`, `HoverCard`, `CommandPalette`, `Accordion`, `Collapsible`, `ThemeSwitcher`, `LocaleSwitcher`, `Checkbox`, `RadioGroup`, `Combobox`, `DatePicker`, `DateRangePicker`, `NumberInput`, `OTPInput`, `PasswordInput`, `Slider`, `SegmentedControl`, `Field`, `Breadcrumb`, `Pagination`, `CursorPagination`, `SkipLink`, `Avatar`, `ScrollArea`, `Separator`, `EmptyState`, `Banner`, `StatusPill`, `CopyButton`, and typography (`Heading`, `Text`, `Code`, `Kbd`).
  - Added 57 per-module JavaScript subpath exports (52 component module subpaths plus 5 infrastructure subpaths: `./provider`, `./messages`, `./render-bridge`, `./table-columns`, `./utils`).
- **`@hopeui/ai@0.2.0`**:
  - Added zero-RxJS streaming transports (`createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport` with optional heartbeat keepalive, `withResilience` 8-state controller) with single-flight 401 refresh, jittered exponential backoff, `Last-Event-ID` resume, and automatic snapshot polling fallback.
  - Added `createAiThreadStore` (with idempotent `dispose()` lifecycle cleanup) and `useAiThread` external store runtime with `requestAnimationFrame` delta batching, bounded memory limits, incremental JSON tool-argument parsing, immutable RFC 6902 JSON Patch updates, and AG-UI human-in-the-loop `interrupt` / `resume`.
  - Added `StreamingMarkdown` (`remark-gfm` + strict `rehype-sanitize` before optional `rehype-katex`), browser-bundler-safe `@hopeui/ai/math` (`loadMathPlugins()`), `CodeBlock` (Shiki JS RegExp engine with 23 allowlisted languages and zero `dangerouslySetInnerHTML`), `ThoughtChain`, `MessageBubble`, `PromptComposer`, and `ChatThread`.

### Changed

- Migrated all `@hopeui/ui` headless primitives from Radix UI (`@radix-ui/*`) to Base UI (`@base-ui/react@^1.10.0`), including Base UI `Switch` supporting both controlled (`checked`/`onCheckedChange`) and uncontrolled (`defaultChecked`) modes, while keeping existing `v0.1.0` public exports and `asChild` composition backward compatible.
- Upgraded `DataTable` from `@tanstack/react-table` v8 to `@tanstack/react-table@^9.3.8` and re-enabled `react-hooks/incompatible-library` as an ESLint error.
- Switched workspace builds to `tsdown` per-module ESM output with TypeScript 7 native declarations, orchestrated by Turborepo, and added `publint --strict`, `@arethetypeswrong/cli` (`attw`), subpath export verification, and SSR/RSC directive smoke checks to `pnpm verify`.

## [0.1.0] - 2026-12-28

### Added

- **`@hopeui/tokens@0.1.0`**:
  - `tokens.css`: 2x4 theme matrix (`dark` | `light` x `crimson` | `violet` | `gold` | `green`) with space-separated RGB triplet color tokens, typography, spacing, breakpoint, and `--token-radius-sm/md/lg` tokens.
  - Added WCAG 2.1 AA semantic text and foreground tokens: `--color-on-accent`, `--color-accent-text`, `--color-success-text`, `--color-danger-text`, `--color-warn-text`.
  - `tailwind.css`: 19-variable Tailwind CSS v4 `@theme inline` bridge with zero self-referencing variables.
  - `legacy-aliases.css`: Optional opt-in compatibility variable aliases for gradual migrations.
  - Framework-free theme persistence utilities (`applyTheme`, `getStoredTheme`, `getThemeState`, `setThemeMode`, `setAccent`, `initTheme`, `THEME_MODES`, `ACCENT_PRESETS`, `DEFAULT_STORAGE_KEY`).
- **`@hopeui/ui@0.1.0`**:
  - `styles.css`: Tailwind CSS v4 `@source './dist';` registration excluding `.map` and `.d.ts` files.
  - Utility `cn` and core primitives: `Button`, `Badge`, `Card` family, `Dialog` family, `Input`, `NativeSelect`, `Textarea`, `Label`, `Switch`, `Table` family, `ColumnChooser`, `useTableColumns` and helpers.
  - Layout shells: `DataTable` (`@tanstack/react-table` v8), `FormGrid`, `FormRowFull`, `Toolbar`, `FilterBar`, `TabBar`.
  - Extended accessible primitives: `Select` (Radix), `Tabs` (Radix), `Tooltip` (Radix), `Spinner`, `Drawer` family, `ConfirmDialog`, `Alert` family (5 variants), `Progress` (4 tones and indeterminate mode), `Skeleton`, and `Toast` family (Radix, with bounded queue capacity).
- **Verification suite**: ESLint, Prettier, TypeScript, Vitest + `vitest-axe`, automated 8-theme WCAG 2.1 AA contrast check, Vite 8 tarball consumer smoke test with Tailwind v4 class scanning and 8-theme Playwright `@axe-core/playwright` audit, hygiene scan, and `npm pack` audit.

### Changed

To satisfy WCAG 2.1 AA contrast thresholds (>= 4.5:1 for normal text and >= 3.0:1 for non-text UI indicators) across all 8 theme combinations while preserving each token's hue, the following base RGB token values were calibrated:

| Token                  | Combination / Background                                        | Original Value | New Value     |   Original Contrast |        New Contrast |
| ---------------------- | --------------------------------------------------------------- | -------------- | ------------- | ------------------: | ------------------: |
| `--color-text-muted`   | `dark` on `--color-input-bg` (`53 53 80`)                       | `124 120 112`  | `164 160 152` |            `2.69:1` |            `4.54:1` |
| `--color-text-muted`   | `light` on `--color-surface` (`247 248 250`)                    | `156 163 175`  | `105 112 126` |            `2.39:1` |            `4.68:1` |
| `--color-accent`       | `light` x `gold` on `--color-surface` / vs `--color-on-accent`  | `201 138 43`   | `158 104 18`  | `2.76:1` / `2.94:1` | `4.45:1` / `4.73:1` |
| `--color-accent-hover` | `light` x `gold` vs `--color-on-accent` (`255 255 255`)         | `166 110 56`   | `134 86 12`   |            `4.29:1` |            `6.27:1` |
| `--color-accent`       | `light` x `green` on `--color-surface` / vs `--color-on-accent` | `45 141 128`   | `38 128 116`  | `3.78:1` / `4.01:1` | `4.47:1` / `4.75:1` |
