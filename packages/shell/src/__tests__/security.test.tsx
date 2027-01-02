// SPDX-License-Identifier: MIT

import * as React from 'react';
import { isHopeUIError } from '@hopeui/core';
import { zhCN } from '@hopeui/locales';
import { Button, HopeProvider } from '@hopeui/ui';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  AsyncOperationProgress,
  MaskedText,
  NameConfirmDialog,
  OneTimeSecretReveal,
  SecurityBanner,
  StepUpAuthDialog,
  WatermarkOverlay,
  assertSameOriginActionUrl,
} from '../entries/security.js';

describe('@hopeui/shell/security components', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('assertSameOriginActionUrl', () => {
    it('accepts safe relative paths and same-origin absolute URLs', () => {
      expect(assertSameOriginActionUrl('/api/auth/step-up')).toBe('/api/auth/step-up');
      expect(assertSameOriginActionUrl('verify?step=2', 'https://app.example.com')).toBe(
        'verify?step=2',
      );
      expect(
        assertSameOriginActionUrl('https://app.example.com/api/step-up', 'https://app.example.com'),
      ).toBe('https://app.example.com/api/step-up');
    });

    it.each([
      ['empty string', ''],
      ['whitespace only', '   '],
      ['protocol-relative', '//evil.example/steal'],
      ['javascript scheme', 'javascript:alert(1)'],
      ['uppercase javascript', 'JAVASCRIPT:alert(1)'],
      ['data scheme', 'data:text/html,<script>alert(1)</script>'],
      ['vbscript scheme', 'vbscript:msgbox(1)'],
      ['file scheme', 'file:///etc/passwd'],
      ['blob scheme', 'blob:https://app.example.com/abc'],
      ['control character', '/api/verify\nheader'],
      ['backslash bypass', '/\\evil.example/verify'],
      ['cross-origin URL', 'https://evil.example/verify'],
    ])('rejects %s with HUI-SHELL-AUTH-001', (_label, url) => {
      let caught: unknown;
      try {
        assertSameOriginActionUrl(url, 'https://app.example.com');
      } catch (error) {
        caught = error;
      }
      expect(isHopeUIError(caught, 'HUI-SHELL-AUTH-001')).toBe(true);
    });

    it('rejects non-string input and explicit schemes when no origin is available', () => {
      let caughtNonString: unknown;
      try {
        assertSameOriginActionUrl(null as unknown as string, 'https://app.example.com');
      } catch (error) {
        caughtNonString = error;
      }
      expect(isHopeUIError(caughtNonString, 'HUI-SHELL-AUTH-001')).toBe(true);

      const originalWindow = globalThis.window;
      // Simulate SSR environment without window
      vi.stubGlobal('window', undefined);
      try {
        expect(assertSameOriginActionUrl('/api/auth/verify')).toBe('/api/auth/verify');
        let caughtSsr: unknown;
        try {
          assertSameOriginActionUrl('https://app.example.com/api/verify');
        } catch (error) {
          caughtSsr = error;
        }
        expect(isHopeUIError(caughtSsr, 'HUI-SHELL-AUTH-001')).toBe(true);
      } finally {
        vi.stubGlobal('window', originalWindow);
      }
    });
  });

  describe('NameConfirmDialog', () => {
    it('throws HUI-SHELL-CONFIRM-001 on empty or whitespace expectedName', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      expect(() => {
        render(
          <NameConfirmDialog
            open
            onOpenChange={vi.fn()}
            expectedName=""
            title="Delete cluster"
            onConfirm={vi.fn()}
          />,
        );
      }).toThrow(/HUI-SHELL-CONFIRM-001/);

      expect(() => {
        render(
          <NameConfirmDialog
            open
            onOpenChange={vi.fn()}
            expectedName="   "
            title="Delete cluster"
            onConfirm={vi.fn()}
          />,
        );
      }).toThrow(/HUI-SHELL-CONFIRM-001/);

      consoleErrorSpy.mockRestore();
    });

    it('requires strict === match without trimming, clears on close, handles errors, and passes axe', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      const onConfirm = vi.fn().mockResolvedValue(undefined);

      const { rerender } = render(
        <NameConfirmDialog
          open
          onOpenChange={onOpenChange}
          expectedName="prod-cluster"
          title="Delete production cluster"
          description="This action permanently deletes all snapshots."
          onConfirm={onConfirm}
        />,
      );

      const dialog = await screen.findByRole('dialog');
      expect(await axe(dialog)).toHaveNoViolations();

      const input = screen.getByLabelText('Type prod-cluster to confirm');
      const confirmButton = screen.getByRole('button', { name: 'Confirm' });
      expect(confirmButton).toBeDisabled();

      // Leading/trailing whitespace MUST NOT match
      await user.type(input, ' prod-cluster ');
      expect(confirmButton).toBeDisabled();
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Entered value does not match prod-cluster.',
      );

      // Exact match unlocks confirmation
      await user.clear(input);
      await user.type(input, 'prod-cluster');
      expect(confirmButton).toBeEnabled();
      await user.click(confirmButton);

      await waitFor(() => {
        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });

      // Reopen after close starts with cleared input
      rerender(
        <NameConfirmDialog
          open={false}
          onOpenChange={onOpenChange}
          expectedName="prod-cluster"
          title="Delete production cluster"
          onConfirm={onConfirm}
        />,
      );
      rerender(
        <NameConfirmDialog
          open
          onOpenChange={onOpenChange}
          expectedName="prod-cluster"
          title="Delete production cluster"
          onConfirm={onConfirm}
        />,
      );
      expect(screen.getByLabelText('Type prod-cluster to confirm')).toHaveValue('');
    });

    it('blocks Escape dismissal while async onConfirm is in flight', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      let resolveConfirm!: () => void;
      const onConfirm = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveConfirm = resolve;
          }),
      );

      render(
        <NameConfirmDialog
          open
          onOpenChange={onOpenChange}
          expectedName="prod-db"
          title="Delete DB"
          onConfirm={onConfirm}
        />,
      );

      await user.type(screen.getByLabelText('Type prod-db to confirm'), 'prod-db');
      await user.click(screen.getByRole('button', { name: 'Confirm' }));
      await user.keyboard('{Escape}');
      expect(onOpenChange).not.toHaveBeenCalledWith(false);

      await act(async () => {
        resolveConfirm();
      });
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe('OneTimeSecretReveal', () => {
    it('never writes to Web Storage or URL, supports reveal/copy/acknowledge/null state, and passes axe', async () => {
      const user = userEvent.setup();
      const localSetSpy = vi.spyOn(Storage.prototype, 'setItem');
      const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
      const onAcknowledge = vi.fn();
      const onCopied = vi.fn();
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      const secret = 'sk_live_one_time_987654321';
      const { container, rerender, unmount } = render(
        <OneTimeSecretReveal
          secret={secret}
          label="Client Secret"
          onAcknowledge={onAcknowledge}
          onCopied={onCopied}
        />,
      );

      expect(screen.queryByText(secret)).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      await user.click(screen.getByRole('button', { name: 'Reveal secret' }));
      expect(screen.getByText(secret)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Copy' }));
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(secret);
        expect(onCopied).toHaveBeenCalledTimes(1);
      });

      await user.click(screen.getByRole('checkbox', { name: /stored this secret/i }));
      expect(onAcknowledge).toHaveBeenCalledWith(true);

      expect(localSetSpy).not.toHaveBeenCalled();
      expect(replaceStateSpy).not.toHaveBeenCalled();
      expect(window.location.href).not.toContain(secret);

      rerender(<OneTimeSecretReveal secret={null} label="Client Secret" />);
      expect(screen.getByText('This secret is no longer available.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reveal secret' })).not.toBeInTheDocument();
      unmount();
    });

    it('resets revealed, copiedNotice, and uncontrolled acknowledgment when secret rotates, avoids aria-label on code, and localizes unavailable state', async () => {
      const user = userEvent.setup();
      const { container, rerender } = render(
        <HopeProvider locale="zh-CN" messages={zhCN}>
          <OneTimeSecretReveal secret="sk_secret_one" label="API Secret" />
        </HopeProvider>,
      );

      // Masked <code> does not carry aria-label (ARIA 1.2)
      const codeEl = container.querySelector('code');
      expect(codeEl).not.toBeNull();
      expect(codeEl).not.toHaveAttribute('aria-label');

      await user.click(screen.getByRole('button', { name: zhCN.security.revealSecret }));
      expect(screen.getByText('sk_secret_one')).toBeInTheDocument();
      const ackBox = screen.getByRole('checkbox');
      await user.click(ackBox);
      expect(ackBox).toHaveAttribute('aria-checked', 'true');

      // Rotate to a new secret -> revealed & acknowledgment reset
      rerender(
        <HopeProvider locale="zh-CN" messages={zhCN}>
          <OneTimeSecretReveal secret="sk_secret_two" label="API Secret" />
        </HopeProvider>,
      );
      expect(screen.queryByText('sk_secret_two')).not.toBeInTheDocument();
      expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');

      // Null secret uses localized security.secretUnavailable
      rerender(
        <HopeProvider locale="zh-CN" messages={zhCN}>
          <OneTimeSecretReveal secret={null} label="API Secret" />
        </HopeProvider>,
      );
      expect(screen.getByText(zhCN.security.secretUnavailable)).toBeInTheDocument();
    });
  });

  describe('StepUpAuthDialog', () => {
    it('throws HUI-SHELL-AUTH-001 when verifyUrl is cross-origin or dangerous', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      expect(() => {
        render(
          <StepUpAuthDialog
            open
            onOpenChange={vi.fn()}
            verifyUrl="https://evil.example/step-up"
            onVerify={vi.fn()}
          />,
        );
      }).toThrow(/HUI-SHELL-AUTH-001/);

      expect(() => {
        render(
          <StepUpAuthDialog
            open
            onOpenChange={vi.fn()}
            verifyUrl="javascript:alert(1)"
            onVerify={vi.fn()}
          />,
        );
      }).toThrow(/HUI-SHELL-AUTH-001/);

      consoleErrorSpy.mockRestore();
    });

    it('supports method switching, verification errors, success close, credential clearing, and passes axe', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      const onVerify = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);

      render(
        <StepUpAuthDialog
          open
          onOpenChange={onOpenChange}
          verifyUrl="/api/auth/step-up"
          onVerify={onVerify}
        />,
      );

      const dialog = await screen.findByRole('dialog');
      expect(await axe(dialog)).toHaveNoViolations();

      // Switch to password mode
      await user.click(screen.getByRole('button', { name: 'Use password instead' }));
      const passwordInput = screen.getByLabelText('Password');
      await user.type(passwordInput, 'wrong-pass');
      await user.click(screen.getByRole('button', { name: 'Verify' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Verification failed. Check your credentials and try again.',
        );
      });

      // Retry with valid password succeeds and closes dialog
      await user.clear(passwordInput);
      await user.type(passwordInput, 'correct-pass');
      await user.click(screen.getByRole('button', { name: 'Verify' }));

      await waitFor(() => {
        expect(onVerify).toHaveBeenLastCalledWith({
          method: 'password',
          password: 'correct-pass',
          verifyUrl: '/api/auth/step-up',
        });
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it('submits OTP code in otp mode and handles rejected verification', async () => {
      const user = userEvent.setup();
      const onVerify = vi.fn().mockRejectedValueOnce(new Error('Invalid OTP token'));

      render(
        <StepUpAuthDialog
          open
          onOpenChange={vi.fn()}
          methods={['otp', 'password']}
          otpLength={4}
          onVerify={onVerify}
        />,
      );

      const firstSlot = screen.getByRole('textbox', { name: 'Verification code' });
      await user.click(firstSlot);
      await user.paste('1234');
      await user.click(screen.getByRole('button', { name: 'Verify' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Invalid OTP token');
      });
    });

    it('renders absolute verifyUrl safely during SSR, localizes passwordLabel, and blocks Escape while submitting', async () => {
      const user = userEvent.setup();
      const originalWindow = globalThis.window;
      vi.stubGlobal('window', undefined);
      try {
        expect(() =>
          renderToString(
            <StepUpAuthDialog
              open
              onOpenChange={() => undefined}
              verifyUrl="https://app.example.com/api/step-up"
              onVerify={() => true}
            />,
          ),
        ).not.toThrow();
      } finally {
        vi.stubGlobal('window', originalWindow);
      }

      const onOpenChange = vi.fn();
      let resolveVerify!: (ok: boolean) => void;
      const onVerify = vi.fn(
        () =>
          new Promise<boolean>((resolve) => {
            resolveVerify = resolve;
          }),
      );

      render(
        <HopeProvider locale="zh-CN" messages={zhCN}>
          <StepUpAuthDialog
            open
            onOpenChange={onOpenChange}
            methods={['password']}
            verifyUrl="/api/auth/step-up"
            onVerify={onVerify}
          />
        </HopeProvider>,
      );

      const pwdInput = screen.getByLabelText(zhCN.security.passwordLabel);
      await user.type(pwdInput, 'hunter2');
      await user.click(screen.getByRole('button', { name: zhCN.security.verify }));
      await user.keyboard('{Escape}');
      expect(onOpenChange).not.toHaveBeenCalledWith(false);

      await act(async () => {
        resolveVerify(true);
      });
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe('MaskedText', () => {
    it('masks middle characters, auto-remasks after autoMaskMs, handles short values, and passes axe', async () => {
      const { container } = render(
        <MaskedText value="sk-live-1234567890" autoMaskMs={5000} copyable />,
      );

      expect(screen.getByText('sk-l\u2022\u2022\u2022\u20227890')).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      vi.useFakeTimers();
      fireEvent.click(screen.getByRole('button', { name: 'Reveal sensitive value' }));
      expect(screen.getByText('sk-live-1234567890')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByText('sk-l\u2022\u2022\u2022\u20227890')).toBeInTheDocument();
      vi.useRealTimers();

      // Short string fully masked and <code> carries no aria-label (ARIA 1.2)
      const { container: shortContainer } = render(<MaskedText value="abc" revealable={false} />);
      expect(screen.getByText('\u2022\u2022\u2022\u2022')).toBeInTheDocument();
      expect(shortContainer.querySelector('code')).not.toHaveAttribute('aria-label');
    });
  });

  describe('AsyncOperationProgress', () => {
    it('renders all 5 states with polite live status vs failed alert, cancel/retry actions, and passes axe', async () => {
      const user = userEvent.setup();
      const onCancel = vi.fn();
      const onRetry = vi.fn();

      const { container, rerender } = render(
        <AsyncOperationProgress
          status="pending"
          title="Export Audit Bundle"
          message="Waiting for worker slot."
        />,
      );
      expect(screen.getByText('Queued')).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      rerender(
        <AsyncOperationProgress
          status="running"
          title="Export Audit Bundle"
          progress={45}
          onCancel={onCancel}
          steps={[
            { id: 's1', label: 'Collect events', status: 'succeeded' },
            { id: 's2', label: 'Encrypt archive', status: 'running' },
          ]}
        />,
      );
      expect(screen.getAllByText('In progress').length).toBeGreaterThanOrEqual(1);
      await user.click(screen.getByRole('button', { name: 'Cancel operation' }));
      expect(onCancel).toHaveBeenCalledTimes(1);

      rerender(
        <AsyncOperationProgress
          status="failed"
          title="Export Audit Bundle"
          message="Storage timeout."
          onRetry={onRetry}
        />,
      );
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetry).toHaveBeenCalledTimes(1);

      rerender(<AsyncOperationProgress status="succeeded" title="Export Audit Bundle" />);
      expect(screen.getByText('Completed')).toBeInTheDocument();

      rerender(<AsyncOperationProgress status="cancelled" title="Export Audit Bundle" />);
      expect(screen.getByText('Operation cancelled')).toBeInTheDocument();
    });
  });

  describe('SecurityBanner', () => {
    it('forces non-dismissible role="alert" on critical level and allows dismissing info/warning', async () => {
      const user = userEvent.setup();
      const onDismiss = vi.fn();

      const { container, rerender, unmount } = render(
        <SecurityBanner
          level="critical"
          title="Key compromise detected"
          description="Rotate credentials immediately."
          dismissible
          onDismiss={onDismiss}
          action={
            <Button type="button" size="sm">
              Rotate now
            </Button>
          }
        />,
      );

      expect(screen.getByRole('alert', { name: 'Security notice' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      rerender(
        <SecurityBanner
          level="warning"
          title="MFA deadline approaching"
          dismissible
          onDismiss={onDismiss}
        />,
      );
      expect(screen.getByRole('alert')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Dismiss' }));
      expect(onDismiss).toHaveBeenCalledTimes(1);
      unmount();

      render(<SecurityBanner level="info" title="Audit trail enabled" />);
      expect(screen.getByRole('status')).toBeInTheDocument();
    });
  });

  describe('WatermarkOverlay', () => {
    it('renders pure inline SVG pattern without data URIs or canvas and passes axe', async () => {
      const { container } = render(
        <WatermarkOverlay text={['CONFIDENTIAL', 'alice@example.com']} opacity={0.1} rotate={-20}>
          <section>
            <h1>Sensitive Financial Report</h1>
            <p>Quarterly figures</p>
          </section>
        </WatermarkOverlay>,
      );

      const svg = container.querySelector('svg[data-watermark-overlay="true"]');
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('opacity', '0.1');
      expect(svg).not.toHaveAttribute('style');
      const pattern = svg?.querySelector('pattern');
      expect(pattern?.id).toBeTruthy();
      const rect = svg?.querySelector('rect');
      expect(rect?.getAttribute('fill')).toBe(`url(#${pattern?.id})`);
      expect(container.querySelector('canvas')).toBeNull();
      expect(container.innerHTML).not.toContain('data:image/svg+xml');
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe('Security Dialog & Secret Reveal State Resets', () => {
    it('resets OneTimeSecretReveal copiedNotice after 2000ms so repeat copies re-announce', async () => {
      vi.useFakeTimers();
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      const { container } = render(<OneTimeSecretReveal secret="sk-repeat-copy" />);
      const copyBtn = screen.getByRole('button', { name: /Copy/i });
      const statusRegion = container.querySelector('span[role="status"][aria-live="polite"]');
      expect(statusRegion).not.toBeNull();

      await act(async () => {
        fireEvent.click(copyBtn);
        await Promise.resolve();
      });
      expect(statusRegion?.textContent).toMatch(/copied/i);

      // Repeat copy at t=1000ms restarts the 2000ms timer
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      await act(async () => {
        fireEvent.click(copyBtn);
        await Promise.resolve();
      });
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      expect(statusRegion?.textContent).toMatch(/copied/i);

      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(statusRegion?.textContent).toBe('');

      await act(async () => {
        fireEvent.click(copyBtn);
        await Promise.resolve();
      });
      expect(statusRegion?.textContent).toMatch(/copied/i);
    });

    it('resets StepUpAuthDialog activeMethod back to initialMethod when closed', async () => {
      const user = userEvent.setup();
      function StepUpHarness() {
        const [open, setOpen] = React.useState(true);
        return (
          <>
            <Button type="button" onClick={() => setOpen(true)}>
              Reopen StepUp
            </Button>
            <StepUpAuthDialog
              open={open}
              onOpenChange={setOpen}
              methods={['otp', 'password']}
              defaultMethod="otp"
              onVerify={() => true}
            />
          </>
        );
      }

      render(<StepUpHarness />);
      await user.click(screen.getByRole('button', { name: /Use password/i }));
      expect(screen.getByLabelText(/^Password$/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Cancel/i }));
      await user.click(screen.getByRole('button', { name: 'Reopen StepUp' }));
      expect(screen.getByRole('button', { name: /Use password/i })).toBeInTheDocument();
    });
  });
});
