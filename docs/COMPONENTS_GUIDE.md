# Components and Accessibility Guide

`@hopeui/ui` exports accessible React 19 primitives and layout shells built on Base UI (`@base-ui/react`), `@tanstack/react-table` v9, Class Variance Authority (CVA), and Tailwind CSS v4. `@hopeui/ai` builds on `@hopeui/ui` to deliver streaming AI chat primitives, transports, sanitized Markdown, and syntax-highlighted code blocks.

## Tailwind CSS v4 Cross-Package Scanning

Tailwind CSS v4 ignores `node_modules` by default. Import `@hopeui/ui/styles.css` (and `@hopeui/ai/styles.css` when using `@hopeui/ai`) in your application stylesheet so Tailwind scans each package's `dist/` output and emits all component utility classes, while excluding test files from scanning:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
@import '@hopeui/ai/styles.css';
@source not '**/__tests__/**';
@source not '**/*.test.{ts,tsx}';
```

## Root Provider Setup (4-Layer Stack)

Mount `HopeProvider`, `TooltipProvider`, `ToastProvider`, and `<Toaster />` once near your application root so localization, density synchronization, shared tooltip hover delays, and bounded toast notifications work consistently across every route:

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
      <TooltipProvider delayDuration={300} skipDelayDuration={200}>
        <ToastProvider maxToasts={5}>
          {children}
          <Toaster />
        </ToastProvider>
      </TooltipProvider>
    </HopeProvider>
  );
}
```

> **Important Provider Boundaries**: `<HopeProvider>` does **not** call `initTheme()` (call `initTheme()` explicitly before rendering) and does **not** auto-wrap `<TooltipProvider>`, `<ToastProvider>`, or `<Toaster />`. Calling `useToast()` without an ancestor `<ToastProvider>` throws `HopeUIError` (`HUI-UI-TOAST-001`).

## Subpath Imports & Composition (`render` / `asChild`)

`@hopeui/ui` exposes **57 JavaScript subpath exports**: **52 component module subpaths** (for example `@hopeui/ui/button`, `@hopeui/ui/dialog`, `@hopeui/ui/data-table`) plus **5 infrastructure subpaths** (`./provider`, `./messages`, `./render-bridge`, `./table-columns`, `./utils`), alongside `./styles.css` and `./package.json`. `@hopeui/hooks` exports all 30 hooks from kebab-case subpaths (for example `@hopeui/hooks/use-idle-logout`), and `@hopeui/ai` exports per-module subpaths (`./transport`, `./runtime`, `./markdown`, `./math`, `./code-block`, `./thought-chain`, `./message-bubble`, `./prompt-composer`, `./chat-thread`).

The following **13 polymorphic components** accept Base UI's `render` prop as well as backward-compatible `asChild` via `resolveRenderProps`:

- `Button`, `Card`
- `CollapsibleTrigger`
- `DialogTrigger`, `DialogClose`
- `DrawerTrigger`, `DrawerClose`
- `DropdownMenuTrigger`
- `HoverCardTrigger`
- `PopoverTrigger`, `PopoverClose`
- `TabsTrigger`
- `TooltipTrigger`

When using `asChild`, you must pass **exactly one valid `ReactElement`** as `children`; passing plain text, fragments, or multiple children throws a `HopeUIError` (`HUI-UI-RENDER-001`). Prefer Base UI's `render` prop for new code:

```tsx
import { Button } from '@hopeui/ui/button';

// Recommended Base UI render prop:
<Button render={<a href="/docs" />}>Read docs</Button>

// Backward-compatible asChild (requires a single ReactElement child):
<Button asChild>
  <a href="/docs">Read docs</a>
</Button>
```

## `@hopeui/core` Error Handling & SSR Guards

All runtime errors across HopeUI throw `HopeUIError` with a stable `code` field (`HUI-<SUBSYSTEM>-<MODULE>-<SEQUENCE>`). Use `isHopeUIError` instead of `instanceof` so error matching still works when bundlers duplicate package copies:

```ts
import { canUseDOM, isHopeUIError } from '@hopeui/core';
import { createAccentTheme } from '@hopeui/tokens/accent';

try {
  createAccentTheme('#facc15', { id: 'sun', strict: 'light' });
} catch (error) {
  if (isHopeUIError(error, 'HUI-TOK-ACCENT-001')) {
    console.warn('Adjusted contrast suggestion:', error.details?.suggested);
  }
}

if (canUseDOM()) {
  // Safe browser-only work
}
```

