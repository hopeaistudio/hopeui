// SPDX-License-Identifier: MIT

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isHopeUIError } from '@hopeui/core';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Breadcrumb,
  Button,
  Card,
  ColumnChooser,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  DatePicker,
  Dialog,
  DialogContent,
  DialogTrigger,
  EmptyState,
  HopeProvider,
  NumberInput,
  Pagination,
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SkipLink,
  Slider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ThemeSwitcher,
  ToastProvider,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  enUS,
  formatMessage,
  mergeMessages,
  resolveRenderProps,
  useHope,
  useTableColumns,
  useToast,
  type HopeMessages,
  type RouterAdapter,
} from '../index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const zhCN = JSON.parse(
  readFileSync(resolve(__dirname, '../../../locales/src/messages/zh-CN.json'), 'utf8'),
) as HopeMessages;

const HAS_CJK_RE = /[\u4e00-\u9fff]/;

describe('HopeProvider, render-bridge, i18n, and Base UI migration edge cases', () => {
  it('validates resolveRenderProps render vs asChild and throws HUI-UI-RENDER-001 on invalid children', () => {
    const linkEl = <a href="#ok">Go</a>;
    const viaRender = resolveRenderProps({ render: linkEl, children: 'Go' });
    expect(viaRender.render).toBe(linkEl);
    expect(viaRender.isNonButtonIntrinsic).toBe(true);

    const viaAsChild = resolveRenderProps({ asChild: true, children: linkEl });
    expect(viaAsChild.render).toBe(linkEl);
    expect(viaAsChild.children).toBe('Go');
    expect(viaAsChild.isNonButtonIntrinsic).toBe(true);

    const expectRenderError = (fn: () => unknown) => {
      try {
        fn();
        throw new Error('Expected resolveRenderProps to throw');
      } catch (error) {
        expect(isHopeUIError(error, 'HUI-UI-RENDER-001')).toBe(true);
      }
    };

    expectRenderError(() =>
      resolveRenderProps({
        asChild: true,
        children: (
          <>
            <span>One</span>
            <span>Two</span>
          </>
        ),
      }),
    );
    expectRenderError(() =>
      resolveRenderProps({
        asChild: true,
        children: [<span key="1">A</span>, <span key="2">B</span>],
      }),
    );
    expectRenderError(() => resolveRenderProps({ asChild: true, children: 'plain text' }));
  });

  it('supports Base UI render prop equivalently to asChild on Button, Card, DialogTrigger, and TooltipTrigger', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TooltipProvider delayDuration={0}>
        <div>
          <Button
            render={(props) => (
              <a {...props} href="#render-btn">
                {props.children}
              </a>
            )}
          >
            Render Link Button
          </Button>
          <Card render={<section aria-label="Render card" />}>Card body</Card>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Open via render</DialogTrigger>
            <DialogContent title="Render Dialog">Inside render dialog</DialogContent>
          </Dialog>
          <Tooltip>
            <TooltipTrigger render={<Button variant="ghost" />}>Tip trigger</TooltipTrigger>
            <TooltipContent>Tip body</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>,
    );

    expect(screen.getByRole('link', { name: 'Render Link Button' })).toHaveAttribute(
      'href',
      '#render-btn',
    );
    expect(screen.getByRole('region', { name: 'Render card' })).toHaveTextContent('Card body');

    await user.click(screen.getByRole('button', { name: 'Open via render' }));
    expect(screen.getByRole('dialog', { name: 'Render Dialog' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Render Dialog' })).not.toBeInTheDocument();
    });

    const tipBtn = screen.getByRole('button', { name: 'Tip trigger' });
    tipBtn.focus();
    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toHaveTextContent('Tip body');
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('displays selected item label in SelectTrigger without an explicit items prop', async () => {
    const user = userEvent.setup();
    render(
      <Select defaultValue="fr">
        <SelectTrigger aria-label="Language">
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="en">English</SelectItem>
          <SelectItem value="fr">French</SelectItem>
        </SelectContent>
      </Select>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Language' });
    expect(trigger).toHaveTextContent('French');

    await user.click(trigger);
    await user.click(screen.getByRole('option', { name: 'English' }));
    await waitFor(() => {
      expect(trigger).toHaveTextContent('English');
    });
  });

  it('supports manual vs automatic activationMode in Tabs', async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="one" activationMode="manual">
        <TabsList aria-label="Manual tabs">
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="one">Panel one</TabsContent>
        <TabsContent value="two">Panel two</TabsContent>
      </Tabs>,
    );

    const tabOne = screen.getByRole('tab', { name: 'One' });
    const tabTwo = screen.getByRole('tab', { name: 'Two' });
    tabOne.focus();
    await user.keyboard('{ArrowRight}');
    expect(tabTwo).toHaveFocus();
    expect(tabOne).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Enter}');
    expect(tabTwo).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Panel two')).toBeInTheDocument();
  });

  it('caps default ToastProvider queue at 5 notifications when 6 are triggered', async () => {
    const user = userEvent.setup();

    function SixToastHarness() {
      const { toast } = useToast();
      return (
        <div>
          <Button
            onClick={() => {
              for (let i = 1; i <= 6; i += 1) {
                toast({ title: `Item ${i}` });
              }
            }}
          >
            Trigger six
          </Button>
          <Toaster />
        </div>
      );
    }

    render(
      <ToastProvider duration={60000}>
        <SixToastHarness />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Trigger six' }));
    expect(screen.getAllByRole('button', { name: 'Close notification' })).toHaveLength(5);
    expect(screen.queryByText('Item 1')).not.toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
    expect(screen.getByText('Item 6')).toBeInTheDocument();
  });

  it('works with defaults outside HopeProvider and throws HUI-UI-PROVIDER-001 in strict mode', () => {
    function DefaultConsumer() {
      const ctx = useHope();
      return (
        <div data-testid="ctx">
          {ctx.locale}:{String(ctx.hasProvider)}:{ctx.messages.common.confirm}
        </div>
      );
    }

    function StrictConsumer() {
      useHope({ strict: true });
      return null;
    }

    render(<DefaultConsumer />);
    expect(screen.getByTestId('ctx')).toHaveTextContent('en-US:false:Confirm');

    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let caught: unknown;
    try {
      render(<StrictConsumer />);
    } catch (error) {
      caught = error;
    }
    spy.mockRestore();
    expect(isHopeUIError(caught, 'HUI-UI-PROVIDER-001')).toBe(true);
  });

  it('supports formatMessage and mergeMessages deep partial overrides', () => {
    expect(formatMessage('Page {page} of {total} ({missing})', { page: 2, total: 9 })).toBe(
      'Page 2 of 9 ({missing})',
    );
    expect(formatMessage('Static text')).toBe('Static text');

    const merged = mergeMessages(enUS, { common: { confirm: 'Proceed' } });
    expect(merged.common.confirm).toBe('Proceed');
    expect(merged.common.cancel).toBe(enUS.common.cancel);
    expect(mergeMessages(enUS)).toBe(enUS);
  });

  it('injects zh-CN locale messages across 10+ UI components and supports custom RouterAdapter and density', async () => {
    const customLinkClicks = vi.fn();
    const CustomLink: RouterAdapter['Link'] = ({ to, children, ...rest }) => (
      <a
        href={to}
        data-custom-router="true"
        onClick={(e) => {
          e.preventDefault();
          customLinkClicks(to);
        }}
        {...rest}
      >
        {children}
      </a>
    );

    const router: RouterAdapter = {
      Link: CustomLink,
      usePathname: () => '/settings',
      useNavigate: () => () => undefined,
    };

    function LocalizedShowcase() {
      const columnState = useTableColumns('zh-test', [{ key: 'a', label: 'Col A' }]);
      const [confirmOpen, setConfirmOpen] = React.useState(false);
      const [paletteOpen, setPaletteOpen] = React.useState(false);
      return (
        <div>
          <SkipLink />
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Settings', current: true },
            ]}
          />
          <Pagination page={1} pageCount={3} onPageChange={() => undefined} />
          <Button type="button" onClick={() => setConfirmOpen(true)}>
            Open Confirm
          </Button>
          <Button type="button" onClick={() => setPaletteOpen(true)}>
            Open Palette
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Dialog"
            onConfirm={() => undefined}
          />
          <ColumnChooser state={columnState} />
          <EmptyState />
          <DatePicker />
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            groups={[]}
            hotkey={false}
          />
          <PasswordInput aria-label="Secret" />
          <NumberInput aria-label="Quantity" defaultValue={1} />
          <Slider defaultValue={40} />
          <Combobox
            clearable
            items={[{ value: 'alpha', label: 'Alpha' }]}
            defaultValue="alpha"
            ariaLabel="Choice"
          />
          <ThemeSwitcher />
        </div>
      );
    }

    const user = userEvent.setup();
    render(
      <HopeProvider locale="zh-CN" messages={zhCN} density="compact" router={router}>
        <LocalizedShowcase />
      </HopeProvider>,
    );

    expect(document.documentElement.getAttribute('data-density')).toBe('compact');

    const keysToCheck = [
      zhCN.pagination.next,
      zhCN.common.confirm,
      zhCN.columnChooser.button,
      zhCN.emptyState.title,
      zhCN.datePicker.placeholder,
      zhCN.commandPalette.placeholder,
      zhCN.passwordInput.show,
      zhCN.numberInput.increment,
      zhCN.themeSwitcher.label,
      zhCN.skipLink.label,
    ];
    for (const value of keysToCheck) {
      expect(HAS_CJK_RE.test(value)).toBe(true);
    }

    expect(screen.getByRole('button', { name: zhCN.pagination.next })).toBeInTheDocument();
    expect(
      screen.getByText(formatMessage(zhCN.pagination.pageOf, { page: 1, total: 3 })),
    ).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: zhCN.slider.label })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhCN.common.clear })).toBeInTheDocument();
    expect(screen.getByText(zhCN.columnChooser.button)).toBeInTheDocument();
    expect(screen.getByText(zhCN.emptyState.title)).toBeInTheDocument();
    expect(screen.getByText(zhCN.datePicker.placeholder)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhCN.passwordInput.show })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhCN.numberInput.increment })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhCN.themeSwitcher.label })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: zhCN.skipLink.label })).toBeInTheDocument();

    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink).toHaveAttribute('data-custom-router', 'true');
    await user.click(homeLink);
    expect(customLinkClicks).toHaveBeenCalledWith('/');

    await user.click(screen.getByRole('button', { name: 'Open Confirm' }));
    expect(screen.getByRole('button', { name: zhCN.common.confirm })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Open Palette' }));
    expect(screen.getByPlaceholderText(zhCN.commandPalette.placeholder)).toBeInTheDocument();
  });

  it('uses SSR-safe useSyncExternalStore in defaultRouterAdapter.usePathname and reacts to popstate', () => {
    function PathnameProbe() {
      const { router } = useHope();
      return <span data-testid="pathname">{router.usePathname()}</span>;
    }

    const ssrHtml = renderToString(
      <HopeProvider>
        <PathnameProbe />
      </HopeProvider>,
    );
    expect(ssrHtml).toContain('>/</span>');

    window.history.replaceState(null, '', '/projects/alpha');
    render(
      <HopeProvider>
        <PathnameProbe />
      </HopeProvider>,
    );
    expect(screen.getByTestId('pathname')).toHaveTextContent('/projects/alpha');

    act(() => {
      window.history.replaceState(null, '', '/projects/beta');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByTestId('pathname')).toHaveTextContent('/projects/beta');
    window.history.replaceState(null, '', '/');
  });
});
