'use client';
// SPDX-License-Identifier: MIT

import { HopeUIError, getWindow } from '@hopeui/core';
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  Label,
  OTPInput,
  PasswordInput,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';
import { assertSameOriginActionUrl } from './url-guard.js';

/** Supported secondary authentication methods in {@link StepUpAuthDialog}. */
export type StepUpAuthMethod = 'otp' | 'password';

/** Credential payload passed to `onVerify` when the user submits {@link StepUpAuthDialog}. */
export type StepUpAuthPayload =
  | { method: 'otp'; code: string; verifyUrl?: string }
  | { method: 'password'; password: string; verifyUrl?: string };

/** Props for the step-up identity verification {@link StepUpAuthDialog}. */
export interface StepUpAuthDialogProps {
  /** Controlled open state of the dialog. */
  open: boolean;
  /** Callback invoked when the dialog opens or closes. */
  onOpenChange: (open: boolean) => void;
  /** Permitted verification methods. Defaults to `['otp', 'password']`. */
  methods?: readonly StepUpAuthMethod[];
  /** Initial active verification method. Defaults to the first method in `methods`. */
  defaultMethod?: StepUpAuthMethod;
  /** Number of OTP digits when `'otp'` method is active. Defaults to `6`. */
  otpLength?: number;
  /** Optional same-origin verification endpoint validated via {@link assertSameOriginActionUrl}. */
  verifyUrl?: string;
  /** Optional explicit origin used to validate absolute `verifyUrl` values during SSR. */
  baseOrigin?: string;
  /** Custom dialog title; defaults to `messages.security.stepUpTitle`. */
  title?: string;
  /** Custom dialog description; defaults to `messages.security.stepUpDescription`. */
  description?: string;
  /** Label for the password input field; defaults to `messages.security.passwordLabel`. */
  passwordLabel?: string;
  /** Async verification handler returning `false` or rejecting on credential failure. */
  onVerify: (payload: StepUpAuthPayload) => boolean | void | Promise<boolean | void>;
  /** Additional CSS classes merged onto the dialog content container. */
  className?: string;
}

function validateVerifyUrlRenderSafe(targetUrl: string, baseOrigin?: string): string {
  const effectiveOrigin = baseOrigin ?? getWindow()?.location?.origin;
  if (effectiveOrigin && effectiveOrigin !== 'null') {
    return assertSameOriginActionUrl(targetUrl, effectiveOrigin);
  }
  // During SSR without an explicit baseOrigin, validate syntactic/scheme safety immediately while
  // deferring absolute HTTP(S) same-origin comparison to browser hydration/submission.
  const trimmed = typeof targetUrl === 'string' ? targetUrl.trim() : '';
  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new HopeUIError('HUI-SHELL-AUTH-001', 'Malformed step-up authentication action URL.');
    }
    return assertSameOriginActionUrl(trimmed, parsed.origin);
  }
  return assertSameOriginActionUrl(targetUrl);
}

/**
 * Step-up authentication modal supporting 6-digit OTP and password verification modes,
 * strict same-origin `verifyUrl` enforcement (`HUI-SHELL-AUTH-001`), async re-entrancy locking,
 * localized error alerts, and immediate credential zeroing on close or unmount.
 */