## `@hopeui/hooks` Overview & Examples

`@hopeui/hooks` exports 30 SSR-safe React 19 hooks across four groups:

- **State & Lifecycle (8)**: `useControllableState`, `useDisclosure`, `useToggle`, `usePrevious`, `useLatest`, `useEventCallback`, `useIsomorphicLayoutEffect`, `useIsClient`
- **Timing (5)**: `useDebouncedValue`, `useDebouncedCallback`, `useThrottledCallback`, `useInterval`, `useTimeout`
- **DOM, Viewport & Environment (11)**: `useMediaQuery`, `usePrefersReducedMotion`, `usePrefersColorScheme`, `useIsMobile`, `useElementSize`, `useIntersectionObserver`, `useClickOutside`, `useEventListener`, `useHotkeys`, `useDocumentVisibility`, `useNetworkStatus`
- **Storage, Cross-Tab Sync & Session (6)**: `useStorageState`, `useBroadcastChannel`, `useClipboard`, `useUnsavedChanges`, `useIdle`, `useIdleLogout`

```tsx
import { useControllableState } from '@hopeui/hooks/use-controllable-state';
import { useHotkeys } from '@hopeui/hooks/use-hotkeys';
import { useIdleLogout } from '@hopeui/hooks/use-idle-logout';
import { useStorageState } from '@hopeui/hooks/use-storage-state';

function WorkspaceControls({
  open,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
}) {
  const [drawerOpen, setDrawerOpen] = useControllableState({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });

  const [compactNav, setCompactNav] = useStorageState<boolean>('app:compact-nav', false, {
    validate: (v): v is boolean => typeof v === 'boolean',
  });

  useHotkeys('mod+b', () => setCompactNav((prev) => !prev));

  const { isWarning, reset } = useIdleLogout({
    timeoutMs: 15 * 60 * 1000,
    warningMs: 60 * 1000,
    onLogout: () => window.location.assign('/logout'),
  });

  return (
    <div>
      {isWarning ? <button onClick={reset}>Stay signed in</button> : null}
      <button onClick={() => setDrawerOpen(!drawerOpen)}>
        {compactNav ? 'Expand' : 'Collapse'}
      </button>
    </div>
  );
}
```

## Form Controls (`@hopeui/ui`)

HopeUI includes accessible form controls covering text, numeric, PIN/OTP, password, searchable select, date selection, range slider, segmented toggle, checkbox, radio group, and switch inputs:

```tsx
import * as React from 'react';
import { Combobox } from '@hopeui/ui/combobox';
import { DatePicker } from '@hopeui/ui/date-picker';
import { Field, FieldControl } from '@hopeui/ui/field';
import { Slider } from '@hopeui/ui/slider';
import { Switch } from '@hopeui/ui/switch';

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Administrator' },
  { value: 'editor', label: 'Editor' },
  { value: 'viewer', label: 'Viewer' },
];

export function SettingsForm() {
  const [role, setRole] = React.useState<string | string[] | null>('editor');
  const [launchDate, setLaunchDate] = React.useState<Date | undefined>();
  const [limit, setLimit] = React.useState<number | number[]>(50);
  const [alertsEnabled, setAlertsEnabled] = React.useState(true);

  return (
    <form className="space-y-4">
      <Field name="workspace" label="Workspace name" description="Visible to team members.">
        <FieldControl placeholder="Acme Engineering" required />
      </Field>

      <Field label="Role">
        <Combobox items={ROLE_OPTIONS} value={role} onValueChange={setRole} clearable />
      </Field>

      <Field label="Target release date">
        <DatePicker value={launchDate} onValueChange={setLaunchDate} />
      </Field>

      <Field label="Rate limit">
        <Slider
          value={limit}
          onValueChange={setLimit}
          min={10}
          max={200}
          step={10}
          aria-label="Rate limit"
        />
      </Field>

      <div className="flex items-center gap-3">
        <Switch
          checked={alertsEnabled}
          onCheckedChange={setAlertsEnabled}
          aria-label="Enable alerts"
        />
        <Switch defaultChecked aria-label="Uncontrolled digest toggle" />
      </div>
    </form>
  );
}
```

