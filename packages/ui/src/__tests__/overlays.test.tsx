import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Button,
  ConfirmDialog,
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
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
  type DrawerCloseProps,
  type DrawerProps,
  type DrawerTriggerProps,
} from '../index.js';

function ToastHarness() {
  const { toast, dismiss } = useToast();
  return (
    <div>
      <Button
        onClick={() =>
          toast({
            title: 'Saved',
            description: 'Profile updated',
            action: { label: 'Undo', altText: 'Undo profile update', onClick: vi.fn() },
          })
        }
      >
        Show status toast
      </Button>
      <Button
        variant="destructive"
        onClick={() =>
          toast({
            title: 'Delete failed',
            description: 'Try again later',
            variant: 'destructive',
          })
        }
      >
        Show error toast
      </Button>
      <Button variant="outline" onClick={() => dismiss()}>
        Dismiss all
      </Button>
      <Toaster />
    </div>
  );
}

function InvalidToastConsumer() {
  useToast();
  return null;
}

describe('overlay, dialog, drawer, tooltip, and toast components', () => {
  it('opens Dialog, closes on Escape, and passes axe audit', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open dialog</Button>
        </DialogTrigger>
        <DialogContent title="Edit profile" description="Update your account information">
          <p>Dialog content</p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Done</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit profile' });
    expect(dialog).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('renders Dialog without description using sr-only fallback', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open compact dialog</Button>
        </DialogTrigger>
        <DialogContent title="Quick info">
          <p>Compact content</p>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open compact dialog' }));
    expect(screen.getByRole('dialog', { name: 'Quick info' })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('opens Drawer on left and right sides, closes on Escape, and passes axe audit', async () => {
    const user = userEvent.setup();
    render(
      <Drawer>
        <DrawerTrigger asChild>
          <Button>Open drawer</Button>
        </DrawerTrigger>
        <DrawerContent title="Inspector" description="Inspect item properties" side="left">
          <p>Drawer details</p>
          <DrawerFooter>
            <DrawerClose asChild>
              <Button variant="outline">Dismiss</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>,
    );

    await user.click(screen.getByRole('button', { name: 'Open drawer' }));
    expect(screen.getByRole('dialog', { name: 'Inspector' })).toBeInTheDocument();
    expect(screen.getByText('Inspect item properties')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('supports DrawerContent dismissal and focus callbacks plus root Drawer prop types', async () => {
    const user = userEvent.setup();
    const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => {
      event.preventDefault();
    });
    const onOpenAutoFocus = vi.fn();
    const onCloseAutoFocus = vi.fn();

    const drawerProps: DrawerProps = { modal: true };
    const triggerProps: DrawerTriggerProps = { asChild: true };
    const closeProps: DrawerCloseProps = { asChild: true };

    render(
      <Drawer {...drawerProps}>
        <DrawerTrigger {...triggerProps}>
          <Button>Open guarded drawer</Button>
        </DrawerTrigger>
        <DrawerContent
          title="Guarded drawer"
          onEscapeKeyDown={onEscapeKeyDown}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <p>Protected body</p>
          <DrawerClose {...closeProps}>
            <Button variant="outline">Explicit close</Button>
          </DrawerClose>
        </DrawerContent>
      </Drawer>,
    );

    await user.click(screen.getByRole('button', { name: 'Open guarded drawer' }));
    expect(screen.getByRole('dialog', { name: 'Guarded drawer' })).toBeInTheDocument();
    expect(onOpenAutoFocus).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Guarded drawer' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Explicit close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Guarded drawer' })).not.toBeInTheDocument();
    });
    expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
  });

  it('supports ConfirmDialog confirm, cancel, keyboard Escape, and destructive variant', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    function ControlledConfirm({ destructive = false }: { destructive?: boolean }) {
      const [open, setOpen] = React.useState(true);
      return (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Remove item"
          description="This action cannot be undone."
          onConfirm={onConfirm}
          destructive={destructive}
        />
      );
    }

    const { rerender } = render(<ControlledConfirm destructive />);
    expect(screen.getByRole('dialog', { name: 'Remove item' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    rerender(<ControlledConfirm key="second" />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    rerender(<ControlledConfirm key="third" />);
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('prevents async ConfirmDialog double submission and resets pending state on rejection', async () => {
    const user = userEvent.setup();
    let resolveConfirm!: () => void;
    const asyncConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        }),
    );

    function AsyncConfirmHarness() {
      const [open, setOpen] = React.useState(true);
      return (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Deploy release"
          onConfirm={asyncConfirm}
        />
      );
    }

    render(<AsyncConfirmHarness />);
    const confirmBtn = screen.getByRole('button', { name: 'Confirm' });

    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(asyncConfirm).toHaveBeenCalledTimes(1);
    expect(confirmBtn).toBeDisabled();
    expect(confirmBtn).toHaveAttribute('aria-busy', 'true');

    await act(async () => {
      resolveConfirm();
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Deploy release' })).not.toBeInTheDocument();
    });

    const onError = vi.fn();
    let shouldFail = true;
    const flakyConfirm = vi.fn(async () => {
      if (shouldFail) {
        throw new Error('Network timeout');
      }
    });

    function FlakyConfirmHarness() {
      const [open, setOpen] = React.useState(true);
      return (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Delete snapshot"
          onConfirm={flakyConfirm}
          onError={onError}
        />
      );
    }

    render(<FlakyConfirmHarness />);
    const retryBtn = screen.getByRole('button', { name: 'Confirm' });
    await user.click(retryBtn);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledTimes(1);
      expect(retryBtn).toBeEnabled();
    });
    expect(screen.getByRole('dialog', { name: 'Delete snapshot' })).toBeInTheDocument();

    shouldFail = false;
    await user.click(retryBtn);
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Delete snapshot' })).not.toBeInTheDocument();
    });
    expect(flakyConfirm).toHaveBeenCalledTimes(2);
  });

  it('opens Tooltip on focus and closes on Escape without axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button>More info</Button>
          </TooltipTrigger>
          <TooltipContent>Helpful explanation</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );

    await user.tab();
    expect(screen.getByRole('button', { name: 'More info' })).toHaveFocus();
    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toHaveTextContent('Helpful explanation');
    });
    expect(await axe(container)).toHaveNoViolations();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  it('displays status and alert toasts, supports keyboard close, Escape dismiss, and throws outside provider', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider duration={60000}>
        <ToastHarness />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Show status toast' }));
    const statusToasts = await screen.findAllByRole('status');
    expect(statusToasts.some((el) => el.textContent?.includes('Saved'))).toBe(true);
    expect(await axe(document.body)).toHaveNoViolations();

    const closeButton = screen.getByRole('button', { name: 'Close notification' });
    closeButton.focus();
    expect(closeButton).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(screen.queryAllByRole('status')).toHaveLength(0);
    });

    await user.click(screen.getByRole('button', { name: 'Show error toast' }));
    const alertToast = await screen.findByRole('alert');
    expect(alertToast).toHaveTextContent('Delete failed');
    expect(await axe(document.body)).toHaveNoViolations();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Show status toast' }));
    await screen.findAllByRole('status');
    await user.click(screen.getByRole('button', { name: 'Dismiss all' }));
    await waitFor(() => {
      expect(screen.queryAllByRole('status')).toHaveLength(0);
    });

    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<InvalidToastConsumer />)).toThrow(
      'useToast must be used within a ToastProvider',
    );
    spy.mockRestore();
  });

  it('bounds concurrent toast notifications to maxToasts', async () => {
    const user = userEvent.setup();

    function BoundedHarness() {
      const { toast } = useToast();
      const [count, setCount] = React.useState(0);
      return (
        <div>
          <Button
            onClick={() => {
              const next = count + 1;
              setCount(next);
              toast({ title: `Notice ${next}` });
            }}
          >
            Add notice
          </Button>
          <Toaster />
        </div>
      );
    }

    render(
      <ToastProvider duration={60000} maxToasts={2}>
        <BoundedHarness />
      </ToastProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Add notice' });
    await user.click(trigger);
    await user.click(trigger);
    await user.click(trigger);

    expect(screen.getAllByRole('button', { name: 'Close notification' })).toHaveLength(2);
    expect(screen.queryByText('Notice 1')).not.toBeInTheDocument();
    expect(screen.getByText('Notice 2')).toBeInTheDocument();
    expect(screen.getByText('Notice 3')).toBeInTheDocument();
  });

  it('wires standalone Toast open, duration auto-dismiss, and ToastClose onOpenChange', async () => {
    vi.useFakeTimers();
    try {
      const onOpenChange = vi.fn();
      const onAction = vi.fn();

      const { rerender } = render(
        <Toast open={false} onOpenChange={onOpenChange}>
          <ToastTitle>Hidden toast</ToastTitle>
        </Toast>,
      );
      expect(screen.queryByRole('status')).not.toBeInTheDocument();

      rerender(
        <Toast open duration={1000} onOpenChange={onOpenChange}>
          <div>
            <ToastTitle>Standalone notice</ToastTitle>
            <ToastDescription>Auto dismisses soon</ToastDescription>
          </div>
          <ToastAction altText="Retry sync" onClick={onAction}>
            Retry
          </ToastAction>
          <ToastClose />
        </Toast>,
      );

      expect(screen.getByRole('status')).toHaveTextContent('Standalone notice');
      expect(screen.getByText('Auto dismisses soon')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Retry sync' }));
      expect(onAction).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: 'Close notification' }));
      expect(onOpenChange).toHaveBeenCalledWith(false);

      onOpenChange.mockClear();
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(onOpenChange).toHaveBeenCalledWith(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
