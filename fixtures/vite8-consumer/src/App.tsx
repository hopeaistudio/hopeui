import {
  AgentPlanCards,
  ArtifactPane,
  ChatThread,
  CitationList,
  CopilotDrawer,
  ExecutionTimeline,
  FeedbackBar,
  McpAppFrame,
  MessageOutlineRail,
  ThreadList,
  TokenUsageMeter,
  ToolCallCard,
  WelcomePrompts,
  type AgentPlanStep,
  type AiStepState,
  type AiSubagentState,
  type AiToolCallState,
  type CitationItem,
  type ThreadListItem,
  type TokenUsageMeterProps,
  type WelcomePromptItem,
} from '@hopeui/ai';
import { loadMathPlugins, type MathPluginPair } from '@hopeui/ai/math';
import {
  createAiThreadStore,
  useAiThread,
  type AiMessage,
  type AiThreadStore,
} from '@hopeui/ai/runtime';
import {
  withResilience,
  type AgUiEvent,
  type AiRunInput,
  type AiTransport,
} from '@hopeui/ai/transport';
import { HopeUIError, canUseDOM, isHopeUIError } from '@hopeui/core';
import { useControllableState } from '@hopeui/hooks/use-controllable-state';
import { useDebouncedValue } from '@hopeui/hooks/use-debounced-value';
import { useMediaQuery } from '@hopeui/hooks/use-media-query';
import { enUS, zhCN } from '@hopeui/locales';
import {
  AppShell,
  AsyncOperationProgress,
  AuthShell,
  CtaBanner,
  DocsLayout,
  ErrorBoundary,
  FaqAccordion,
  FeatureGrid,
  HeroSection,
  MaskedText,
  MasterDetailLayout,
  NameConfirmDialog,
  NotificationBell,
  OneTimeSecretReveal,
  PageHeader,
  PricingTable,
  ProTable,
  ProTableBatchBar,
  Prose,
  SecurityBanner,
  SettingsLayout,
  SiteFooter,
  SiteHeader,
  SplitPane,
  StatusPage,
  StepUpAuthDialog,
  TocNav,
  WatermarkOverlay,
  WorkspaceSwitcher,
  type AsyncOperationStep,
  type DocsSidebarItem,
  type FaqAccordionItem,
  type FeatureGridItem,
  type NotificationItem,
  type PricingPlan,
  type ProTableColumnDef,
  type SettingsSection,
  type ShellNavGroup,
  type SiteFooterColumn,
  type SiteHeaderNavItem,
  type TocNavItem,
  type WorkspaceItem,
} from '@hopeui/shell';
import {
  ACCENT_PRESETS,
  THEME_MODES,
  createAccentTheme,
  getThemeState,
  registerAccent,
  setAccent,
  setThemeMode,
  type ThemeAccent,
  type ThemeMode,
} from '@hopeui/tokens';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Avatar,
  Badge,
  Banner,
  Breadcrumb,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Code,
  ColumnChooser,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  CopyButton,
  CursorPagination,
  DataTable,
  DatePicker,
  DateRangePicker,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  FilterBar,
  FormGrid,
  FormRowFull,
  Heading,
  HopeProvider,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  Kbd,
  Label,
  LocaleSwitcher,
  NativeSelect,
  NumberInput,
  OTPInput,
  Pagination,
  PasswordInput,
  Progress,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  SegmentedControl,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  SkipLink,
  Slider,
  Spinner,
  StatusPill,
  Switch,
  TBody,
  TD,
  TH,
  THead,
  TR,
  TabBar,
  Table,
  TableScroll,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
  ThemeSwitcher,
  ToastProvider,
  Toaster,
  Toolbar,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  cn,
  useTableColumns,
  useToast,
  type ColumnDef,
  type ColumnSpec,
  type ComboboxOption,
  type CommandPaletteGroup,
  type DateRange,
  type DrawerProps,
} from '@hopeui/ui';
import { Button } from '@hopeui/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@hopeui/ui/collapsible';
import { Field, FieldControl, FieldDescription, FieldError, FieldLabel } from '@hopeui/ui/field';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@hopeui/ui/popover';
import 'katex/dist/katex.min.css';
import * as React from 'react';

interface RowItem {
  id: string;
  name: string;
  status: string;
  region: string;
}

const TABLE_SPECS: ColumnSpec[] = [
  { key: 'name', label: 'Service', locked: true, phone: true },
  { key: 'status', label: 'Status', phone: true },
  { key: 'region', label: 'Region' },
];

const TABLE_ROWS: RowItem[] = [
  { id: '1', name: 'Gateway', status: 'Healthy', region: 'us-east-1' },
  { id: '2', name: 'Indexer', status: 'Degraded', region: 'eu-west-1' },
];

const TABLE_COLUMNS: ColumnDef<RowItem>[] = [
  { id: 'name', accessorKey: 'name', header: 'Service' },
  { id: 'status', accessorKey: 'status', header: 'Status' },
  { id: 'region', accessorKey: 'region', header: 'Region' },
];

const LOCALE_OPTIONS = [
  { code: 'en-US', label: 'English (en-US)' },
  { code: 'zh-CN', label: 'Chinese (zh-CN)' },
];

const COMBOBOX_REGIONS: readonly ComboboxOption[] = [
  { value: 'us-east-1', label: 'US East (us-east-1)' },
  { value: 'eu-west-1', label: 'EU West (eu-west-1)' },
  { value: 'ap-northeast-1', label: 'AP Northeast (ap-northeast-1)' },
];

const SCROLL_LOG_ENTRIES: readonly string[] = [
  '00:01 Gateway health check passed (200 OK)',
  '00:02 Indexer queue depth stabilized at 14 items',
  '00:03 Theme contrast matrix validated for dark and light modes',
  '00:04 Tailwind CSS v4 utility scan reported 0 missing classes',
  '00:05 Optional KaTeX math plugins ready for browser rendering',
  '00:06 Canary rollout awaiting human-in-the-loop approval',
  '00:07 Portal overlays verified with keyboard Escape dismissal',
  '00:08 Audit snapshot archived cleanly',
];

const CUSTOM_BLUE_ACCENT_ID = 'custom-2563eb';
const CUSTOM_BLUE_THEME = createAccentTheme('#2563EB', { id: CUSTOM_BLUE_ACCENT_ID });

interface ClusterRow {
  id: string;
  cluster: string;
  region: string;
  status: string;
  nodes: number;
}

const PRO_TABLE_COLUMNS: readonly ProTableColumnDef<ClusterRow>[] = [
  { id: 'cluster', accessorKey: 'cluster', header: 'Cluster' },
  { id: 'region', accessorKey: 'region', header: 'Region' },
  { id: 'status', accessorKey: 'status', header: 'Status' },
  { id: 'nodes', accessorKey: 'nodes', header: 'Nodes' },
];

const PRO_TABLE_ROWS: readonly ClusterRow[] = [
  { id: 'c1', cluster: 'prod-us-east', region: 'us-east-1', status: 'Healthy', nodes: 24 },
  { id: 'c2', cluster: 'prod-eu-west', region: 'eu-west-1', status: 'Healthy', nodes: 18 },
  { id: 'c3', cluster: 'staging-ap-ne', region: 'ap-northeast-1', status: 'Syncing', nodes: 8 },
];