## Overlays, Notifications & Theme Controls (`@hopeui/ui`)

Dialogs, drawers, confirmation modals, command palettes, dropdown menus, popovers, hover cards, toasts, and theme/locale switchers share `HopeProvider`'s portal container and localization dictionary:

```tsx
import * as React from 'react';
import { Button } from '@hopeui/ui/button';
import { CommandPalette } from '@hopeui/ui/command-palette';
import { ConfirmDialog } from '@hopeui/ui/confirm-dialog';
import { Dialog, DialogContent, DialogTrigger } from '@hopeui/ui/dialog';
import { ThemeSwitcher } from '@hopeui/ui/theme-switcher';
import { useToast } from '@hopeui/ui/toast';

export function WorkspaceHeader() {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const { toast } = useToast();

  return (
    <div className="flex items-center gap-2">
      <ThemeSwitcher />

      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>Open info</DialogTrigger>
        <DialogContent title="Workspace details" description="Review plan limits and owners.">
          <p className="text-sm text-fg-muted">All regions operational.</p>
        </DialogContent>
      </Dialog>

      <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
        Archive project
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Archive project?"
        description="Archived projects become read-only."
        destructive
        onConfirm={async () => {
          toast({ title: 'Project archived', description: 'You can restore it within 30 days.' });
        }}
      />

      <CommandPalette
        hotkey="mod+k"
        groups={[
          {
            heading: 'Actions',
            items: [
              {
                id: 'notify',
                label: 'Send test toast',
                keywords: ['alert', 'notification'],
                onSelect: () => toast({ title: 'Command executed' }),
              },
            ],
          },
        ]}
      />
    </div>
  );
}
```

## DataTable (`@tanstack/react-table` v9) & ColumnChooser

`DataTable` pairs `@tanstack/react-table` v9 client-side sorting (`aria-sort`) with persistent responsive column visibility via `useTableColumns` and `ColumnChooser`:

```tsx
import { ColumnChooser } from '@hopeui/ui/column-chooser';
import { DataTable, type ColumnDef } from '@hopeui/ui/data-table';
import { useTableColumns, type ColumnSpec } from '@hopeui/ui/table-columns';

interface ServiceRow {
  id: string;
  name: string;
  region: string;
  latencyMs: number;
}

const COLUMN_SPECS: readonly ColumnSpec[] = [
  { key: 'name', label: 'Service', locked: true },
  { key: 'region', label: 'Region', phone: true },
  { key: 'latencyMs', label: 'Latency (ms)' },
];

const COLUMNS: ColumnDef<ServiceRow>[] = [
  { id: 'name', accessorKey: 'name', header: 'Service' },
  { id: 'region', accessorKey: 'region', header: 'Region' },
  { id: 'latencyMs', accessorKey: 'latencyMs', header: 'Latency (ms)' },
];

export function ServiceTable({ rows }: { rows: ServiceRow[] }) {
  const columnState = useTableColumns('services-table', COLUMN_SPECS);

  return (
    <DataTable
      columns={COLUMNS}
      data={rows}
      columnState={columnState}
      toolbar={<ColumnChooser state={columnState} />}
    />
  );
}
```

## AI Conversation Runtime & Components (`@hopeui/ai`)

`@hopeui/ai` provides zero-RxJS transports (`createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport` with optional `heartbeatIntervalMs`/`heartbeatTimeoutMs`/`heartbeatPayload` keepalive, `withResilience` 8-state controller), an rAF-coalesced bounded external store (`createAiThreadStore`, `useAiThread`, enforcing the 2 MiB UTF-8 cap across messages, reasoning, tool arguments, and `TOOL_CALL_RESULT` payloads), sanitized Markdown (`StreamingMarkdown`), Shiki JS-engine `CodeBlock`, and composite conversation UI (`ThoughtChain`, `MessageBubble`, `PromptComposer`, `ChatThread`).

### Resilient Transport, Store Disposal & HITL Interrupts

Always call `store.dispose()` when unmounting a component-scoped `AiThreadStore` so active streams, snapshot reconciliation requests, rAF flushes, and transport status subscriptions are cleanly released:

```tsx
import * as React from 'react';
import 'katex/dist/katex.min.css';
import { ChatThread } from '@hopeui/ai/chat-thread';
import { loadMathPlugins } from '@hopeui/ai/math';
import type { MathPluginPair } from '@hopeui/ai/markdown';
import { createAiThreadStore, useAiThread } from '@hopeui/ai/runtime';
import { createAgUiHttpTransport, withResilience } from '@hopeui/ai/transport';

export function AgentChat() {
  const [mathPlugins, setMathPlugins] = React.useState<MathPluginPair | null>(null);

  const store = React.useMemo(() => {
    const baseTransport = createAgUiHttpTransport({
      url: '/api/agent/run',
      reconnectUrl: ({ runId }) => `/api/agent/runs/${runId}/events`,
      snapshotUrl: (threadId) => `/api/agent/threads/${threadId}/snapshot`,
    });
    const transport = withResilience(baseTransport, {
      maxAttempts: 4,
      onUnauthorized: async () => {
        const res = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'same-origin',
        });
        return res.ok;
      },
    });
    return createAiThreadStore({ transport });
  }, []);

  React.useEffect(() => {
    void loadMathPlugins()
      .then(setMathPlugins)
      .catch(() => setMathPlugins(null));
    return () => {
      store.dispose();
    };
  }, [store]);

  const { state, resolveInterrupt } = useAiThread(store);

  return (
    <ChatThread
      store={store}
      mathPlugins={mathPlugins}
      onResolveInterrupt={(interruptId, decision) => resolveInterrupt(interruptId, decision)}
      aria-label={`AI conversation (${state.status})`}
    />
  );
}
```

### `StreamingMarkdown` & `CodeBlock` Notes

- **Browser-Bundler Safe KaTeX Math**: Import `loadMathPlugins` from `@hopeui/ai/math` and `katex/dist/katex.min.css` in your app, then pass the resolved `MathPluginPair` via `mathPlugins` to `StreamingMarkdown`, `MessageBubble`, or `ChatThread`. `rehype-sanitize` always executes strictly before `rehype-katex` (`trust: false`, `maxSize: 10`, `maxExpand: 1000`).
- **23 Allowlisted Languages**: `CodeBlock` loads grammars on demand via Shiki's pure JavaScript RegExp engine (`ts`, `tsx`, `js`, `jsx`, `json`, `bash`, `shell`, `python`, `go`, `rust`, `java`, `sql`, `yaml`, `html`, `css`, `markdown`, `diff`, `dockerfile`, `toml`, `xml`, `c`, `cpp`, `php`) and falls back to plain `text` for unknown tags.
- **SSR & Content Security Policy (CSP) `style-src` Note**: `CodeBlock` never uses `dangerouslySetInnerHTML`; it renders Shiki HAST nodes to React elements whose syntax token `<span>` elements use inline `style="color:var(--shiki-token-...)"` attributes. Under a strict CSP, allow inline style attributes (`style-src-attr 'unsafe-inline'` or `style-src 'self' 'unsafe-inline'`) so highlighted token colors render cleanly.

## Next.js App Router (SSR & RSC) Consumption

Interactive component and hook entry barrels carry a leading `'use client';` directive, while pure utilities and non-React modules (`@hopeui/core`, `@hopeui/tokens`, `@hopeui/locales`, `@hopeui/ui/utils`, `@hopeui/ui/messages`, `@hopeui/ui/render-bridge`, `@hopeui/ai/transport`, `@hopeui/ai/math`) are universal and safe to import in Server Components or server routes.

Keep your App Router `app/layout.tsx` as a Server Component setting initial `data-theme`, `data-accent`, and `data-density` attributes on `<html>`, and isolate the 4-layer provider stack inside a `'use client'` `app/providers.tsx` boundary:

```tsx
// app/layout.tsx (Server Component)
import './globals.css';
import { AppProviders } from './providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-accent="crimson" data-density="default">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
```

## Component Inventory Summary

