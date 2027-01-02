# Components and Accessibility Guide

`@hopeui/ui` exports accessible React 19 primitives and layout shells built on Base UI (`@base-ui/react`), `@tanstack/react-table` v9, Class Variance Authority (CVA), and Tailwind CSS v4. `@hopeui/shell` and `@hopeui/ai` are orthogonal sibling packages built on `@hopeui/ui` (zero package-level coupling between them): `@hopeui/shell` delivers enterprise application shells, virtualized `ProTable`, optional schema-validated forms, security workflows, and marketing/docs SSG blocks, while `@hopeui/ai` delivers full 31-event AG-UI streaming transports, protocol adapters, sanitized Markdown/Mermaid/CodeBlock renderers, 18 AI conversation components, and MCP Apps hosting.

## Tailwind CSS v4 Cross-Package Scanning

Tailwind CSS v4 ignores `node_modules` by default. Import `@hopeui/ui/styles.css`, `@hopeui/shell/styles.css` (when using `@hopeui/shell`), and `@hopeui/ai/styles.css` (when using `@hopeui/ai`) in your application stylesheet so Tailwind scans each package's `dist/` output and emits all component utility classes, while excluding test files from scanning:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
@import '@hopeui/shell/styles.css';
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

`@hopeui/ui` exposes **57 JavaScript subpath exports**: **52 component module subpaths** (for example `@hopeui/ui/button`, `@hopeui/ui/dialog`, `@hopeui/ui/data-table`) plus **5 infrastructure subpaths** (`./provider`, `./messages`, `./render-bridge`, `./table-columns`, `./utils`), alongside `./styles.css` and `./package.json`. `@hopeui/hooks` exports all 30 hooks from kebab-case subpaths (for example `@hopeui/hooks/use-idle-logout`), `@hopeui/shell` exports **5 JS subpath exports** (`./table`, `./form`, `./security`, `./marketing`, `./docs`, with 30 non-form components + `useProTableUrlState` + `assertSameOriginActionUrl` aggregated in root `.`, and optional-peer `./form` strictly isolated), and `@hopeui/ai` exports **27 JS subpath exports** (core `./transport`, `./runtime`, `./markdown`, `./math`, `./mermaid`, `./code-block`, `./adapters/openai`, `./adapters/vercel`, `./ag-ui-client`, `./mcp-frame`, `./mcp-widget`, `./mcp-apps`, plus per-component kebab-case subpaths).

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

## Enterprise Shells, Virtualized Tables & Docs/Marketing Blocks (`@hopeui/shell`)

`@hopeui/shell` is an orthogonal L2 sibling package built directly on `@hopeui/ui`, `@hopeui/hooks`, and `@hopeui/core` (zero coupling to `@hopeui/ai`). Applications that need both an enterprise admin shell and an AI copilot compose `@hopeui/shell` and `@hopeui/ai` side by side at the application layer.