const SHOWCASE_WORKSPACES: readonly WorkspaceItem[] = [
  { id: 'ws-prod', name: 'HopeAI Production', slug: 'prod.hopeai', badge: <Badge>Prod</Badge> },
  {
    id: 'ws-staging',
    name: 'HopeAI Staging',
    slug: 'staging.hopeai',
    badge: <Badge variant="ok">Stage</Badge>,
  },
];

const INITIAL_NOTIFICATIONS: readonly NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Canary rollout verified',
    description: 'Gateway traffic reached 25 percent with zero elevated errors.',
    timestamp: '2027-01-01 00:00 UTC',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'Theme matrix check passed',
    description: 'All eight theme and accent combinations satisfied WCAG 2.1 AA.',
    timestamp: '2027-01-01 00:00 UTC',
    read: true,
  },
];

const ASYNC_OP_STEPS: readonly AsyncOperationStep[] = [
  { id: 's1', label: 'Validate manifests', status: 'succeeded' },
  { id: 's2', label: 'Replicate regional snapshots', status: 'running' },
  { id: 's3', label: 'Verify checksums', status: 'pending' },
];

const SAMPLE_TOOL_CALL: AiToolCallState = {
  id: 'tc-audit-1',
  name: 'inspect_cluster_health',
  argsText: '{"region":"us-east-1","includeQuotas":true}',
  args: { region: 'us-east-1', includeQuotas: true },
  result: '{"healthy":true,"latencyMs":18,"regions":2}',
  status: 'done',
  startedAt: 1000,
  endedAt: 1450,
};

const SAMPLE_PLAN_STEPS: readonly AgentPlanStep[] = [
  {
    id: 'plan-1',
    title: 'Verify semantic token contrast',
    description: 'Confirm dark and light contrast ratios across all surfaces.',
    status: 'completed',
  },
  {
    id: 'plan-2',
    title: 'Audit enterprise shell overlays',
    description: 'Inspect focus management and keyboard dismissal in modals.',
    status: 'in-progress',
  },
  {
    id: 'plan-3',
    title: 'Publish release verification bundle',
    description: 'Archive deterministic verification artifacts.',
    status: 'pending',
  },
];

const AI_TOKEN_USAGE: TokenUsageMeterProps['usage'] = [
  {
    inputTokens: 12400,
    outputTokens: 3200,
    reasoningTokens: 1100,
    cachedInputTokens: 6400,
    totalTokens: 16700,
  },
];

const SAMPLE_CITATIONS: readonly CitationItem[] = [
  {
    id: 'cit-1',
    index: 1,
    title: 'WCAG 2.1 Contrast Guidelines',
    source: 'w3.org',
    url: 'https://www.w3.org/TR/WCAG21/',
    snippet: 'Normal text requires at least a 4.5:1 contrast ratio against its background.',
  },
  {
    id: 'cit-2',
    index: 2,
    title: 'HopeUI Design Tokens Guide',
    source: 'hopeui.dev',
    url: '#tokens-overview',
    snippet: 'All semantic color tokens resolve through RGB triplets and @theme inline.',
  },
];

const WELCOME_PROMPTS: readonly WelcomePromptItem[] = [
  {
    id: 'wp-1',
    title: 'Audit release readiness',
    description: 'Summarize test coverage, bundle exports, and accessibility checks.',
    prompt: 'Audit release readiness across all workspace packages.',
  },
  {
    id: 'wp-2',
    title: 'Generate custom brand theme',
    description: 'Compute AA-compliant dark and light accent tokens for a brand color.',
    prompt: 'Generate a WCAG 2.1 AA accent palette from #2563EB.',
  },
];

const MARKETING_FEATURES: readonly FeatureGridItem[] = [
  {
    id: 'feat-tokens',
    title: 'Semantic Token Matrix',
    description: 'Dark and light modes paired with four verified accents plus OKLCH generators.',
  },
  {
    id: 'feat-shell',
    title: 'Enterprise Shell Blocks',
    description: 'Virtualized tables, step-up authentication dialogs, and security banners.',
  },
  {
    id: 'feat-ai',
    title: 'Resilient AI Workbench',
    description: 'Zero-RxJS streaming runtime, sanitized Markdown, and sandboxed MCP widgets.',
  },
];

const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: 'plan-core',
    name: 'Open Source',
    description: 'Full MIT component and token library for every team.',
    price: { monthly: '$0', annual: '$0' },
    priceSuffix: '/month',
    features: ['All 7 published MIT packages', 'WCAG 2.1 AA theme matrix', 'SSR-safe React 19'],
    action: (
      <Button type="button" variant="outline" className="w-full">
        Install Packages
      </Button>
    ),
  },
  {
    id: 'plan-enterprise',
    name: 'Enterprise Suite',
    description: 'Governed design system rollout for multi-product organizations.',
    price: { monthly: '$49', annual: '$39' },
    priceSuffix: '/seat',
    recommended: true,
    features: [
      'Custom brand accent validation',
      'Enterprise shell and security patterns',
      'Deterministic visual regression gates',
    ],
    action: (
      <Button type="button" className="w-full">
        Explore Enterprise
      </Button>
    ),
  },
];

const TOC_ITEMS: readonly TocNavItem[] = [
  { id: 'docs-overview', title: 'Token Architecture', depth: 2 },
  { id: 'docs-accessibility', title: 'Contrast Verification', depth: 2 },
];

const SHELL_NAV_GROUPS: readonly ShellNavGroup[] = [
  {
    id: 'core',
    label: 'Operations',
    items: [
      { id: 'nav-clusters', label: 'Clusters', href: '#shell-heading' },
      { id: 'nav-audit', label: 'Audit Logs', href: '#ai-heading' },
    ],
  },
];

const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: 'general', label: 'General' },
  { id: 'security', label: 'Security' },
];

const SHOWCASE_THREADS: readonly ThreadListItem[] = [
  {
    id: 'showcase-thread',
    title: 'Production Canary Audit',
    preview: 'All core services are healthy across regions.',
    updatedAt: '00:00 UTC',
    pinned: true,
  },
  {
    id: 'thread-tokens',
    title: 'WCAG Contrast Check',
    preview: 'Verified 8 preset themes and #2563EB custom accent.',
    updatedAt: '00:00 UTC',
  },
];

const TIMELINE_STEPS: readonly AiStepState[] = [
  {
    id: 'tl-step-1',
    name: 'Validate cluster probes',
    status: 'completed',
    startedAt: 1000,
    endedAt: 1320,
  },
  {
    id: 'tl-step-2',
    name: 'Verify WCAG contrast matrix',
    status: 'completed',
    startedAt: 1320,
    endedAt: 1680,
  },
];

const TIMELINE_SUBAGENTS: Readonly<Record<string, AiSubagentState>> = {
  'sub-sec': {
    id: 'sub-sec',
    name: 'Security Verifier',
    description: 'Audits sandbox and protocol allowlists.',
    status: 'completed',
    startedAt: 1100,
    endedAt: 1500,
  },
};

const SITE_HEADER_NAV: readonly SiteHeaderNavItem[] = [
  { href: '#ui-core', label: 'Primitives', current: true },
  { href: '#shell-heading', label: 'Shell' },
  { href: '#ai-heading', label: 'AI' },
];

