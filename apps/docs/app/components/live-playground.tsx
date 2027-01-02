// SPDX-License-Identifier: MIT
import {
  AgentPlanCards,
  ChatThread,
  CitationList,
  CodeBlock,
  FeedbackBar,
  McpAppFrame,
  StreamingMarkdown,
  TokenUsageMeter,
  ToolCallCard,
  WelcomePrompts,
  type AgentPlanStep,
  type AiMessage,
  type AiToolCallState,
  type CitationItem,
  type WelcomePromptItem,
} from '@hopeui/ai';
import { enUS, zhCN } from '@hopeui/locales';
import {
  CtaBanner,
  FeatureGrid,
  MaskedText,
  NameConfirmDialog,
  PageHeader,
  ProTable,
  Prose,
  SecurityBanner,
  WatermarkOverlay,
  type ProTableColumnDef,
} from '@hopeui/shell';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  HopeProvider,
  LocaleSwitcher,
  Pagination,
  Progress,
  SegmentedControl,
  StatusPill,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useToast,
  type LocaleOption,
} from '@hopeui/ui';
import { Layers, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import * as React from 'react';
import { reactRouterAdapter } from '../lib/router-adapter';

type DemoLocale = 'en-US' | 'zh-CN';

const DEMO_LOCALE_OPTIONS: readonly LocaleOption[] = [
  { code: 'en-US', label: 'English (en-US)' },
  { code: 'zh-CN', label: 'Chinese Simplified (zh-CN)' },
];

function LocaleDemoBar({
  locale,
  onChange,
  title,
}: {
  locale: DemoLocale;
  onChange: (next: DemoLocale) => void;
  title: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold text-fg">{title}</span>
        <span className="text-xs text-fg-muted">
          Runtime dictionary imported from <code>@hopeui/locales</code> (<code>enUS</code> /{' '}
          <code>zhCN</code>) via scoped <code>&lt;HopeProvider&gt;</code>.
        </span>
      </div>
      <LocaleSwitcher
        locales={DEMO_LOCALE_OPTIONS}
        value={locale}
        onValueChange={(next) => {
          if (next === 'en-US' || next === 'zh-CN') {
            onChange(next);
          }
        }}
      />
    </div>
  );
}

function UiPlaygroundInner() {
  const { toast } = useToast();
  const [page, setPage] = React.useState(2);
  const [viewMode, setViewMode] = React.useState('overview');
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [lastAction, setLastAction] = React.useState('Ready for interaction');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="default"
          onClick={() => {
            setLastAction('Triggered toast notification');
            toast({
              title: 'HopeUI Toast',
              description: 'Accessible live notification rendered through ToastProvider.',
              variant: 'default',
            });
          }}
        >
          Show Toast
        </Button>
        <Button type="button" variant="outline" onClick={() => setConfirmOpen(true)}>
          Open Confirm Dialog
        </Button>
        <CopyButton value="pnpm add @hopeui/ui @hopeui/tokens @hopeui/locales" />
        <Badge variant="default">React 19</Badge>
        <StatusPill tone="success">WCAG 2.1 AA</StatusPill>
      </div>

      <Alert variant="info">
        <AlertTitle>Scoped Bilingual Context</AlertTitle>
        <AlertDescription>
          Switch the locale dropdown above to see built-in labels on CopyButton, Pagination, and
          ConfirmDialog update live without reloading the page. Last event: {lastAction}.
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-3.5">
          <span className="text-xs font-semibold text-fg">Segmented Control &amp; Progress</span>
          <SegmentedControl
            aria-label="Preview view mode"
            value={viewMode}
            onValueChange={setViewMode}
            items={[
              { value: 'overview', label: 'Overview' },
              { value: 'tokens', label: 'Tokens' },
              { value: 'a11y', label: 'A11y' },
            ]}
          />
          <Progress
            value={viewMode === 'overview' ? 72 : viewMode === 'tokens' ? 88 : 100}
            aria-label="Verification completeness"
          />
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-3.5">
          <span className="text-xs font-semibold text-fg">Tabs &amp; Empty State</span>
          <Tabs defaultValue="summary">
            <TabsList>
              <TabsTrigger value="summary">Summary</TabsTrigger>
              <TabsTrigger value="empty">Empty State</TabsTrigger>
            </TabsList>
            <TabsContent value="summary" className="pt-2 text-xs text-fg-muted">
              52 component subpaths built on Base UI with Tailwind v4 semantic utilities.
            </TabsContent>
            <TabsContent value="empty" className="pt-2">
              <EmptyState
                title="No pending alerts"
                description="All accessibility and contrast checks are green."
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-3.5">
        <span className="text-xs font-semibold text-fg">Localized Pagination</span>
        <Pagination page={page} pageCount={6} onPageChange={setPage} showPageSummary />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm deployment checkpoint"
        description="Confirm and Cancel button defaults come directly from the active HopeProvider locale dictionary."
        onConfirm={() => {
          setLastAction('Confirmed checkpoint dialog');
          setConfirmOpen(false);
        }}
      />
    </div>
  );
}