- **Layout & Chrome (root `@hopeui/shell`, 10)**: `AppShell`, `PageHeader`, `WorkspaceSwitcher`, `SplitPane`, `SettingsLayout`, `MasterDetailLayout`, `AuthShell`, `StatusPage`, `ErrorBoundary`, `NotificationBell`.
- **Enterprise Tables (`@hopeui/shell/table`, 3 + hook)**: `ProTable` (powered by `@tanstack/react-table` v9 and `@tanstack/virtual-core` for 10,000+ rows using React 19 `useSyncExternalStore` + `useIsomorphicLayoutEffect`), `ProTableToolbar`, `ProTableBatchBar`, and `useProTableUrlState`.
- **Security Workflows (`@hopeui/shell/security`, 7 + guard)**: `NameConfirmDialog`, `OneTimeSecretReveal` (resets revealed/copied/uncontrolled acknowledgment state whenever the `secret` prop changes and auto-resets `copiedNotice` after 2000ms), `StepUpAuthDialog` (supports optional `baseOrigin` for validating absolute `verifyUrl` values during SSR; relative `/...` paths pass `assertSameOriginActionUrl` without `baseOrigin`), `MaskedText`, `AsyncOperationProgress`, `SecurityBanner`, `WatermarkOverlay`, and `assertSameOriginActionUrl`.
- **Marketing Blocks (`@hopeui/shell/marketing`, 7)**: `SiteHeader`, `HeroSection`, `FeatureGrid`, `PricingTable`, `FaqAccordion`, `CtaBanner`, `SiteFooter`.
- **Docs Blocks (`@hopeui/shell/docs`, 3)**: `Prose`, `DocsLayout`, `TocNav`.
- **Optional Schema Forms (`@hopeui/shell/form`, 5 + helpers)**: `Form`, `FormField`, `FieldArray`, `FormWizard`, `FormDrawer`, plus `useFormField`, `useZodForm` (lazily loads `@hookform/resolvers/zod` at runtime via `loadZodResolver` with zero top-level value import, surfacing `HUI-SHELL-FORM-001` if optional peers are absent), and `loadZodResolver` -- strictly isolated on `@hopeui/shell/form` (excluded from root `.`) so apps without `react-hook-form`, `@hookform/resolvers`, or `zod` never install form peers. All form components use React Compiler compliant `useWatch`, `Controller`, and `useFieldArray` with zero `form.watch()` calls.

> **Browser Clipboard Limitation (`OneTimeSecretReveal`)**: `OneTimeSecretReveal` clears plaintext from component UI state once acknowledged or when `secret` changes, and intentionally does **not** attempt silent clipboard overwrites (browsers block clipboard writes on unfocused tabs and cannot clear OS clipboard history). Advise operators to clear their system clipboard and clipboard history manually after pasting sensitive secrets.

```tsx
import { AppShell, NotificationBell, PageHeader, SettingsLayout, SplitPane } from '@hopeui/shell';
import { Form, FormField, FormWizard, useZodForm } from '@hopeui/shell/form';
import {
  NameConfirmDialog,
  OneTimeSecretReveal,
  SecurityBanner,
  StepUpAuthDialog,
} from '@hopeui/shell/security';
import { ProTable, useProTableUrlState, type ProTableColumnDef } from '@hopeui/shell/table';
import { Input } from '@hopeui/ui/input';
import { z } from 'zod';

const projectSchema = z.object({ name: z.string().min(2), region: z.string().min(2) });
const COLUMNS: ProTableColumnDef<{ id: string; name: string }>[] = [
  { id: 'name', accessorKey: 'name', header: 'Project' },
];

export function EnterpriseConsole({ apiKey }: { apiKey: string }) {
  const form = useZodForm({
    schema: projectSchema,
    defaultValues: { name: '', region: 'us-east' },
  });
  const urlState = useProTableUrlState({ defaultPage: 1, defaultPageSize: 20 });

  return (
    <AppShell
      sidebarHeader={<PageHeader title="Workspace" />}
      navGroups={[
        {
          id: 'main',
          label: 'Workspace',
          items: [{ id: 'projects', label: 'Projects', href: '/projects' }],
        },
      ]}
      activePath="/projects"
      banner={<SecurityBanner level="info" title="Audit logging enabled" />}
      topBarActions={
        <NotificationBell
          items={[{ id: 'n1', title: 'Deployment succeeded', read: false, href: '/deploys/1' }]}
        />
      }
    >
      <ProTable
        columns={COLUMNS}
        data={[{ id: '1', name: 'hopeui' }]}
        getRowId={(r) => r.id}
        globalFilter={urlState.state.q}
        onGlobalFilterChange={urlState.setQuery}
        paginationMode="offset"
        offsetPagination={{
          page: urlState.state.page,
          pageCount: 5,
          pageSize: urlState.state.pageSize,
          onPageChange: urlState.setPage,
          onPageSizeChange: urlState.setPageSize,
        }}
      />
      <Form form={form} onValidSubmit={async () => {}}>
        <FormField name="name" label="Project Name">
          {(field) => <Input {...field} />}
        </FormField>
      </Form>
      <FormWizard
        form={form}
        steps={[
          {
            id: 'basics',
            title: 'Basics',
            fields: ['name'],
            content: (
              <FormField name="name" label="Project Name">
                {(field) => <Input {...field} />}
              </FormField>
            ),
          },
          {
            id: 'region',
            title: 'Region',
            fields: ['region'],
            content: (
              <FormField name="region" label="Region">
                {(field) => <Input {...field} />}
              </FormField>
            ),
          },
        ]}
        onValidSubmit={async () => {}}
      />
      <SplitPane
        id="workspace-split"
        persist
        panes={[
          { id: 'nav', defaultSize: '30%', children: <div>Sidebar pane</div> },
          { id: 'main', defaultSize: '70%', children: <div>Primary pane</div> },
        ]}
      />
      <SettingsLayout
        sections={[{ id: 'general', label: 'General', href: '/settings/general' }]}
        activeSection="general"
      >
        <OneTimeSecretReveal secret={apiKey} onAcknowledge={() => {}} />
      </SettingsLayout>
      <NameConfirmDialog
        open={false}
        onOpenChange={() => {}}
        expectedName="hopeui"
        title="Delete project"
        onConfirm={async () => {}}
      />
      <StepUpAuthDialog
        open={false}
        onOpenChange={() => {}}
        verifyUrl="/api/keys/rotate"
        baseOrigin="https://app.example.com"
        onVerify={async () => {}}
      />
    </AppShell>
  );
}
```

