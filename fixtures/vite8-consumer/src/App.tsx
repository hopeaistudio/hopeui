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
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ColumnChooser,
  ConfirmDialog,
  DataTable,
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
  FilterBar,
  FormGrid,
  FormRowFull,
  Input,
  Label,
  NativeSelect,
  Progress,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Spinner,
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
  Textarea,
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
} from '@hopeui/ui';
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

function ShowcaseContent() {
  const initial = getThemeState();
  const [mode, setMode] = React.useState<ThemeMode>(initial.theme);
  const [accent, setAccentState] = React.useState<ThemeAccent>(initial.accent);
  const [enabled, setEnabled] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState('overview');
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const columnState = useTableColumns('consumer-smoke', TABLE_SPECS);
  const { toast } = useToast();

  const handleMode = (next: ThemeMode) => {
    setThemeMode(next);
    setMode(next);
  };

  const handleAccent = (next: ThemeAccent) => {
    setAccent(next);
    setAccentState(next);
  };

  return (
    <TooltipProvider>
      <main className={cn('mx-auto flex max-w-5xl flex-col gap-6 p-6')}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div>
            <h1 className="text-2xl font-bold text-fg">HopeUI Consumer Showcase</h1>
            <p className="text-sm text-fg-muted">
              Active theme: {mode} / {accent}
            </p>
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
          <h2 id="buttons-heading" className="text-lg font-semibold text-fg">
            Buttons and Badges
          </h2>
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
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" size="sm" variant="outline">
                    Hover tip
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Tooltip content</TooltipContent>
              </Tooltip>
            </FilterBar>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Default</Badge>
              <Badge variant="ok">Healthy</Badge>
              <Badge variant="danger">Error</Badge>
              <Badge variant="warn">Warning</Badge>
              <Spinner size="sm" />
            </div>
          </Toolbar>
        </section>

        <section aria-labelledby="alerts-heading" className="space-y-3">
          <h2 id="alerts-heading" className="text-lg font-semibold text-fg">
            Alerts, Progress, and Skeleton
          </h2>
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
          <h2 id="forms-heading" className="text-lg font-semibold text-fg">
            Forms, Selects, and Navigation
          </h2>
          <Card>
            <CardContent className="space-y-4 pt-5">
              <FormGrid>
                <Label>
                  Display name
                  <Input defaultValue="HopeUI" />
                </Label>
                <Label>
                  Native region
                  <NativeSelect defaultValue="us">
                    <option value="us">United States</option>
                    <option value="eu">Europe</option>
                  </NativeSelect>
                </Label>
                <div className="flex flex-col gap-1.5">
                  <span id="radix-select-label" className="text-sm font-medium text-fg">
                    Radix Select
                  </span>
                  <Select defaultValue="stable">
                    <SelectTrigger aria-labelledby="radix-select-label">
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
                <FormRowFull>
                  <Label>
                    Notes
                    <Textarea defaultValue="All semantic tokens verified." />
                  </Label>
                </FormRowFull>
              </FormGrid>

              <div className="flex flex-wrap items-center gap-4">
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
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="overlays-heading" className="space-y-3">
          <h2 id="overlays-heading" className="text-lg font-semibold text-fg">
            Overlays and Tables
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button type="button" variant="outline">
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

            <Drawer>
              <DrawerTrigger asChild>
                <Button type="button" variant="outline">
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

            <Button type="button" variant="outline" onClick={() => setConfirmOpen(true)}>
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

        <Toaster />
      </main>
    </TooltipProvider>
  );
}

export function App() {
  return (
    <ToastProvider>
      <ShowcaseContent />
    </ToastProvider>
  );
}