export function UiBilingualPlayground() {
  const [locale, setLocale] = React.useState<DemoLocale>('en-US');
  const activeMessages = locale === 'zh-CN' ? zhCN : enUS;

  return (
    <section
      aria-label="Interactive UI and Bilingual Playground"
      className="not-prose my-6 flex flex-col gap-4 rounded-lg border border-line bg-panel p-5 text-fg shadow-raised"
      data-testid="ui-bilingual-playground"
    >
      <LocaleDemoBar
        locale={locale}
        onChange={setLocale}
        title="Live @hopeui/ui + @hopeui/locales Playground"
      />
      <HopeProvider locale={locale} messages={activeMessages} router={reactRouterAdapter}>
        <UiPlaygroundInner />
      </HopeProvider>
    </section>
  );
}

interface ServiceRow {
  id: string;
  service: string;
  region: string;
  status: 'Healthy' | 'Degraded';
  latencyMs: number;
}

const SERVICE_ROWS: readonly ServiceRow[] = [
  { id: 'svc-1', service: 'edge-gateway', region: 'us-east-1', status: 'Healthy', latencyMs: 14 },
  {
    id: 'svc-2',
    service: 'inference-router',
    region: 'eu-west-1',
    status: 'Healthy',
    latencyMs: 28,
  },
  {
    id: 'svc-3',
    service: 'audit-ingestor',
    region: 'ap-northeast-1',
    status: 'Degraded',
    latencyMs: 64,
  },
  { id: 'svc-4', service: 'token-registry', region: 'us-west-2', status: 'Healthy', latencyMs: 19 },
];

const SERVICE_COLUMNS: readonly ProTableColumnDef<ServiceRow>[] = [
  { accessorKey: 'service', header: 'Service' },
  { accessorKey: 'region', header: 'Region' },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <StatusPill tone={row.original.status === 'Healthy' ? 'success' : 'warning'}>
        {row.original.status}
      </StatusPill>
    ),
  },
  {
    accessorKey: 'latencyMs',
    header: 'P95 Latency (ms)',
  },
];