### Marketing & Documentation SSG Blocks (`@hopeui/shell/marketing` & `@hopeui/shell/docs`)

```tsx
import { DocsLayout, Prose, TocNav } from '@hopeui/shell/docs';
import {
  CtaBanner,
  FaqAccordion,
  FeatureGrid,
  HeroSection,
  PricingTable,
  SiteFooter,
  SiteHeader,
} from '@hopeui/shell/marketing';
import { Button } from '@hopeui/ui/button';

export function PublicLandingBlocks() {
  return (
    <div>
      <SiteHeader brand="HopeUI" navItems={[{ label: 'Docs', href: '/docs' }]} />
      <HeroSection
        title="Accessible React 19 UI"
        description="Modular primitives, enterprise shells, and AI streaming runtime."
        actions={<Button>Get started</Button>}
      />
      <FeatureGrid
        items={[{ id: 'a11y', title: 'WCAG 2.1 AA', description: 'Verified across 8 themes.' }]}
      />
      <PricingTable
        plans={[
          {
            id: 'oss',
            name: 'MIT Core',
            monthlyPrice: '$0',
            features: ['All 7 MIT packages'],
            action: <Button>Install</Button>,
          },
        ]}
      />
      <FaqAccordion
        items={[{ id: 'q1', question: 'License?', answer: 'MIT for all 7 packages.' }]}
      />
      <CtaBanner title="Ready to ship?" actions={<Button>Read docs</Button>} />
      <SiteFooter
        columns={[
          { id: 'resources', title: 'Resources', links: [{ label: 'Docs', href: '/docs' }] },
        ]}
      />
    </div>
  );
}

export function PublicDocsPage() {
  const toc = [{ id: 'overview', title: 'Overview', depth: 2 as const }];
  return (
    <DocsLayout
      sidebarItems={[{ id: 'intro', label: 'Introduction', href: '/docs' }]}
      activePath="/docs"
      toc={toc}
    >
      <Prose>
        <h2 id="overview">Overview</h2>
        <p>Deterministic SSG documentation blocks.</p>
      </Prose>
    </DocsLayout>
  );
}

export function StandaloneTocDemo() {
  return <TocNav items={[{ id: 'overview', title: 'Overview', depth: 2 }]} />;
}
```

## AI Conversation Runtime & Components (`@hopeui/ai`)

