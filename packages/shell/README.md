# @hopeui/shell

Enterprise application shells, React Compiler-safe virtualized `ProTable`, optional React Hook Form + Zod v4 form system (`@hopeui/shell/form`), enterprise security interaction patterns, and deterministic SSG marketing/documentation blocks for React 19 and Tailwind CSS v4.

## Installation

```bash
npm install @hopeui/tokens@^0.3.0 @hopeui/hooks@^0.3.0 @hopeui/ui@^0.3.0 @hopeui/shell@^0.3.0
```

To use the optional `@hopeui/shell/form` subpath, also install its optional peers:

```bash
npm install react-hook-form@^7.94.0 @hookform/resolvers@^7.1.0 zod@^4.6.7
```

## CSS Setup

Import stylesheets in order:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
@import '@hopeui/shell/styles.css';
```

## Subpath Exports

- **Root (`@hopeui/shell`)**: Re-exports all 30 non-form components plus `useProTableUrlState` and `assertSameOriginActionUrl` (strictly excludes `./form` so consumers without `react-hook-form` or `zod` never load form peers).
- **Layout & Chrome (root)**: `AppShell`, `PageHeader`, `WorkspaceSwitcher`, `SplitPane`, `SettingsLayout`, `MasterDetailLayout`, `AuthShell`, `StatusPage`, `ErrorBoundary`, `NotificationBell`.
- **Enterprise Table (`@hopeui/shell/table`)**: `ProTable`, `ProTableToolbar`, `ProTableBatchBar`, `useProTableUrlState` (powered by `@tanstack/react-table` v9 + `@tanstack/virtual-core`).
- **Typed Forms (`@hopeui/shell/form`, optional peers)**: `Form`, `FormField`, `useFormField`, `FieldArray`, `FormWizard`, `FormDrawer`, `useZodForm`, `loadZodResolver`.
- **Security Suite (`@hopeui/shell/security`)**: `NameConfirmDialog`, `OneTimeSecretReveal`, `StepUpAuthDialog`, `MaskedText`, `AsyncOperationProgress`, `SecurityBanner`, `WatermarkOverlay`, `assertSameOriginActionUrl`.
- **Marketing Blocks (`@hopeui/shell/marketing`)**: `SiteHeader`, `HeroSection`, `FeatureGrid`, `PricingTable`, `FaqAccordion`, `CtaBanner`, `SiteFooter`.
- **Docs Blocks (`@hopeui/shell/docs`)**: `Prose`, `DocsLayout`, `TocNav`.

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