export function ShellShowcase() {
  const [locale, setLocale] = React.useState<DemoLocale>('en-US');
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [bannerVisible, setBannerVisible] = React.useState(true);
  const [statusMessage, setStatusMessage] = React.useState(
    'Select rows or open NameConfirmDialog.',
  );
  const activeMessages = locale === 'zh-CN' ? zhCN : enUS;

  return (
    <section
      aria-label="Interactive Enterprise Shell Showcase"
      className="not-prose my-6 flex flex-col gap-5 rounded-lg border border-line bg-panel p-5 text-fg shadow-raised"
      data-testid="shell-showcase"
    >
      <LocaleDemoBar
        locale={locale}
        onChange={setLocale}
        title="Live @hopeui/shell Enterprise & Marketing Blocks"
      />

      <HopeProvider locale={locale} messages={activeMessages} router={reactRouterAdapter}>
        <div className="flex flex-col gap-5">
          {bannerVisible ? (
            <SecurityBanner
              level="warning"
              title="Key rotation scheduled"
              description="Rotate staging signing credentials within 7 days. Dismissible for warning/info levels; critical banners stay pinned."
              dismissible
              onDismiss={() => setBannerVisible(false)}
            />
          ) : (
            <div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setBannerVisible(true)}
              >
                Restore SecurityBanner
              </Button>
            </div>
          )}

          <PageHeader
            title="Cluster Control Plane"
            description="Semantic enterprise page header paired with ProTable and security guards."
            breadcrumbs={[{ label: 'Workspace', href: '/docs/shell' }, { label: 'Clusters' }]}
            badge={<StatusPill tone="success">Production</StatusPill>}
            actions={
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setConfirmOpen(true)}
              >
                Delete Cluster
              </Button>
            }
          />

          <ProTable
            columns={SERVICE_COLUMNS}
            data={SERVICE_ROWS}
            getRowId={(row) => row.id}
            searchable
            showDensityControl
            enableRowSelection
            batchActions={(rows, clearSelection) => (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setStatusMessage(`Exported ${rows.length} selected service record(s).`);
                  clearSelection();
                }}
              >
                Export ({rows.length})
              </Button>
            )}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-4">
              <span className="text-xs font-semibold text-fg">
                Timed Secret Masking (<code>MaskedText</code>)
              </span>
              <MaskedText value="tok_demo_9f8e7d6c5b4a3210" revealable copyable />
              <span className="text-xs text-fg-muted">{statusMessage}</span>
            </div>

            <WatermarkOverlay text={['HOPEUI AUDIT', 'CONFIDENTIAL']} className="rounded-md">
              <div className="flex flex-col gap-1.5 rounded-md border border-line bg-panel-2 p-4">
                <span className="text-xs font-semibold text-fg">
                  CSP-Safe <code>WatermarkOverlay</code>
                </span>
                <p className="m-0 text-xs text-fg-muted">
                  Rendered with inline React JSX SVG pattern elements and zero data: URIs so strict
                  Content Security Policy headers allow it out of the box.
                </p>
              </div>
            </WatermarkOverlay>
          </div>

          <FeatureGrid
            variant="bordered"
            columns={3}
            heading="Scenario D Marketing & Docs Blocks"
            headingLevel={3}
            items={[
              {
                id: 'fg-1',
                icon: <Layers className="h-4 w-4" />,
                title: 'Zero-Lateral Coupling',
                description: '@hopeui/shell never depends on @hopeui/ai or @radix-ui.',
              },
              {
                id: 'fg-2',
                icon: <ShieldCheck className="h-4 w-4" />,
                title: 'Security First',
                description: 'Includes NameConfirmDialog, StepUpAuthDialog, and URL guards.',
              },
              {
                id: 'fg-3',
                icon: <Terminal className="h-4 w-4" />,
                title: 'Optional Form Stack',
                description: 'Import @hopeui/shell/form only when using React Hook Form + Zod v4.',
              },
            ]}
          />

          <CtaBanner
            variant="accent"
            headingLevel={3}
            eyebrow="Contrast Verified"
            title="Accessible accent surfaces across all 8 presets"
            description="CtaBanner binds bg-primary and text-on-primary directly to @hopeui/tokens."
            actions={
              <Button type="button" variant="outline" onClick={() => setConfirmOpen(true)}>
                Test NameConfirmDialog
              </Button>
            }
          />

          <Prose className="rounded-md border border-line bg-panel-2 p-4">
            <h3>Token-Driven Prose Container</h3>
            <p>
              Use <code>@hopeui/shell/docs</code> <code>Prose</code>, <code>DocsLayout</code>, and{' '}
              <code>TocNav</code> when embedding documentation pages directly inside a product app.
            </p>
          </Prose>

          <NameConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            expectedName="prod-cluster-01"
            title="Delete cluster prod-cluster-01"
            description="Type the exact cluster identifier below to unlock destructive confirmation."
            onConfirm={() => {
              setStatusMessage('Verified exact-name confirmation for prod-cluster-01.');
              setConfirmOpen(false);
            }}
          />
        </div>
      </HopeProvider>
    </section>
  );
}

const INITIAL_AI_MESSAGES: readonly AiMessage[] = [
  {
    id: 'msg-user-1',
    role: 'user',
    content: 'Audit our AG-UI transport setup and summarize WCAG contrast guarantees.',
  },
  {
    id: 'msg-assistant-1',
    role: 'assistant',
    content:
      'All **31 AG-UI events** flow through a zero-RxJS `AiThreadStore` with bounded retention.\n\n| Check | Threshold | Status |\n| --- | --- | --- |\n| Normal Text | >= 4.5:1 | Pass |\n| Non-Text UI | >= 3.0:1 | Pass |',
  },
];

const DEMO_PLAN_STEPS: readonly AgentPlanStep[] = [
  {
    id: 'step-1',
    title: 'Connect AG-UI SSE transport with resilience backoff',
    status: 'completed',
  },
  {
    id: 'step-2',
    title: 'Validate tool call approval gate before execution',
    status: 'in-progress',
  },
  {
    id: 'step-3',
    title: 'Synchronize MCP Apps 2026-01-26 widget theme tokens',
    status: 'pending',
  },
];

const DEMO_CITATIONS: readonly CitationItem[] = [
  {
    id: 'cit-1',
    title: 'HopeUI Design Tokens Specification',
    url: 'https://github.com/hopeaistudio/hopeui',
    source: 'HopeUI',
    snippet: '2x4 theme matrix verified to WCAG 2.1 AA across all surface pairs.',
  },
  {
    id: 'cit-2',
    title: 'AG-UI Protocol Event Reference',
    url: 'https://docs.ag-ui.com',
    source: 'AG-UI',
    snippet: 'Streaming lifecycle, tool calls, reasoning traces, and subagent runs.',
  },
];