`@hopeui/ai` is an orthogonal L3 sibling package (zero coupling to `@hopeui/shell`) covering the full **31-event AG-UI protocol**, zero-RxJS transports (`createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport` with optional heartbeat keepalive, `withResilience` 8-state controller), protocol adapters (`@hopeui/ai/adapters/openai` `createOpenAiResponsesTransport`, `@hopeui/ai/adapters/vercel` `createVercelAiStreamTransport`, and optional `@hopeui/ai/ag-ui-client` `loadAgUiClient` / `fromAgUiAgent`), an rAF-coalesced bounded external store (`createAiThreadStore`, `useAiThread`, 2 MiB UTF-8 cap), sanitized Markdown (`StreamingMarkdown`) + optional `@hopeui/ai/math`, Shiki JS-engine `CodeBlock`, zero-raw-HTML `@hopeui/ai/mermaid` (`loadMermaidRenderer`, `parseSvgToReactElement`), **18 AI conversation components**, and MCP Apps `2026-01-26` dual-format theme synchronization (`@hopeui/ai/mcp-frame`, `@hopeui/ai/mcp-widget`, `@hopeui/ai/mcp-apps`).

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

### `StreamingMarkdown`, `@hopeui/ai/mermaid`, `CodeBlock` & MCP Apps Notes

- **Browser-Bundler Safe KaTeX Math**: Import `loadMathPlugins` from `@hopeui/ai/math` and `katex/dist/katex.min.css` in your app, then pass the resolved `MathPluginPair` via `mathPlugins` to `StreamingMarkdown`, `MessageBubble`, or `ChatThread`. `rehype-sanitize` always executes strictly before `rehype-katex` (`trust: false`, `maxSize: 10`, `maxExpand: 1000`).
- **Zero-`dangerouslySetInnerHTML` Mermaid Diagrams (`@hopeui/ai/mermaid`)**: `loadMermaidRenderer` dynamically loads the optional `mermaid` peer with `securityLevel: 'strict'` and `htmlLabels: false`, parses SVG output via browser `DOMParser`, filters against a strict 24-tag geometric/text SVG allowlist via `parseSvgToReactElement` (stripping `<script>`, `<foreignObject>`, `<iframe>`, `on*`, `javascript:`, and CSS backslash escapes, while restricting `<use>` `href`/`xlink:href` strictly to local `#fragment` IDs and rejecting violations with `HUI-AI-XSS-001`), and recursively renders pure React nodes via `React.createElement` (falling back to `<CodeBlock>` on `HUI-AI-MERMAID-001`).
- **23 Allowlisted Languages**: `CodeBlock` loads grammars on demand via Shiki's pure JavaScript RegExp engine (`ts`, `tsx`, `js`, `jsx`, `json`, `bash`, `shell`, `python`, `go`, `rust`, `java`, `sql`, `yaml`, `html`, `css`, `markdown`, `diff`, `dockerfile`, `toml`, `xml`, `c`, `cpp`, `php`) and falls back to plain `text` for unknown tags.
- **MCP Apps `2026-01-26` Dual-Layer Sandbox (`<McpAppFrame>`)**: `<McpAppFrame>` enforces strict mutual exclusion between `src` and `srcDoc` (passing both simultaneously fails closed with `HUI-AI-MCP-001` and mounts neither attribute), validates `src` against `allowedOrigins` before mounting the iframe (refusing both `src` and `srcDoc` and reporting `HUI-AI-MCP-001` on mismatch), forbids combining `allow-scripts` with `allow-same-origin`, accepts opaque `event.origin === 'null'` under the default sandbox only when `event.source === iframe.contentWindow`, `srcDoc` is omitted, and `src` passed validation, and negotiates `2026-01-26` and `2025-11-21` protocol versions. Pair `<McpAppFrame>` with a host HTTP CSP `frame-src` allowlist to prevent iframe redirects to disallowed origins.
- **SSR & Content Security Policy (CSP) `style-src` Note**: Neither `CodeBlock` nor `@hopeui/ai/mermaid` uses `dangerouslySetInnerHTML`; `CodeBlock` renders Shiki HAST nodes to React elements whose syntax token `<span>` elements use inline `style="color:var(--shiki-token-...)"` attributes. Under a strict CSP, allow inline style attributes (`style-src-attr 'unsafe-inline'` or `style-src 'self' 'unsafe-inline'`) so highlighted token colors render cleanly.

