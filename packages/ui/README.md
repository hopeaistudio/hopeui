# @hopeui/ui

Accessible React 19 UI primitives and layout shells built on Base UI (`@base-ui/react`), `@tanstack/react-table` v9, Class Variance Authority (CVA), and Tailwind CSS v4.

## Installation

```bash
npm install @hopeui/tokens@^0.3.0 @hopeui/hooks@^0.3.0 @hopeui/ui@^0.3.0
```

Peer dependencies required in your application:

- `react` >= 19
- `react-dom` >= 19
- `tailwindcss` >= 4
- `@hopeui/tokens` `^0.3.0`
- `@hopeui/hooks` `^0.3.0`

## CSS Setup

Import stylesheets in the following order in your application CSS entry:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
```

`@hopeui/ui/styles.css` lives at the package root and registers `@source './dist';` (excluding `.map` and `.d.ts` files) so Tailwind CSS v4 discovers all utility classes used inside `@hopeui/ui`.

## Root Provider Stack & Localization

Mount the 4-layer root stack (`HopeProvider` + `TooltipProvider` + `ToastProvider` + `Toaster`) once at your application root to supply locale messages (such as `@hopeui/locales/zh-CN`), shared tooltip timing, bounded toast notifications, router adapters, or a custom portal container:

```tsx
import { zhCN } from '@hopeui/locales/zh-CN';
import { HopeProvider } from '@hopeui/ui/provider';
import { ToastProvider, Toaster } from '@hopeui/ui/toast';
import { TooltipProvider } from '@hopeui/ui/tooltip';

export function App({ children }: { children: React.ReactNode }) {
  return (
    <HopeProvider locale="zh-CN" messages={zhCN}>
      <TooltipProvider>
        <ToastProvider>
          {children}
          <Toaster />
        </ToastProvider>
      </TooltipProvider>
    </HopeProvider>
  );
}
```

> **Important Provider Boundaries**: `<HopeProvider>` does **not** call `initTheme()` and does **not** automatically wrap `<TooltipProvider>`, `<ToastProvider>`, or `<Toaster />`. Call `initTheme()` from `@hopeui/tokens` before rendering to restore saved theme attributes, and mount `<ToastProvider>` whenever components call `useToast()` (calling `useToast()` without `<ToastProvider>` throws `HopeUIError` with code `HUI-UI-TOAST-001`).

## Polymorphic Composition (`render` & `asChild`)

Interactive components support both Base UI's `render` prop and backward-compatible `asChild` composition through `resolveRenderProps`:

```tsx
import { Button } from '@hopeui/ui/button';

export function Links() {
  return (
    <>
      <Button render={<a href="/docs" />}>Docs (render prop)</Button>
      <Button asChild>
        <a href="/settings">Settings (asChild)</a>
      </Button>
    </>
  );
}
```

## Controlled & Uncontrolled `Switch`

`Switch` wraps Base UI Switch (`@base-ui/react/switch`) and supports both controlled and uncontrolled usage:

```tsx
import { Switch } from '@hopeui/ui/switch';

// Controlled
<Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Notifications" />

// Uncontrolled
<Switch defaultChecked aria-label="Auto-save" name="autoSave" value="yes" />
```

## Subpath Exports (57 Entry Points)

Every symbol is importable from both `@hopeui/ui` and its dedicated tree-shakeable subpath (52 component subpaths + 5 infrastructure subpaths, plus `./styles.css`):

- **5 Infrastructure Subpaths**: `./messages` (`enUS`, `mergeMessages`, `formatMessage`, `HopeMessages`), `./provider` (`HopeProvider`, `useHope`), `./render-bridge` (`resolveRenderProps`), `./table-columns` (`useTableColumns`, `useIsMobile`, `readHiddenColumns`, `defaultMobileHidden`, `COLUMNS_STORAGE_KEY`, `MOBILE_QUERY`), `./utils` (`cn`)
- **52 Component Subpaths**:
  - **Core Primitives**: `./badge`, `./button`, `./card`, `./column-chooser`, `./dialog`, `./input`, `./label`, `./switch`, `./table`
  - **Layout Shells**: `./data-table` (`@tanstack/react-table` v9), `./form-grid`, `./toolbar` (`Toolbar`, `FilterBar`, `TabBar`)
  - **Feedback & Overlays**: `./accordion`, `./alert`, `./banner`, `./collapsible`, `./command-palette`, `./confirm-dialog`, `./drawer`, `./dropdown-menu`, `./empty-state`, `./hover-card`, `./popover`, `./progress`, `./select`, `./skeleton`, `./spinner`, `./status-pill`, `./tabs`, `./toast`, `./tooltip`
  - **Form Controls**: `./checkbox`, `./combobox`, `./date-picker` (`DatePicker`, `DateRangePicker`), `./field`, `./number-input`, `./otp-input`, `./password-input`, `./radio-group`, `./segmented-control`, `./slider`
  - **Navigation, Display & Helpers**: `./avatar`, `./breadcrumb`, `./copy-button`, `./cursor-pagination`, `./locale-switcher`, `./pagination`, `./scroll-area`, `./separator`, `./skip-link`, `./theme-switcher`, `./typography`

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