- **Provider & Infrastructure (`@hopeui/ui`)**: `HopeProvider`, `useHope`, `cn`, `resolveRenderProps`, `enUS`, `mergeMessages`, `formatMessage`, `useTableColumns`
- **Core Primitives & Layout Shells**: `Button`, `Badge`, `Card` family, `Dialog` family, `Input`, `NativeSelect`, `Textarea`, `Label`, `Switch`, `Table` family, `ColumnChooser`, `DataTable`, `FormGrid`, `FormRowFull`, `Toolbar`, `FilterBar`, `TabBar`
- **Overlays & Feedback**: `Select`, `Tabs`, `Tooltip`, `Spinner`, `Drawer`, `ConfirmDialog`, `Alert`, `Progress`, `Skeleton`, `ToastProvider`/`Toaster`/`useToast`/`Toast`, `DropdownMenu`, `Popover`, `HoverCard`, `CommandPalette`, `Accordion`, `Collapsible`, `Banner`, `EmptyState`, `StatusPill`
- **Form Controls**: `Checkbox`, `RadioGroup`/`RadioGroupItem`, `Combobox`, `DatePicker`, `DateRangePicker`, `NumberInput`, `OTPInput`, `PasswordInput`, `Slider`, `SegmentedControl`, `Field` family
- **Navigation, Display & Helpers**: `Breadcrumb`, `Pagination`, `CursorPagination`, `SkipLink`, `Avatar`, `ScrollArea`, `Separator`, `CopyButton`, `ThemeSwitcher`, `LocaleSwitcher`, `Heading`, `Text`, `Code`, `Kbd`
- **AI Conversation (`@hopeui/ai`)**: `ChatThread`, `MessageBubble`, `PromptComposer`, `ThoughtChain`, `StreamingMarkdown`, `CodeBlock`, `loadMathPlugins`, `createAiThreadStore`, `useAiThread`, `createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport`, `withResilience`

## Accessibility and Keyboard Behavior

- **Dialogs, Drawers, ConfirmDialogs, and CommandPalette**: Focus managed while open, `Escape` dismisses, mandatory accessible title, and automatic `sr-only` description fallback when `description` is omitted.
- **Select, Combobox, DropdownMenu, Tabs, and TabBar**: Full arrow-key navigation (`ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp`, `Home`, `End`) and managed `aria-selected` / `aria-expanded` states.
- **Alerts, Banners, and Toasts**: Informational and neutral notices use `role="status"`; warnings and destructive notices use `role="alert"`. Toasts support keyboard-focusable close buttons, `Escape` dismissal, configurable duration, hover/focus timer pause, and a bounded queue (`maxToasts`, default `5`).
- **Reduced Motion & System Theme Persistence**: `Spinner`, `Skeleton`, and indeterminate `Progress` stop motion under `prefers-reduced-motion: reduce`, and `--token-duration-*` tokens collapse to `0.01ms`. `ThemeSwitcher` persists `'system'` preference via `ThemeState.followSystem` (`data-theme-preference="system"`) across reloads and tracks live `prefers-color-scheme` changes automatically.

## Migrating from `v0.1.0` to `v0.2.0`

1. **Headless Primitive Migration (Radix UI -> Base UI)**: All `@hopeui/ui` primitives now build on `@base-ui/react@^1.10.0` with zero `@radix-ui/*` runtime dependencies. Existing `asChild` usages on the 13 supported polymorphic components remain backward compatible, while new code can adopt Base UI's `render` prop directly.
2. **Switch Controlled & Uncontrolled Modes**: `Switch` is now backed by Base UI `Switch.Root`, supporting both controlled (`checked` + `onCheckedChange`) and uncontrolled (`defaultChecked`) usage.
3. **TanStack Table v9**: `DataTable` upgrades to `@tanstack/react-table@^9.3.8`. Import `ColumnDef` from `@hopeui/ui/data-table` (or `@hopeui/ui`) so column definitions match the built-in `tableFeatures` configuration.
4. **Expanded Package Graph**: Install `@hopeui/hooks@^0.2.0` (now a peer dependency of `@hopeui/ui`), and optionally adopt `@hopeui/core`, `@hopeui/locales`, and `@hopeui/ai`. Wrap your app with `HopeProvider` if you customize locale dictionaries, density, router links, or portal targets.
5. **Legacy Token Aliases**: If migrating stylesheets from earlier custom property names (`--color-sidebar*`, `--color-main-bg*`, `--color-brand*`, `--radius-sm/md/lg`), temporarily opt into `@import '@hopeui/tokens/legacy-aliases.css';` right after `@hopeui/tokens/tokens.css`.