```tsx
import { createOpenAiResponsesTransport } from '@hopeui/ai/adapters/openai';
import { createVercelAiStreamTransport } from '@hopeui/ai/adapters/vercel';
import { fromAgUiAgent, loadAgUiClient } from '@hopeui/ai/ag-ui-client';
import { CopilotDrawer } from '@hopeui/ai/copilot-drawer';
import { loadMcpAppBridge } from '@hopeui/ai/mcp-apps';
import { McpAppFrame } from '@hopeui/ai/mcp-frame';
import { useMcpHostTheme } from '@hopeui/ai/mcp-widget';
import { loadMermaidRenderer } from '@hopeui/ai/mermaid';
import { useAiThread, type AiThreadStore } from '@hopeui/ai/runtime';
import { ToolCallCard } from '@hopeui/ai/tool-call-card';

const openAiTransport = createOpenAiResponsesTransport({
  url: '/api/openai/responses',
  model: 'gpt-4.1-mini',
});
const vercelTransport = createVercelAiStreamTransport({ url: '/api/chat', format: 'auto' });

async function connectOptionalPeers() {
  const { HttpAgent } = await loadAgUiClient();
  const agUiTransport = HttpAgent ? fromAgUiAgent(new HttpAgent({ url: '/api/agent' })) : null;
  const { AppBridge } = await loadMcpAppBridge();
  return { agUiTransport, AppBridge };
}

export function McpWidgetBanner() {
  const { theme, density, initialized } = useMcpHostTheme({
    hostOrigin: 'https://app.example.com',
  });
  return (
    <div data-theme={theme} data-density={density}>
      {initialized ? 'Synced' : 'Connecting'}
    </div>
  );
}

export function AiCollaborationDemo({
  store,
  onApprove,
}: {
  store: AiThreadStore;
  onApprove: (ok: boolean) => void;
}) {
  const { state } = useAiThread(store);
  void openAiTransport;
  void vercelTransport;
  void connectOptionalPeers;
  void loadMermaidRenderer;

  return (
    <div className="space-y-4">
      <p className="text-xs text-fg-muted">
        Steps: {state.steps.length} | Activities: {Object.keys(state.activities).length} |
        Subagents: {Object.keys(state.subagents).length}
      </p>
      <ToolCallCard
        toolCall={{
          id: 'tc-1',
          name: 'run_migration',
          argsText: '{"target":"staging"}',
          args: { target: 'staging' },
          status: 'pending',
        }}
        interrupt={{ id: 'int-1', reason: 'approval' }}
        onApprove={() => onApprove(true)}
        onReject={() => onApprove(false)}
      />
      <McpAppFrame
        title="Telemetry Widget"
        src="https://widgets.example.com/telemetry"
        allowedOrigins={['https://widgets.example.com']}
        className="h-72 w-full rounded-md border border-line"
      />
      <CopilotDrawer
        showDefaultTrigger
        store={store}
        prompts={[
          { id: 'p1', title: 'Summarize logs', prompt: 'Summarize latest deployment logs' },
        ]}
      />
    </div>
  );
}
```

## Next.js App Router (SSR & RSC) Consumption