export function StepUpAuthDialog({
  open,
  onOpenChange,
  methods = ['otp', 'password'],
  defaultMethod,
  otpLength = 6,
  verifyUrl,
  baseOrigin,
  title,
  description,
  passwordLabel,
  onVerify,
  className,
}: StepUpAuthDialogProps) {
  const safeVerifyUrl =
    verifyUrl !== undefined ? validateVerifyUrlRenderSafe(verifyUrl, baseOrigin) : undefined;

  const { messages } = useHope();
  const resolvedPasswordLabel = passwordLabel ?? messages.security.passwordLabel;
  const otpId = React.useId();
  const passwordId = React.useId();

  const availableMethods: readonly StepUpAuthMethod[] =
    methods.length > 0 ? methods : ['otp', 'password'];
  const initialMethod: StepUpAuthMethod =
    defaultMethod && availableMethods.includes(defaultMethod)
      ? defaultMethod
      : (availableMethods[0] ?? 'otp');

  const [activeMethod, setActiveMethod] = React.useState<StepUpAuthMethod>(initialMethod);
  const [otpCode, setOtpCode] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errorText, setErrorText] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const pendingRef = React.useRef(false);
  const mountedRef = React.useRef(true);

  const clearCredentials = React.useCallback(() => {
    setOtpCode('');
    setPassword('');
    setErrorText(null);
  }, []);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      setOtpCode('');
      setPassword('');
      setErrorText(null);
    };
  }, []);

  const [prevOpen, setPrevOpen] = React.useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setOtpCode('');
      setPassword('');
      setErrorText(null);
      setActiveMethod(initialMethod);
    }
  }

  const canSwitchMethod = availableMethods.includes('otp') && availableMethods.includes('password');
  const effectiveMethod: StepUpAuthMethod = availableMethods.includes(activeMethod)
    ? activeMethod
    : (availableMethods[0] ?? 'otp');

  const isSubmitDisabled =
    isSubmitting ||
    (effectiveMethod === 'otp' ? otpCode.length < otpLength : password.length === 0);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && (isSubmitting || pendingRef.current)) {
      return;
    }
    if (!nextOpen) {
      clearCredentials();
      setActiveMethod(initialMethod);
    }
    onOpenChange(nextOpen);
  };

  const handleToggleMethod = () => {
    clearCredentials();
    setActiveMethod(effectiveMethod === 'otp' ? 'password' : 'otp');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current || isSubmitDisabled) {
      return;
    }

    pendingRef.current = true;
    setIsSubmitting(true);
    setErrorText(null);

    try {
      const verifiedUrl =
        verifyUrl !== undefined ? assertSameOriginActionUrl(verifyUrl, baseOrigin) : safeVerifyUrl;
      const payload: StepUpAuthPayload =
        effectiveMethod === 'otp'
          ? { method: 'otp', code: otpCode, verifyUrl: verifiedUrl }
          : { method: 'password', password, verifyUrl: verifiedUrl };

      const result = await onVerify(payload);
      if (result === false) {
        if (mountedRef.current) {
          setErrorText(messages.security.verificationFailed);
        }
        return;
      }

      if (mountedRef.current) {
        clearCredentials();
        setActiveMethod(initialMethod);
      }
      onOpenChange(false);
    } catch (error) {
      if (mountedRef.current) {
        const message =
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : messages.security.verificationFailed;
        setErrorText(message);
      }
    } finally {
      pendingRef.current = false;
      if (mountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        title={title ?? messages.security.stepUpTitle}
        description={description ?? messages.security.stepUpDescription}
        className={className}
      >
        <form
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="flex flex-col gap-4"
        >
          {errorText ? (
            <Alert variant="destructive">
              <AlertDescription>{errorText}</AlertDescription>
            </Alert>
          ) : null}

          {effectiveMethod === 'otp' ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={otpId}>{messages.otpInput.label}</Label>
              <OTPInput
                id={otpId}
                length={otpLength}
                value={otpCode}
                onValueChange={setOtpCode}
                disabled={isSubmitting}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={passwordId}>{resolvedPasswordLabel}</Label>
              <PasswordInput
                id={passwordId}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                autoComplete="current-password"
              />
            </div>
          )}

          {canSwitchMethod ? (
            <div>
              <Button
                type="button"
                variant="link"
                size="sm"
                disabled={isSubmitting}
                onClick={handleToggleMethod}
                className="px-0"
              >
                {effectiveMethod === 'otp'
                  ? messages.security.usePassword
                  : messages.security.useOtp}
              </Button>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
            >
              {messages.common.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitDisabled} aria-busy={isSubmitting || undefined}>
              {isSubmitting ? messages.security.verifying : messages.security.verify}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
StepUpAuthDialog.displayName = 'StepUpAuthDialog';
