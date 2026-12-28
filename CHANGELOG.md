# Changelog

All notable changes to HopeUI (`@hopeui/tokens` and `@hopeui/ui`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