Interactive component and hook entry barrels carry a leading `'use client';` directive, while pure utilities, non-React modules, and stateless RSC-safe HTML primitives (`@hopeui/core`, `@hopeui/tokens`, `@hopeui/locales`, `@hopeui/ui/utils`, `@hopeui/ui/messages`, `@hopeui/ui/render-bridge`, `@hopeui/ui/badge`, `@hopeui/ui/form-grid`, `@hopeui/ui/input`, `@hopeui/ui/skeleton`, `@hopeui/ai/transport`, `@hopeui/ai/adapters/openai`, `@hopeui/ai/adapters/vercel`, `@hopeui/ai/ag-ui-client`, `@hopeui/ai/math`, `@hopeui/ai/mermaid`, `@hopeui/ai/mcp-apps`) are universal and safe to import in Server Components or server routes.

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
- **Core Primitives & Layout Shells (`@hopeui/ui`)**: `Button`, `Badge`, `Card` family, `Dialog` family, `Input`, `NativeSelect`, `Textarea`, `Label`, `Switch`, `Table` family, `ColumnChooser`, `DataTable`, `FormGrid`, `FormRowFull`, `Toolbar`, `FilterBar`, `TabBar`
- **Overlays & Feedback (`@hopeui/ui`)**: `Select`, `Tabs`, `Tooltip`, `Spinner`, `Drawer`, `ConfirmDialog`, `Alert`, `Progress`, `Skeleton`, `ToastProvider`/`Toaster`/`useToast`/`Toast`, `DropdownMenu`, `Popover`, `HoverCard`, `CommandPalette`, `Accordion`, `Collapsible`, `Banner`, `EmptyState`, `StatusPill`
- **Form Controls (`@hopeui/ui`)**: `Checkbox`, `RadioGroup`/`RadioGroupItem`, `Combobox`, `DatePicker`, `DateRangePicker`, `NumberInput`, `OTPInput`, `PasswordInput`, `Slider`, `SegmentedControl`, `Field` family
- **Navigation, Display & Helpers (`@hopeui/ui`)**: `Breadcrumb`, `Pagination`, `CursorPagination`, `SkipLink`, `Avatar`, `ScrollArea`, `Separator`, `CopyButton`, `ThemeSwitcher`, `LocaleSwitcher`, `Heading`, `Text`, `Code`, `Kbd`
- **Enterprise & Docs/Marketing Shells (`@hopeui/shell`)**: `AppShell`, `PageHeader`, `WorkspaceSwitcher`, `SplitPane`, `SettingsLayout`, `MasterDetailLayout`, `AuthShell`, `StatusPage`, `ErrorBoundary`, `NotificationBell`, `ProTable`, `ProTableToolbar`, `ProTableBatchBar`, `useProTableUrlState`, `NameConfirmDialog`, `OneTimeSecretReveal`, `StepUpAuthDialog`, `MaskedText`, `AsyncOperationProgress`, `SecurityBanner`, `WatermarkOverlay`, `assertSameOriginActionUrl`, `SiteHeader`, `HeroSection`, `FeatureGrid`, `PricingTable`, `FaqAccordion`, `CtaBanner`, `SiteFooter`, `Prose`, `DocsLayout`, `TocNav`, plus optional `@hopeui/shell/form` (`Form`, `FormField`, `FieldArray`, `FormWizard`, `FormDrawer`, `useFormField`, `useZodForm`, `loadZodResolver`)
- **AI Conversation & Collaboration (`@hopeui/ai`)**: `ChatThread`, `MessageBubble`, `PromptComposer`, `ThoughtChain`, `StreamingMarkdown`, `CodeBlock`, `ThreadList`, `ToolCallCard`, `CitationList`, `ArtifactPane`, `CopilotDrawer`, `AgentPlanCards`, `ExecutionTimeline`, `MessageOutlineRail`, `TokenUsageMeter`, `WelcomePrompts`, `FeedbackBar`, `McpAppFrame`, `loadMathPlugins`, `loadMermaidRenderer`, `parseSvgToReactElement`, `createAiThreadStore`, `useAiThread`, `createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport`, `withResilience`, `createOpenAiResponsesTransport`, `createVercelAiStreamTransport`, `loadAgUiClient`, `fromAgUiAgent`, `useMcpHostTheme`, `loadMcpAppBridge`

## Accessibility and Keyboard Behavior