const FAQ_ITEMS: readonly FaqAccordionItem[] = [
  {
    id: 'faq-1',
    question: 'Are @hopeui/shell and @hopeui/ai independent?',
    answer: 'Yes. Both layers depend downward on @hopeui/ui with zero cross-coupling.',
  },
  {
    id: 'faq-2',
    question: 'How is WCAG 2.1 AA contrast enforced?',
    answer:
      'Every release validates normal text >= 4.5:1 and UI controls >= 3.0:1 across 8 themes.',
  },
];

const SITE_FOOTER_COLUMNS: readonly SiteFooterColumn[] = [
  {
    id: 'packages',
    title: 'Packages',
    links: [
      { href: '#shell-heading', label: '@hopeui/shell' },
      { href: '#ai-heading', label: '@hopeui/ai' },
    ],
  },
  {
    id: 'resources',
    title: 'Resources',
    links: [
      { href: '#docs-overview', label: 'Tokens Guide' },
      { href: '#docs-accessibility', label: 'Accessibility' },
    ],
  },
];

const DOCS_SIDEBAR_ITEMS: readonly DocsSidebarItem[] = [
  {
    id: 'getting-started',
    label: 'Guides',
    items: [
      { id: 'doc-tokens', label: 'Tokens', href: '#docs-overview' },
      { id: 'doc-a11y', label: 'Accessibility', href: '#docs-accessibility' },
    ],
  },
];

const SHOWCASE_MCP_SRCDOC = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  :root {
    --color-background-primary: rgb(42 42 62);
    --color-text-primary: rgb(232 230 227);
    --color-border-primary: rgb(42 42 69);
  }
  body {
    margin: 0;
    padding: 12px;
    font-family: system-ui, sans-serif;
    background: var(--color-background-primary);
    color: var(--color-text-primary);
    font-size: 12px;
    line-height: 1.4;
  }
  .box {
    border: 1px solid var(--color-border-primary);
    border-radius: 6px;
    padding: 10px;
  }
</style>
</head>
<body>
  <div class="box">
    <strong>MCP Apps 2026-01-26 Sandbox Widget</strong>
    <div id="state">Initializing...</div>
  </div>
  <script>
    var ready = false;
    var attempts = 0;
    var timer = null;
    function sendInit() {
      if (ready || attempts >= 40) {
        if (timer) { clearInterval(timer); timer = null; }
        return;
      }
      attempts += 1;
      window.parent.postMessage({
        jsonrpc: '2.0',
        id: 'smoke-1',
        method: 'ui/initialize',
        params: { protocolVersion: '2026-01-26', appInfo: { name: 'hopeui-smoke-widget', version: '0.3.0' } }
      }, '*');
    }
    window.addEventListener('message', function (ev) {
      if (ev.source !== window.parent || !ev.data || typeof ev.data !== 'object') return;
      var ctx = (ev.data.result && ev.data.result.hostContext) || (ev.data.method === 'ui/notifications/host-context-changed' && ev.data.params);
      if (!ctx) return;
      ready = true;
      if (timer) { clearInterval(timer); timer = null; }
      var vars = (ctx.styles && ctx.styles.variables) || ctx.variables || {};
      Object.keys(vars).forEach(function (k) { document.documentElement.style.setProperty(k, String(vars[k])); });
      var el = document.getElementById('state');
      if (el) el.textContent = 'Synced theme: ' + (ctx.theme || 'dark');
    });
    sendInit();
    timer = setInterval(sendInit, 100);
  </script>
</body>
</html>`;

const INITIAL_USER_MESSAGES: readonly AiMessage[] = [
  {
    id: 'ai-u1',
    role: 'user',
    content:
      'Summarize the deployment status, verify the energy formula, and prepare a production rollout.',
  },
];

const INITIAL_ASSISTANT_MARKDOWN = [
  'All core services are **healthy** across regions. Relativistic energy equivalence is $E = mc^2$, and the closed-form series sum is:',
  '',
  '$$',
  '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}',
  '$$',
  '',
  '| Service | Region | State |',
  '| --- | --- | --- |',
  '| Gateway | us-east-1 | Ready |',
  '| Indexer | eu-west-1 | Ready |',
  '',
  '```ts',
  'export function isHealthy(code: number): boolean {',
  '  return code === 200;',
  '}',
  '```',
].join('\n');

function agEvent(payload: Record<string, unknown> & { type: string }): AgUiEvent {
  return payload as unknown as AgUiEvent;
}