const DEMO_PROMPTS: readonly WelcomePromptItem[] = [
  {
    id: 'prompt-1',
    title: 'Explain zero-RxJS transport',
    description: 'Inspect how withResilience wraps POST SSE streams.',
    prompt: 'How does withResilience handle stream reconnects without RxJS?',
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    id: 'prompt-2',
    title: 'Verify MCP Apps sandbox',
    description: 'Check allowedOrigins and dual-format theme notifications.',
    prompt: 'How does McpAppFrame synchronize 8-theme CSS variables safely?',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
];

const SAMPLE_ADAPTER_CODE = `import { createOpenAiResponsesTransport } from '@hopeui/ai/adapters/openai';
import { createAiThreadStore, withResilience } from '@hopeui/ai';

const transport = withResilience(
  createOpenAiResponsesTransport({ url: '/api/responses' }),
  { maxAttempts: 3, initialDelayMs: 500, maxDelayMs: 8_000 },
);

const store = createAiThreadStore({ transport });`;

const MCP_DEMO_SRCDOC = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  :root {
    --color-background-primary: rgb(42 42 62);
    --color-text-primary: rgb(232 230 227);
    --color-border-primary: rgb(42 42 69);
    --font-sans: system-ui, sans-serif;
  }
  body {
    margin: 0;
    padding: 14px;
    font-family: var(--font-sans);
    background: var(--color-background-primary);
    color: var(--color-text-primary);
    font-size: 13px;
    line-height: 1.5;
  }
  .card {
    border: 1px solid var(--color-border-primary);
    border-radius: 8px;
    padding: 12px;
  }
  .pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--color-border-primary);
    font-size: 11px;
    font-weight: 600;
  }
</style>
</head>
<body>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <strong>Sandboxed MCP Apps Widget</strong>
      <span id="status" class="pill">Initializing...</span>
    </div>
    <p id="details" style="margin:8px 0 0;opacity:0.85;">
      Waiting for ui/initialize response from host frame.
    </p>
  </div>
  <script>
    function applyVars(vars, theme, density) {
      if (vars && typeof vars === 'object') {
        Object.keys(vars).forEach(function (k) {
          document.documentElement.style.setProperty(k, String(vars[k]));
        });
      }
      var status = document.getElementById('status');
      var details = document.getElementById('details');
      if (status) status.textContent = 'MCP 2026-01-26 Ready';
      if (details) {
        details.textContent = 'Host theme: ' + (theme || 'synced') + ' | Density: ' + (density || 'default');
      }
    }
    var initialized = false;
    var initAttempts = 0;
    var initTimer = null;
    function sendInitialize() {
      if (initialized || initAttempts >= 40) {
        if (initTimer !== null) {
          clearInterval(initTimer);
          initTimer = null;
        }
        return;
      }
      initAttempts += 1;
      window.parent.postMessage({
        jsonrpc: '2.0',
        id: 1,
        method: 'ui/initialize',
        params: {
          protocolVersion: '2026-01-26',
          appInfo: { name: 'hopeui-docs-demo', version: '1.0.0' }
        }
      }, '*');
    }
    window.addEventListener('message', function (ev) {
      if (ev.source !== window.parent) return;
      var msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.result && msg.result.hostContext) {
        initialized = true;
        if (initTimer !== null) {
          clearInterval(initTimer);
          initTimer = null;
        }
        var ctx = msg.result.hostContext;
        applyVars(
          (ctx.styles && ctx.styles.variables) || ctx.variables,
          ctx.theme,
          ctx.density
        );
        window.parent.postMessage({
          jsonrpc: '2.0',
          method: 'ui/notifications/size-changed',
          params: { height: 148 }
        }, '*');
      } else if (msg.method === 'ui/notifications/host-context-changed' && msg.params) {
        var p = msg.params;
        applyVars(
          (p.styles && p.styles.variables) || p.variables,
          p.theme,
          p.density
        );
      }
    });
    sendInitialize();
    initTimer = setInterval(sendInitialize, 150);
  </script>