- **Dialogs, Drawers, ConfirmDialogs, and CommandPalette**: Focus managed while open, `Escape` dismisses, mandatory accessible title, and automatic `sr-only` description fallback when `description` is omitted.
- **Select, Combobox, DropdownMenu, Tabs, and TabBar**: Full arrow-key navigation (`ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp`, `Home`, `End`) and managed `aria-selected` / `aria-expanded` states.
- **Alerts, Banners, and Toasts**: Informational and neutral notices use `role="status"`; warnings and destructive notices use `role="alert"`. Toasts support keyboard-focusable close buttons, `Escape` dismissal, configurable duration, hover/focus timer pause, and a bounded queue (`maxToasts`, default `5`).
- **Splitters & Resizable Panes (`SplitPane`, `ArtifactPane`)**: Keyboard-accessible `role="separator"` with `ArrowLeft`/`ArrowRight`/`Home`/`End` resizing and WCAG AA focus ring visibility.
- **Reduced Motion & System Theme Persistence**: `Spinner`, `Skeleton`, and indeterminate `Progress` stop motion under `prefers-reduced-motion: reduce`, and `--token-duration-*` tokens collapse to `0.01ms`. `ThemeSwitcher` persists `'system'` preference via `ThemeState.followSystem` (`data-theme-preference="system"`) across reloads and tracks live `prefers-color-scheme` changes automatically.

## Migrating from `v0.2.0` to `v0.3.0`

1. **Zero Breaking Changes**: All `v0.2.0` public exports across `@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, and `@hopeui/ai` remain backward compatible. Upgrade all installed `@hopeui/*` packages together to `^0.3.0`.
2. **Adopt `@hopeui/shell` (Optional)**: Install `@hopeui/shell@^0.3.0` and import `@hopeui/shell/styles.css` after `@hopeui/ui/styles.css`. If you use `@hopeui/shell/form`, also install `react-hook-form`, `@hookform/resolvers`, and `zod`.
3. **Adopt New `@hopeui/ai` Subpaths (Optional)**: Import newly added components (`ThreadList`, `ToolCallCard`, `CitationList`, `ArtifactPane`, `CopilotDrawer`, `AgentPlanCards`, `ExecutionTimeline`, `MessageOutlineRail`, `TokenUsageMeter`, `WelcomePrompts`, `FeedbackBar`, `McpAppFrame`) and adapters (`./adapters/openai`, `./adapters/vercel`, `./ag-ui-client`). Install optional peers (`mermaid`, `@ag-ui/client`, `@modelcontextprotocol/ext-apps`) only if you use their corresponding subpath.
4. **Expanded `@hopeui/locales` Dictionaries**: `@hopeui/locales@0.3.0` expands from 79 to 244 bilingual keys across 27 namespaces. Custom partial overrides passed to `<HopeProvider messages={...}>` continue to deep-merge with `enUS` defaults without changes.

## Migrating from `v0.1.0` to `v0.2.0`

1. **Headless Primitive Migration (Radix UI -> Base UI)**: All `@hopeui/ui` primitives now build on `@base-ui/react@^1.10.0` with zero `@radix-ui/*` runtime dependencies. Existing `asChild` usages on the 13 supported polymorphic components remain backward compatible, while new code can adopt Base UI's `render` prop directly.
2. **Switch Controlled & Uncontrolled Modes**: `Switch` is now backed by Base UI `Switch.Root`, supporting both controlled (`checked` + `onCheckedChange`) and uncontrolled (`defaultChecked`) usage.
3. **TanStack Table v9**: `DataTable` upgrades to `@tanstack/react-table@^9.3.8`. Import `ColumnDef` from `@hopeui/ui/data-table` (or `@hopeui/ui`) so column definitions match the built-in `tableFeatures` configuration.
4. **Expanded Package Graph**: Install `@hopeui/hooks` (now a peer dependency of `@hopeui/ui`), and optionally adopt `@hopeui/core`, `@hopeui/locales`, and `@hopeui/ai`. Wrap your app with `HopeProvider` if you customize locale dictionaries, density, router links, or portal targets.
5. **Legacy Token Aliases**: If migrating stylesheets from earlier custom property names (`--color-sidebar*`, `--color-main-bg*`, `--color-brand*`, `--radius-sm/md/lg`), temporarily opt into `@import '@hopeui/tokens/legacy-aliases.css';` right after `@hopeui/tokens/tokens.css`.