function createShowcaseAiStore(): AiThreadStore {
  const baseTransport: AiTransport = {
    protocol: 'ag-ui',
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      if (signal.aborted) {
        return;
      }
      const assistantId = `ai-reply-${input.runId}`;
      const reasoningId = `reasoning-${input.runId}`;

      yield agEvent({
        type: 'RUN_STARTED',
        threadId: input.threadId,
        runId: input.runId,
      });

      if (input.resume && input.resume.length > 0) {
        const decision = input.resume[0];
        const approved = decision.status === 'resolved';
        yield agEvent({
          type: 'TOOL_CALL_RESULT',
          toolCallId: 'tc-rollout',
          content: approved
            ? '{"status":"promoted","canaryPercent":25}'
            : '{"status":"cancelled","canaryPercent":0}',
        });
        yield agEvent({ type: 'TEXT_MESSAGE_START', messageId: assistantId, role: 'assistant' });
        yield agEvent({
          type: 'TEXT_MESSAGE_CONTENT',
          messageId: assistantId,
          delta: approved
            ? 'Canary rollout approved and promoted to 25% production traffic.'
            : 'Canary rollout rejected; traffic remains on the current release.',
        });
        yield agEvent({ type: 'TEXT_MESSAGE_END', messageId: assistantId });
        yield agEvent({
          type: 'RUN_FINISHED',
          threadId: input.threadId,
          runId: input.runId,
          outcome: { type: 'success' },
        });
        return;
      }

      const lastUser = [...input.messages].reverse().find((msg) => msg.role === 'user');
      const promptText =
        typeof lastUser?.content === 'string' && lastUser.content.trim().length > 0
          ? lastUser.content.trim()
          : 'your request';

      yield agEvent({ type: 'REASONING_START', messageId: reasoningId });
      yield agEvent({
        type: 'REASONING_MESSAGE_CONTENT',
        messageId: reasoningId,
        delta: `Evaluated prompt "${promptText}" through resilient local transport.`,
      });
      yield agEvent({ type: 'REASONING_END', messageId: reasoningId });
      yield agEvent({ type: 'TEXT_MESSAGE_START', messageId: assistantId, role: 'assistant' });
      yield agEvent({
        type: 'TEXT_MESSAGE_CONTENT',
        messageId: assistantId,
        delta: `Processed: **${promptText}** ($E = mc^2$).`,
      });
      yield agEvent({ type: 'TEXT_MESSAGE_END', messageId: assistantId });
      yield agEvent({
        type: 'RUN_FINISHED',
        threadId: input.threadId,
        runId: input.runId,
        outcome: { type: 'success' },
      });
    },
  };

  let clock = 1000;
  const store = createAiThreadStore({
    transport: withResilience(baseTransport, { maxAttempts: 2 }),
    threadId: 'showcase-thread',
    initialMessages: INITIAL_USER_MESSAGES,
    now: () => {
      clock += 1000;
      return clock;
    },
  });

  store.dispatch(
    agEvent({
      type: 'RUN_STARTED',
      threadId: 'showcase-thread',
      runId: 'run-initial',
    }),
  );
  // Independent reasoning ID (not equal to assistant message ID 'ai-a1') verifies ThoughtChain fallback rendering.
  store.dispatch(agEvent({ type: 'REASONING_START', messageId: 'reasoning-step-1' }));
  store.dispatch(
    agEvent({
      type: 'REASONING_MESSAGE_CONTENT',
      messageId: 'reasoning-step-1',
      delta:
        'Checked regional telemetry, verified HTTP 200 health probes, and validated KaTeX equations.',
    }),
  );
  store.dispatch(agEvent({ type: 'REASONING_END', messageId: 'reasoning-step-1' }));

  store.dispatch(
    agEvent({
      type: 'TOOL_CALL_START',
      toolCallId: 'tc-health',
      toolCallName: 'check_health',
      parentMessageId: 'ai-a1',
    }),
  );
  store.dispatch(
    agEvent({
      type: 'TOOL_CALL_ARGS',
      toolCallId: 'tc-health',
      delta: '{"region":"all"}',
    }),
  );
  store.dispatch(agEvent({ type: 'TOOL_CALL_END', toolCallId: 'tc-health' }));
  store.dispatch(
    agEvent({
      type: 'TOOL_CALL_RESULT',
      toolCallId: 'tc-health',
      content: '{"healthy":true,"regions":["us-east-1","eu-west-1"]}',
    }),
  );

  store.dispatch(
    agEvent({
      type: 'TOOL_CALL_START',
      toolCallId: 'tc-rollout',
      toolCallName: 'promote_release',
      parentMessageId: 'ai-a1',
    }),
  );
  store.dispatch(
    agEvent({
      type: 'TOOL_CALL_ARGS',
      toolCallId: 'tc-rollout',
      delta: '{"environment":"production","canaryPercent":25}',
    }),
  );
  store.dispatch(agEvent({ type: 'TOOL_CALL_END', toolCallId: 'tc-rollout' }));

  store.dispatch(agEvent({ type: 'TEXT_MESSAGE_START', messageId: 'ai-a1', role: 'assistant' }));
  store.dispatch(
    agEvent({
      type: 'TEXT_MESSAGE_CONTENT',
      messageId: 'ai-a1',
      delta: INITIAL_ASSISTANT_MARKDOWN,
    }),
  );
  store.dispatch(agEvent({ type: 'TEXT_MESSAGE_END', messageId: 'ai-a1' }));

  store.dispatch(
    agEvent({
      type: 'RUN_FINISHED',
      threadId: 'showcase-thread',
      runId: 'run-initial',
      outcome: {
        type: 'interrupt',
        interrupts: [
          {
            id: 'intr-rollout-1',
            reason: 'tool-approval',
            message: 'Approve 25% production canary rollout for Gateway?',
            toolCallId: 'tc-rollout',
          },
        ],
      },
    }),
  );

  return store;
}

