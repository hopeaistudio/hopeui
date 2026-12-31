import { ChatThread } from '@hopeui/ai';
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
import { enUS, zhCN } from '@hopeui/locales';
import {
  ACCENT_PRESETS,
  THEME_MODES,
  getThemeState,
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

function ShowcaseContent({
  locale,
  onLocaleChange,
}: {
  locale: string;
  onLocaleChange: (code: string) => void;
}) {
  const initial = getThemeState();
  const [mode, setMode] = React.useState<ThemeMode>(initial.theme);
  const [accent, setAccentState] = React.useState<ThemeAccent>(initial.accent);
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

  React.useEffect(() => () => aiStore.dispose(), [aiStore]);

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
          </div>
        </header>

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
                    <SelectTrigger aria-labelledby="custom-select-label" data-testid="open-select">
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

        <section aria-labelledby="ai-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading id="ai-heading" level={2} size="lg">
              AI Assistant Preview
            </Heading>
            <div className="flex items-center gap-2">
              <StatusPill tone={aiState.status === 'awaiting-approval' ? 'warning' : 'success'}>
                Thread: {aiState.status}
              </StatusPill>
              <Badge>Transport: {aiState.connectionStatus}</Badge>
            </div>
          </div>
          <ChatThread store={aiStore} mathPlugins={mathPlugins} />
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