</body>
</html>`;

export function AiShowcase() {
  const [locale, setLocale] = React.useState<DemoLocale>('en-US');
  const [messages, setMessages] = React.useState<readonly AiMessage[]>(INITIAL_AI_MESSAGES);
  const [toolCall, setToolCall] = React.useState<AiToolCallState>({
    id: 'tc-audit-1',
    name: 'verify_contrast_matrix',
    argsText: '{"modes":["dark","light"],"accents":["crimson","violet","gold","green"]}',
    args: { modes: ['dark', 'light'], accents: ['crimson', 'violet', 'gold', 'green'] },
    status: 'awaiting-approval',
    startedAt: 1767225600000,
  });
  const [mcpReady, setMcpReady] = React.useState(false);

  const activeMessages = locale === 'zh-CN' ? zhCN : enUS;

  const handlePromptSend = (content: string) => {
    const nextIndex = messages.length + 1;
    setMessages((prev) => [
      ...prev,
      { id: `msg-user-${nextIndex}`, role: 'user', content },
      {
        id: `msg-assistant-${nextIndex}`,
        role: 'assistant',
        content: `Received prompt: \`${content}\`. This docs demo runs fully offline using deterministic static state.`,
      },
    ]);
  };

  return (
    <section
      aria-label="Interactive AI and MCP Apps Showcase"
      className="not-prose my-6 flex flex-col gap-5 rounded-lg border border-line bg-panel p-5 text-fg shadow-raised"
      data-testid="ai-showcase"
    >
      <LocaleDemoBar
        locale={locale}
        onChange={setLocale}
        title="Live @hopeui/ai Conversation, CodeBlock & MCP Apps Showcase"
      />

      <HopeProvider locale={locale} messages={activeMessages} router={reactRouterAdapter}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-panel-2 p-3">
            <span className="text-xs font-semibold text-fg">
              Context Window Meter (<code>TokenUsageMeter</code>)
            </span>
            <TokenUsageMeter
              contextLimit={128_000}
              usage={[
                {
                  inputTokens: 12_400,
                  outputTokens: 3_250,
                  reasoningTokens: 1_850,
                  cachedInputTokens: 6_400,
                  totalTokens: 17_500,
                },
              ]}
            />
          </div>

          <WelcomePrompts
            prompts={DEMO_PROMPTS}
            onSelectPrompt={(item) => handlePromptSend(item.prompt)}
          />

          <ChatThread
            messages={messages}
            status="idle"
            onSend={handlePromptSend}
            composerPlaceholder="Send a simulated message in this local docs demo..."
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ToolCallCard
              toolCall={toolCall}
              defaultOpen
              onApprove={() =>
                setToolCall((prev) => ({
                  ...prev,
                  status: 'done',
                  result: { passed: 8, failed: 0 },
                  resultText: '{"passed": 8, "failed": 0}',
                  endedAt: (prev.startedAt ?? 1767225600000) + 180,
                }))
              }
              onReject={() =>
                setToolCall((prev) => ({
                  ...prev,
                  status: 'error',
                  isError: true,
                  resultText: 'Rejected by operator.',
                  endedAt: (prev.startedAt ?? 1767225600000) + 90,
                }))
              }
            />

            <AgentPlanCards title="Agent Execution Plan" steps={DEMO_PLAN_STEPS} />
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-4">
            <span className="text-xs font-semibold text-fg">
              Sanitized GFM Preview (<code>StreamingMarkdown</code> + <code>FeedbackBar</code>)
            </span>
            <StreamingMarkdown
              content={
                'Sanitized via `rehype-sanitize` with **zero** `dangerouslySetInnerHTML`:\n\n- Supports GFM tables, task lists, and fenced code\n- Optional KaTeX math (`@hopeui/ai/math`) and SVG-whitelisted Mermaid (`@hopeui/ai/mermaid`)'
              }
            />
            <FeedbackBar
              messageId="msg-assistant-1"
              copyText="All 31 AG-UI events flow through a zero-RxJS AiThreadStore."
            />
          </div>

          <CitationList citations={DEMO_CITATIONS} />

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-fg">
              Shiki JS-Engine <code>CodeBlock</code> (wrapped in{' '}
              <code>.not-fumadocs-codeblock</code>)
            </span>
            <div className="not-fumadocs-codeblock">
              <CodeBlock
                code={SAMPLE_ADAPTER_CODE}
                language="typescript"
                filename="transport.ts"
                showCopyButton
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-fg">
                Sandboxed <code>McpAppFrame</code> (protocolVersion 2026-01-26)
              </span>
              <StatusPill tone={mcpReady ? 'success' : 'neutral'}>
                {mcpReady ? 'Handshake complete' : 'Awaiting iframe'}
              </StatusPill>
            </div>
            <McpAppFrame
              title="HopeUI MCP Apps Live Theme Bridge Demo"
              srcDoc={MCP_DEMO_SRCDOC}
              allowedOrigins={['null']}
              initialHeight={148}
              minHeight={120}
              maxHeight={320}
              handshakeTimeoutMs={15_000}
              onInitialized={() => setMcpReady(true)}
            />
          </div>
        </div>
      </HopeProvider>
    </section>
  );
}