function hasCustomBlueQueryParam(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const customParam = new URLSearchParams(window.location.search).get('customAccent');
  return Boolean(customParam && customParam.replace(/^#/, '').toUpperCase() === '2563EB');
}

function ShowcaseContent({
  locale,
  onLocaleChange,
}: {
  locale: string;
  onLocaleChange: (code: string) => void;
}) {
  const initial = getThemeState();
  const [mode, setMode] = React.useState<ThemeMode>(initial.theme);
  const [accent, setAccentState] = React.useState<ThemeAccent>(() =>
    hasCustomBlueQueryParam() ? CUSTOM_BLUE_ACCENT_ID : initial.accent,
  );
  const [enabled, setEnabled] = React.useState(true);
  const [checked, setChecked] = React.useState(true);
  const [radioValue, setRadioValue] = React.useState('standard');
  const [segmentValue, setSegmentValue] = React.useState('grid');
  const [page, setPage] = React.useState(1);
  const [activeTab, setActiveTab] = React.useState('overview');
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [displayName, setDisplayName] = React.useState('HopeUI');
  const debouncedDisplayName = useDebouncedValue(displayName, 120);
  const [selectedRegion, setSelectedRegion] = React.useState<string | null>('us-east-1');
  const [releaseDate, setReleaseDate] = React.useState<Date | undefined>(undefined);
  const [maintenanceRange, setMaintenanceRange] = React.useState<DateRange | undefined>(undefined);
  const [otpCode, setOtpCode] = React.useState('2468');
  const [commandOpen, setCommandOpen] = useControllableState<boolean>({
    defaultValue: false,
  });
  const [mathPlugins, setMathPlugins] = React.useState<MathPluginPair | null>(null);
  const [aiStore] = React.useState<AiThreadStore>(() => createShowcaseAiStore());
  const [workspaceId, setWorkspaceId] = React.useState('ws-prod');
  const [notifications, setNotifications] =
    React.useState<readonly NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [proTablePage, setProTablePage] = React.useState(1);
  const [nameConfirmOpen, setNameConfirmOpen] = React.useState(false);
  const [stepUpOpen, setStepUpOpen] = React.useState(false);
  const [copilotOpen, setCopilotOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState('general');
  const [activeThreadId, setActiveThreadId] = React.useState('showcase-thread');
  const [mcpReady, setMcpReady] = React.useState(false);

  React.useEffect(() => () => aiStore.dispose(), [aiStore]);

  React.useEffect(() => {
    const unregister = registerAccent(CUSTOM_BLUE_THEME);
    if (hasCustomBlueQueryParam()) {
      setAccent(CUSTOM_BLUE_ACCENT_ID);
    }
    return unregister;
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void loadMathPlugins().then((pair) => {
      if (!cancelled) {
        setMathPlugins(pair);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const { state: aiState } = useAiThread(aiStore);
  const columnState = useTableColumns('consumer-smoke', TABLE_SPECS);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { toast } = useToast();

  const coreRuntimeReady = React.useMemo(() => {
    const sampleError = new HopeUIError('HUI-UI-SCAN-001', 'Runtime diagnostic check');
    return canUseDOM() && isHopeUIError(sampleError, 'HUI-UI-SCAN-001');
  }, []);

  const drawerRootProps: Pick<DrawerProps, 'modal'> = { modal: true };

  const handleMode = (next: ThemeMode) => {
    setThemeMode(next);
    setMode(next);
  };

  const handleAccent = (next: ThemeAccent) => {
    setAccent(next);
    setAccentState(next);
  };

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  const commandGroups = React.useMemo<readonly CommandPaletteGroup[]>(
    () => [
      {
        heading: 'Theme Controls',
        items: [
          {
            id: 'cmd-dark',
            label: 'Switch to Dark Mode',
            keywords: ['theme', 'dark'],
            shortcut: 'D',
            onSelect: () => {
              setThemeMode('dark');
              setMode('dark');
            },
          },
          {
            id: 'cmd-light',
            label: 'Switch to Light Mode',
            keywords: ['theme', 'light'],
            shortcut: 'L',
            onSelect: () => {
              setThemeMode('light');
              setMode('light');
            },
          },
        ],
      },
      {
        heading: 'Workspace Actions',
        items: [
          {
            id: 'cmd-toast',
            label: 'Show Verification Toast',
            keywords: ['notify', 'toast'],
            onSelect: () =>
              toast({
                title: 'Command executed',
                description: `Active workspace: ${debouncedDisplayName}`,
              }),
          },
        ],
      },
    ],
    [debouncedDisplayName, toast],
  );

  return (
    <TooltipProvider>
      <SkipLink targetId="main-content" />
      <main id="main-content" className={cn('mx-auto flex max-w-5xl flex-col gap-6 p-6')}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="space-y-1">
            <Breadcrumb
              items={[
                { label: 'Workspace', href: '#workspace' },
                { label: 'Showcase', current: true },
              ]}
            />
            <Heading level={1} size="2xl">
              HopeUI Consumer Showcase
            </Heading>
            <Text size="sm" tone="muted">
              Active theme: {mode} / {accent} | Workspace: {debouncedDisplayName} | Runtime:{' '}
              {coreRuntimeReady ? 'browser' : 'ssr'}
            </Text>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ThemeSwitcher showAccent showDensity />
            <LocaleSwitcher
              locales={LOCALE_OPTIONS}
              value={locale}
              onValueChange={onLocaleChange}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Theme mode">
            {THEME_MODES.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={mode === item ? 'default' : 'outline'}
                data-testid={`mode-${item}`}
                onClick={() => handleMode(item)}
              >
                Mode: {item}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Theme accent">
            {ACCENT_PRESETS.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={accent === item ? 'default' : 'outline'}
                data-testid={`accent-${item}`}
                onClick={() => handleAccent(item)}
              >
                Accent: {item}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={accent === CUSTOM_BLUE_ACCENT_ID ? 'default' : 'outline'}
              data-testid="accent-custom-2563eb"
              onClick={() => handleAccent(CUSTOM_BLUE_ACCENT_ID)}
            >
              Accent: #2563EB
            </Button>
          </div>
        </header>

        <div data-vrt-scene="ui-core" className="flex flex-col gap-6 bg-canvas p-4">
          <section aria-labelledby="buttons-heading" className="space-y-3">
            <Heading id="buttons-heading" level={2} size="lg">
              Buttons, Badges, and Feedback
            </Heading>
            <Toolbar>
              <FilterBar>
                <Button type="button">Primary</Button>
                <Button type="button" variant="outline">
                  Outline
                </Button>
                <Button type="button" variant="ghost">
                  Ghost
                </Button>
                <Button type="button" variant="link">
                  Documentation
                </Button>
                <Button type="button" variant="destructive">
                  Delete
                </Button>
                <CopyButton value="pnpm add @hopeui/ui" size="sm" />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button type="button" size="sm" variant="outline" data-testid="open-tooltip">
                      Hover tip
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Tooltip content</TooltipContent>
                </Tooltip>
                <HoverCard>
                  <HoverCardTrigger
                    href="#maintainer-info"
                    className="text-sm font-medium text-primary-text underline underline-offset-2"
                  >
                    @hope-maintainer
                  </HoverCardTrigger>
                  <HoverCardContent>
                    <Text size="sm">Maintains HopeUI tokens, primitives, and AI runtime.</Text>
                  </HoverCardContent>
                </HoverCard>
              </FilterBar>
              <div className="flex flex-wrap items-center gap-2">
                <Avatar alt="Hope User" fallback="HU" size="sm" />
                <Badge>Default</Badge>
                <Badge variant="ok">Healthy</Badge>
                <Badge variant="danger">Error</Badge>
                <Badge variant="warn">Warning</Badge>
                <StatusPill tone="success">Online</StatusPill>
                <StatusPill tone="warning">Degraded</StatusPill>
                <Spinner size="sm" />
              </div>
            </Toolbar>
            <Banner variant="info">
              Run <Code>pnpm verify</Code> or press <Kbd>Ctrl+K</Kbd> to open commands.
            </Banner>
          </section>

          <section aria-labelledby="alerts-heading" className="space-y-3">
            <Heading id="alerts-heading" level={2} size="lg">
              Alerts, Progress, and Skeleton
            </Heading>
            <div className="grid gap-3 md:grid-cols-2">
              <Alert variant="default">
                <AlertTitle>Neutral Notice</AlertTitle>
                <AlertDescription>Standard status update.</AlertDescription>
              </Alert>
              <Alert variant="info">
                <AlertTitle>Information</AlertTitle>
                <AlertDescription>New package version available.</AlertDescription>
              </Alert>
              <Alert variant="success">
                <AlertTitle>Success</AlertTitle>
                <AlertDescription>Deployment completed cleanly.</AlertDescription>
              </Alert>
              <Alert variant="warning">
                <AlertTitle>Quota Warning</AlertTitle>
                <AlertDescription>Usage reached 85 percent.</AlertDescription>
              </Alert>
              <Alert variant="destructive">
                <AlertTitle>Action Required</AlertTitle>
                <AlertDescription>Token validation failed.</AlertDescription>
              </Alert>
              <Card>
                <CardHeader>
                  <CardTitle>Resource Usage</CardTitle>
                  <CardDescription>Quota and loading placeholders</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Progress value={40} tone="default" aria-label="CPU usage" />
                  <Progress value={65} tone="success" aria-label="Memory headroom" />
                  <Progress value={82} tone="warning" aria-label="Storage quota" />
                  <Progress value={96} tone="destructive" aria-label="Rate limit" />
                  <Progress aria-label="Sync progress" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
                <CardFooter>
                  <Button
                    type="button"
                    size="sm"
                    data-testid="trigger-toast"
                    onClick={() =>
                      toast({
                        title: 'Saved',
                        description: 'Configuration updated.',
                      })
                    }
                  >
                    Trigger toast
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </section>

          <section aria-labelledby="forms-heading" className="space-y-3">
            <Heading id="forms-heading" level={2} size="lg">
              Forms, Selects, and Navigation
            </Heading>
            <Card>
              <CardContent className="space-y-4 pt-5">
                <FormGrid>
                  <Label>
                    Display name
                    <Input
                      value={displayName}
                      onChange={(event) => setDisplayName(event.target.value)}
                    />
                  </Label>
                  <Label>
                    Password
                    <PasswordInput defaultValue="sample-pass" aria-label="Password" />
                  </Label>
                  <div className="flex flex-col gap-1.5">
                    <span id="qty-label" className="text-sm font-medium text-fg">
                      Replicas
                    </span>
                    <NumberInput defaultValue={3} min={1} max={10} aria-labelledby="qty-label" />
                  </div>
                  <Label>
                    Native region
                    <NativeSelect defaultValue="us">
                      <option value="us">United States</option>
                      <option value="eu">Europe</option>
                    </NativeSelect>
                  </Label>
                  <div className="flex flex-col gap-1.5">
                    <span id="custom-select-label" className="text-sm font-medium text-fg">
                      Release Channel
                    </span>
                    <Select defaultValue="stable">
                      <SelectTrigger
                        aria-labelledby="custom-select-label"
                        data-testid="open-select"
                      >
                        <SelectValue placeholder="Release channel" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Channels</SelectLabel>
                          <SelectItem value="stable">Stable</SelectItem>
                          <SelectItem value="canary">Canary</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-fg">Target Region</span>
                    <Combobox
                      items={COMBOBOX_REGIONS}
                      value={selectedRegion}
                      onValueChange={(next) =>
                        setSelectedRegion(typeof next === 'string' ? next : null)
                      }
                      clearable
                      ariaLabel="Target region"
                      placeholder="Search regions"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-fg">Release Date</span>
                    <DatePicker
                      value={releaseDate}
                      onValueChange={setReleaseDate}
                      ariaLabel="Release date"
                      placeholder="Select release date"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-fg">Maintenance Window</span>
                    <DateRangePicker
                      value={maintenanceRange}
                      onValueChange={setMaintenanceRange}
                      ariaLabel="Maintenance window"
                      placeholder="Select maintenance range"
                    />
                  </div>
                  <Field name="workspace-slug" invalid>
                    <FieldLabel>Workspace Slug</FieldLabel>
                    <FieldControl defaultValue="hope-ui" />
                    <FieldDescription>Lowercase letters and hyphens only.</FieldDescription>
                    <FieldError match>Reserved slug cannot be reused.</FieldError>
                  </Field>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="showcase-otp" className="text-sm font-medium text-fg">
                      One-Time Passcode
                    </label>
                    <OTPInput
                      id="showcase-otp"
                      length={4}
                      value={otpCode}
                      onValueChange={setOtpCode}
                      label="One-Time Passcode"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-fg">Threshold</span>
                    <Slider defaultValue={50} aria-label="Threshold" />
                  </div>
                  <FormRowFull>
                    <Label>
                      Notes
                      <Textarea defaultValue="All semantic tokens verified." />
                    </Label>
                  </FormRowFull>
                </FormGrid>

                <Separator />

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="accept-terms"
                      checked={checked}
                      onCheckedChange={setChecked}
                      aria-label="Enable release checks"
                    />
                    <label htmlFor="accept-terms" className="text-sm text-fg">
                      Enable release checks
                    </label>
                  </div>

                  <RadioGroup
                    value={radioValue}
                    onValueChange={setRadioValue}
                    orientation="horizontal"
                    aria-label="Deployment tier"
                  >
                    <div className="inline-flex items-center gap-1.5 text-sm text-fg">
                      <RadioGroupItem
                        id="tier-standard"
                        value="standard"
                        aria-label="Standard tier"
                      />
                      <label htmlFor="tier-standard">Standard</label>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-sm text-fg">
                      <RadioGroupItem id="tier-ha" value="ha" aria-label="High availability tier" />
                      <label htmlFor="tier-ha">HA</label>
                    </div>
                  </RadioGroup>

                  <SegmentedControl
                    value={segmentValue}
                    onValueChange={setSegmentValue}
                    aria-label="Layout mode"
                    items={[
                      { value: 'grid', label: 'Grid' },
                      { value: 'list', label: 'List' },
                    ]}
                  />

                  <div className="flex items-center gap-2">
                    <Switch
                      id="auto-sync"
                      checked={enabled}
                      onCheckedChange={setEnabled}
                      aria-label="Enable automatic sync"
                    />
                    <label htmlFor="auto-sync" className="text-sm text-fg">
                      Automatic sync
                    </label>
                  </div>

                  <TabBar
                    tabs={[
                      ['overview', 'Overview'],
                      ['metrics', 'Metrics'],
                    ]}
                    active={activeTab}
                    onSelect={setActiveTab}
                  />
                </div>

                <Tabs defaultValue="tab-1">
                  <TabsList aria-label="Workspace tabs">
                    <TabsTrigger value="tab-1">Tokens</TabsTrigger>
                    <TabsTrigger value="tab-2">Components</TabsTrigger>
                  </TabsList>
                  <TabsContent value="tab-1">Design tokens are active.</TabsContent>
                  <TabsContent value="tab-2">Accessible components are active.</TabsContent>
                </Tabs>

                <Accordion type="single" defaultValue="item-1">
                  <AccordionItem value="item-1">
                    <AccordionTrigger>Accessibility Guarantees</AccordionTrigger>
                    <AccordionContent>WCAG 2.1 AA verified across all themes.</AccordionContent>
                  </AccordionItem>
                </Accordion>

                <Collapsible defaultOpen>
                  <CollapsibleTrigger asChild>
                    <Button type="button" variant="outline" size="sm">
                      Toggle Release Checklist
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-2 rounded-md border border-line bg-panel-2 p-3 text-sm text-fg">
                    All component modules and subpath exports compiled cleanly in Vite 8.
                  </CollapsibleContent>
                </Collapsible>
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="overlays-heading" className="space-y-3">
            <Heading id="overlays-heading" level={2} size="lg">
              Overlays, Pagination, and Tables
            </Heading>
            <div className="flex flex-wrap items-center gap-2">
              <Dialog>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline" data-testid="open-dialog">
                    Open Dialog
                  </Button>
                </DialogTrigger>
                <DialogContent title="Sample Dialog" description="Dialog preview content.">
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button type="button">Close</Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Drawer {...drawerRootProps}>
                <DrawerTrigger asChild>
                  <Button type="button" variant="outline" data-testid="open-drawer">
                    Open Drawer
                  </Button>
                </DrawerTrigger>
                <DrawerContent title="Side Drawer" description="Drawer preview content.">
                  <nav aria-label="Drawer navigation" className="my-3 flex flex-col gap-1.5">
                    <a
                      href="#buttons-heading"
                      className="rounded-sm px-2.5 py-1.5 text-sm font-medium text-fg hover:bg-panel-2"
                    >
                      UI Primitives
                    </a>
                    <a
                      href="#shell-heading"
                      className="rounded-sm px-2.5 py-1.5 text-sm font-medium text-fg hover:bg-panel-2"
                    >
                      Enterprise Shell
                    </a>
                    <a
                      href="#ai-heading"
                      className="rounded-sm px-2.5 py-1.5 text-sm font-medium text-fg hover:bg-panel-2"
                    >
                      AI Workbench
                    </a>
                    <a
                      href="#marketing-docs-heading"
                      className="rounded-sm px-2.5 py-1.5 text-sm font-medium text-fg hover:bg-panel-2"
                    >
                      Marketing &amp; Docs
                    </a>
                  </nav>
                  <DrawerFooter>
                    <DrawerClose asChild>
                      <Button type="button">Close</Button>
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </Drawer>

              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" data-testid="open-popover">
                    Open Popover
                  </Button>
                </PopoverTrigger>
                <PopoverContent>
                  <PopoverTitle>Workspace Quota</PopoverTitle>
                  <PopoverDescription>
                    Interactive overlay surfaces satisfy WCAG 2.1 AA contrast across dark and light
                    themes.
                  </PopoverDescription>
                  <div className="mt-3 flex justify-end">
                    <PopoverClose asChild>
                      <Button type="button" size="sm" variant="outline">
                        Dismiss
                      </Button>
                    </PopoverClose>
                  </div>
                </PopoverContent>
              </Popover>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" data-testid="open-dropdown">
                    Open Menu
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Quick Actions</DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={() => toast({ title: 'Synced', description: 'Metadata refreshed.' })}
                    >
                      Refresh metadata
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setConfirmOpen(true)}>
                    Reset workspace
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                type="button"
                variant="outline"
                data-testid="open-command-palette"
                onClick={() => setCommandOpen(true)}
              >
                Open Command Palette
              </Button>
              <CommandPalette
                open={commandOpen}
                onOpenChange={setCommandOpen}
                groups={commandGroups}
              />

              <Button
                type="button"
                variant="outline"
                data-testid="open-confirm"
                onClick={() => setConfirmOpen(true)}
              >
                Open Confirm Dialog
              </Button>
              <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title="Confirm Reset"
                description="Proceed with sample confirmation?"
                onConfirm={() => undefined}
              />
            </div>

            <ScrollArea
              className="h-32 rounded-md border border-line bg-panel p-3"
              aria-label="Service audit log"
            >
              <ul className="space-y-1.5 text-sm text-fg">
                {SCROLL_LOG_ENTRIES.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
            </ScrollArea>

            <DataTable
              columns={TABLE_COLUMNS}
              data={TABLE_ROWS}
              columnState={columnState}
              toolbar={
                <div className="flex w-full items-center justify-between">
                  <span className="text-sm font-medium text-fg">Services</span>
                  <ColumnChooser state={columnState} />
                </div>
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <Pagination page={page} pageCount={5} onPageChange={setPage} />
              <CursorPagination
                hasPrevious={page > 1}
                hasNext={page < 5}
                onPrevious={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => Math.min(5, p + 1))}
              />
            </div>

            <EmptyState
              headingLevel={3}
              title="No pending alerts"
              description="All services are operating within thresholds."
            />

            <TableScroll>
              <Table>
                <THead>
                  <TR>
                    <TH>Primitive</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  <TR>
                    <TD>Table</TD>
                    <TD>Ready</TD>
                  </TR>
                </TBody>
              </Table>
            </TableScroll>
          </section>
        </div>

        <section
          aria-labelledby="shell-heading"
          data-vrt-scene="shell-enterprise"
          className="space-y-4 rounded-lg border border-line bg-canvas p-5"
        >
          <Heading id="shell-heading" level={2} size="lg">
            Enterprise Shell &amp; Security
          </Heading>
          <SecurityBanner
            level="warning"
            title="Production Environment"
            description="Elevated audit logging and step-up verification are active for this workspace."
          />
          <PageHeader
            title="Cluster Control Plane"
            description="Manage regional deployments, audit posture, and tenant workspaces."
            badge={<Badge variant="ok">Production</Badge>}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <WorkspaceSwitcher
                  workspaces={SHOWCASE_WORKSPACES}
                  value={workspaceId}
                  onValueChange={setWorkspaceId}
                />
                <span className="inline-flex" data-testid="open-notification-bell">
                  <NotificationBell
                    items={notifications}
                    onMarkAsRead={handleMarkNotificationRead}
                    onMarkAllRead={handleMarkAllNotificationsRead}
                  />
                </span>
              </div>
            }
          />
          <WatermarkOverlay
            text={['HOPEUI AUDIT', '2027-01-01 UTC']}
            className="space-y-4 rounded-md border border-line bg-panel p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <Text size="sm" tone="muted">
                  Production API Credential
                </Text>
                <MaskedText
                  value="tok-demo-hopeui-9876543210abcd"
                  copyable
                  label="Production API credential"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="open-name-confirm"
                  onClick={() => setNameConfirmOpen(true)}
                >
                  Delete Cluster
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="open-step-up"
                  onClick={() => setStepUpOpen(true)}
                >
                  Verify Identity
                </Button>
              </div>
            </div>
            <AsyncOperationProgress
              status="running"
              title="Regional Snapshot Sync"
              progress={68}
              message="Replicating primary cluster manifests across zones."
              steps={ASYNC_OP_STEPS}
            />
          </WatermarkOverlay>
          <NameConfirmDialog
            open={nameConfirmOpen}
            onOpenChange={setNameConfirmOpen}
            expectedName="prod-us-east"
            title="Delete Production Cluster"
            description="Type the cluster identifier verbatim to confirm permanent deletion."
            onConfirm={() => undefined}
          />
          <StepUpAuthDialog
            open={stepUpOpen}
            onOpenChange={setStepUpOpen}
            title="Step-Up Verification"
            description="Confirm your identity before rotating production credentials."
            onVerify={() => true}
          />
          <ProTable
            columns={PRO_TABLE_COLUMNS}
            data={PRO_TABLE_ROWS}
            caption="Enterprise clusters"
            searchable
            showDensityControl
            enableRowSelection
            paginationMode="offset"
            offsetPagination={{
              page: proTablePage,
              pageCount: 3,
              onPageChange: setProTablePage,
            }}
          />
          <ProTableBatchBar
            selectedCount={2}
            onClearSelection={() => undefined}
            actions={
              <Button type="button" size="sm" variant="outline">
                Archive Selected
              </Button>
            }
          />
          <OneTimeSecretReveal secret="sk-demo-one-time-v03-0001" label="One-Time Recovery Token" />
          <ErrorBoundary>
            <AppShell
              navGroups={SHELL_NAV_GROUPS}
              activePath="#shell-heading"
              mainId="showcase-app-shell-main"
              sidebarHeader={<span className="text-sm font-semibold text-fg">Console</span>}
              className="min-h-0 rounded-md border border-line"
            >
              <div className="p-3">
                <SplitPane
                  id="showcase-split"
                  className="h-28 rounded-md border border-line"
                  panes={[
                    {
                      id: 'left',
                      defaultSize: '35%',
                      children: (
                        <div className="p-3 text-xs text-fg">Regional inventory navigation</div>
                      ),
                    },
                    {
                      id: 'right',
                      defaultSize: '65%',
                      children: (
                        <div className="p-3 text-xs text-fg-muted">
                          Active cluster telemetry and rollout checks.
                        </div>
                      ),
                    },
                  ]}
                />
              </div>
            </AppShell>
          </ErrorBoundary>
          <SettingsLayout
            sections={SETTINGS_SECTIONS}
            activeSection={settingsSection}
            onSectionChange={setSettingsSection}
            navLabel="Showcase settings navigation"
            className="rounded-md border border-line bg-panel p-4"
          >
            <Text size="sm">
              Active settings category: <Code>{settingsSection}</Code>
            </Text>
          </SettingsLayout>
          <MasterDetailLayout
            hasSelection={isDesktop}
            master={
              <div className="rounded-md border border-line bg-panel p-3 text-xs text-fg">
                prod-us-east (Selected)
              </div>
            }
            detail={
              <div className="rounded-md border border-line bg-panel p-3 text-xs text-fg-muted">
                24 healthy nodes running release v0.3.0.
              </div>
            }
          />
          <div className="grid gap-4 md:grid-cols-2">
            <AuthShell
              title="Workspace Sign-In"
              subtitle="SSO verification preview"
              mainId="showcase-auth-shell-main"
              className="min-h-0 rounded-md border border-line py-4"
            >
              <Text size="sm" tone="muted">
                Enterprise identity gateway ready.
              </Text>
            </AuthShell>
            <StatusPage
              code={404}
              requestId="req-v03-showcase"
              className="min-h-0 rounded-md border border-line py-6"
            />
          </div>
        </section>

        <section
          aria-labelledby="ai-heading"
          data-vrt-scene="ai-workbench"
          className="space-y-4 rounded-lg border border-line bg-canvas p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading id="ai-heading" level={2} size="lg">
              AI Assistant Preview
            </Heading>
            <div className="flex flex-wrap items-center gap-2">
              <TokenUsageMeter usage={AI_TOKEN_USAGE} contextLimit={128000} />
              <StatusPill tone={aiState.status === 'awaiting-approval' ? 'warning' : 'success'}>
                Thread: {aiState.status}
              </StatusPill>
              <Badge>Transport: {aiState.connectionStatus}</Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="open-copilot-drawer"
                onClick={() => setCopilotOpen(true)}
              >
                Open Copilot Drawer
              </Button>
            </div>
          </div>
          <CopilotDrawer
            open={copilotOpen}
            onOpenChange={setCopilotOpen}
            title="Copilot Assistant"
            description="Contextual assistant drawer for release operations."
            prompts={WELCOME_PROMPTS}
            messages={[]}
            onSend={() => undefined}
          />
          <ChatThread store={aiStore} mathPlugins={mathPlugins} />
          <div className="grid gap-4 md:grid-cols-2">
            <ToolCallCard toolCall={SAMPLE_TOOL_CALL} defaultOpen />
            <AgentPlanCards title="Release Verification Plan" steps={SAMPLE_PLAN_STEPS} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-panel p-3">
            <CitationList citations={SAMPLE_CITATIONS} />
            <FeedbackBar
              messageId="ai-a1"
              copyText="All core services are healthy across regions."
            />
          </div>
          <WelcomePrompts
            title="Suggested Prompts"
            description="Launch a curated workflow with one click."
            prompts={WELCOME_PROMPTS}
            onSelectPrompt={() => undefined}
          />
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <ThreadList
                threads={SHOWCASE_THREADS}
                activeThreadId={activeThreadId}
                onSelect={setActiveThreadId}
              />
            </div>
            <div className="lg:col-span-5">
              <ArtifactPane
                title="release-check.ts"
                kind="code"
                language="typescript"
                source={'export const releaseReady = true;\n'}
                resizable={false}
                className="w-full"
              />
            </div>
            <div className="lg:col-span-3">
              <MessageOutlineRail messages={aiState.messages} activeMessageId="ai-u1" />
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ExecutionTimeline
              steps={TIMELINE_STEPS}
              subagents={TIMELINE_SUBAGENTS}
              toolCalls={{ 'tc-audit-1': SAMPLE_TOOL_CALL }}
            />
            <div data-testid="showcase-mcp-wrapper" data-mcp-ready={mcpReady ? 'true' : 'false'}>
              <McpAppFrame
                title="Consumer Smoke MCP Widget"
                srcDoc={SHOWCASE_MCP_SRCDOC}
                allowedOrigins={['null']}
                initialHeight={128}
                minHeight={120}
                maxHeight={240}
                handshakeTimeoutMs={10_000}
                onInitialized={() => setMcpReady(true)}
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="marketing-docs-heading"
          data-vrt-scene="marketing-docs"
          className="space-y-6 rounded-lg border border-line bg-canvas p-5"
        >
          <Heading id="marketing-docs-heading" level={2} size="lg">
            Marketing &amp; Documentation Blocks
          </Heading>
          <SiteHeader
            sticky={false}
            brand={<span className="text-sm font-semibold text-fg">HopeUI</span>}
            navItems={SITE_HEADER_NAV}
            navLabel="Marketing showcase navigation"
            actions={
              <Button type="button" size="sm" variant="outline">
                Sign In
              </Button>
            }
            className="rounded-md border border-line"
          />
          <HeroSection
            headingLevel={3}
            eyebrow="Enterprise UI Platform"
            title="Accessible React 19 interfaces at scale"
            description="Unified semantic design tokens, enterprise shells, and resilient AI workflows verified to WCAG 2.1 AA."
            actions={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button type="button">Get Started</Button>
                <Button type="button" variant="outline">
                  View Tokens
                </Button>
              </div>
            }
            align="center"
            className="rounded-lg border border-line py-8 sm:py-10"
          />
          <FeatureGrid
            heading="Core Capabilities"
            headingLevel={3}
            columns={3}
            variant="cards"
            items={MARKETING_FEATURES}
            className="py-2"
          />
          <PricingTable
            heading="Workspace Plans"
            headingLevel={3}
            plans={PRICING_PLANS}
            defaultBillingPeriod="monthly"
            className="py-2"
          />
          <CtaBanner
            headingLevel={3}
            variant="accent"
            eyebrow="Ready for Production"
            title="Adopt WCAG 2.1 AA themes across every application"
            description="Switch seamlessly between dark and light modes, preset accents, and custom OKLCH brand palettes without contrast drift."
            actions={
              <Button type="button" variant="outline">
                Start Integration
              </Button>
            }
            className="py-2"
          />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <Prose>
                <h3 id="docs-overview">Token Architecture</h3>
                <p>
                  Every HopeUI surface binds to semantic RGB triplets exposed through{' '}
                  <code>@theme inline</code>, guaranteeing contrast parity across dark and light
                  modes.
                </p>
                <blockquote>
                  Semantic tokens isolate visual presentation from component behavior.
                </blockquote>
                <h3 id="docs-accessibility">Contrast Verification</h3>
                <p>
                  Automated contrast checks validate normal text at 4.5:1 and interactive controls
                  at 3.0:1 across all preset and custom brand palettes.
                </p>
              </Prose>
            </div>
            <div className="lg:col-span-4">
              <TocNav items={TOC_ITEMS} activeId="docs-overview" />
            </div>
          </div>
          <FaqAccordion headingLevel={3} items={FAQ_ITEMS} defaultValue="faq-1" className="py-2" />
          <DocsLayout
            mainId="showcase-docs-layout-main"
            sidebarItems={DOCS_SIDEBAR_ITEMS}
            activePath="#docs-overview"
            prevPage={{ href: '#shell-heading', title: 'Enterprise Shell' }}
            nextPage={{ href: '#ai-heading', title: 'AI Workbench' }}
            editUrl="https://github.com/hopeaistudio/hopeui"
            className="min-h-0 rounded-md border border-line"
          >
            <h3>Embedded DocsLayout Preview</h3>
            <p>Three-column documentation frame rendered cleanly inside the consumer showcase.</p>
          </DocsLayout>
          <SiteFooter
            columns={SITE_FOOTER_COLUMNS}
            copyright="Copyright 2027 HopeUI"
            navLabel="Marketing footer navigation"
            className="rounded-md border border-line"
          />
        </section>

        <Toaster />
      </main>
    </TooltipProvider>
  );
}

export function App() {
  const [locale, setLocale] = React.useState('en-US');
  const messages = locale === 'zh-CN' ? zhCN : enUS;
  return (
    <HopeProvider locale={locale} messages={messages}>
      <ToastProvider>
        <ShowcaseContent locale={locale} onLocaleChange={setLocale} />
      </ToastProvider>
    </HopeProvider>
  );
}
