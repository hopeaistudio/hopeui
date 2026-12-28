# Components and Accessibility Guide

`@hopeui/ui` exports accessible React 19 primitives and layout shells built on Radix UI, Class Variance Authority (CVA), `@tanstack/react-table` v8, and Tailwind CSS v4.

## Tailwind CSS v4 Cross-Package Scanning

Tailwind CSS v4 ignores `node_modules` by default. Import `@hopeui/ui/styles.css` in your application stylesheet so Tailwind scans `@hopeui/ui/dist` and emits all component utility classes:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
```

## Component Inventory

- **Utilities**: `cn`
- **Core Primitives**: `Button` (`default`, `outline`, `ghost`, `link`, `destructive`, `asChild`), `Badge` (`default`, `ok`, `danger`, `warn`), `Card` family (`asChild`), `Dialog` family, `Input`, `NativeSelect` (native `<select>`), `Textarea`, `Label`, `Switch`, `Table` family, `ColumnChooser`, `useTableColumns` and helpers
- **Layout Shells**: `DataTable` (client-side sorting with `aria-sort`), `FormGrid`, `FormRowFull`, `Toolbar`, `FilterBar`, `TabBar`
- **Extended Primitives**: `Select` (Radix), `Tabs` (Radix), `Tooltip` (Radix), `Spinner`, `Drawer` family (`left` / `right`), `ConfirmDialog`, `Alert` family (`default`, `info`, `warning`, `destructive`, `success`), `Progress` (`default`, `success`, `warning`, `destructive`, plus indeterminate mode), `Skeleton`, and `ToastProvider` / `Toaster` / `useToast` / `Toast` family

## Accessibility and Keyboard Behavior

- **Dialogs, Drawers, and ConfirmDialogs**: Focus trapped while open, `Escape` dismisses, mandatory accessible title, and automatic `sr-only` description fallback when `description` is omitted.
- **Select, Tabs, and TabBar**: Full arrow-key navigation (`ArrowLeft`, `ArrowRight`, `ArrowDown`, `Home`, `End`) and managed `aria-selected` / `aria-expanded` states.
- **Alerts and Toasts**: Informational and neutral notices use `role="status"`; warnings and destructive notices use `role="alert"`. Toasts support keyboard-focusable close buttons, `Escape` dismissal, configurable duration, hover/focus timer pause, and a bounded queue (`maxToasts`, default `5`).
- **Reduced Motion**: `Spinner`, `Skeleton`, and indeterminate `Progress` stop motion under `prefers-reduced-motion: reduce`.

## Localization Overrides

All user-facing default strings are in English (`Columns`, `Visible columns`, `Reset to default`, `No data`, `Confirm`, `Cancel`, `Loading`, `Close`, `Close notification`, `Dismiss alert`) and can be overridden via props such as `labels`, `empty`, `confirmLabel`, `cancelLabel`, `closeLabel`, `dismissLabel`, and `aria-label`.
