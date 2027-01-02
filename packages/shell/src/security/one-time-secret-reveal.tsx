'use client';
// SPDX-License-Identifier: MIT

import { useTimeout } from '@hopeui/hooks';
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Code,
  CopyButton,
  Label,
  Text,
  cn,
  useHope,
} from '@hopeui/ui';
import { Eye, EyeOff } from 'lucide-react';
import * as React from 'react';

const MASKED_SECRET_BULLETS =
  '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022';

/** Props for the zero-persistence {@link OneTimeSecretReveal} component. */
export interface OneTimeSecretRevealProps {
  /** One-time secret string held in memory, or `null` once cleared or unavailable. */
  secret: string | null;
  /** Optional label displayed above the secret field. */
  label?: React.ReactNode;
  /** Optional warning copy overriding `messages.security.oneTimeSecretWarning`. */
  warningText?: string;
  /** Fallback text displayed when `secret` is `null`; defaults to `messages.security.secretUnavailable`. */
  emptyMessage?: string;
  /** Optional delay in milliseconds after which a revealed secret re-masks automatically. */
  autoHideMs?: number | null;
  /** Controlled acknowledgment checkbox state. */
  acknowledged?: boolean;
  /** Callback invoked when the user toggles the saved-secret acknowledgment checkbox. */
  onAcknowledge?: (acknowledged: boolean) => void;
  /** Optional callback invoked after the secret is copied to the clipboard. */
  onCopied?: () => void;
  /** Additional CSS classes merged onto the outer container. */
  className?: string;
}

/**
 * One-time credential reveal surface that keeps secrets strictly in memory (never touching
 * Web Storage or URL state), masks by default, provides clipboard copy and save acknowledgment,
 * and clears local reveal/acknowledgment state on unmount.
 */
export function OneTimeSecretReveal({
  secret,
  label,
  warningText,
  emptyMessage,
  autoHideMs = null,
  acknowledged,
  onAcknowledge,
  onCopied,
  className,
}: OneTimeSecretRevealProps) {
  const { messages } = useHope();
  const ackId = React.useId();
  const [revealed, setRevealed] = React.useState(false);
  const [copiedNoticeSeq, setCopiedNoticeSeq] = React.useState(0);
  const copiedNotice = copiedNoticeSeq > 0;
  const isControlledAck = acknowledged !== undefined;
  const [internalAck, setInternalAck] = React.useState(false);
  const isAcknowledged = isControlledAck ? acknowledged : internalAck;

  const setIsAcknowledged = (next: boolean) => {
    if (!isControlledAck) {
      setInternalAck(next);
    }
    onAcknowledge?.(next);
  };

  useTimeout(
    () => {
      setRevealed(false);
    },
    revealed && autoHideMs !== null && autoHideMs > 0 ? autoHideMs : null,
  );

  React.useEffect(() => {
    if (copiedNoticeSeq === 0) {
      return undefined;
    }
    const timer = globalThis.setTimeout(() => {
      setCopiedNoticeSeq(0);
    }, 2000);
    return () => {
      globalThis.clearTimeout(timer);
    };
  }, [copiedNoticeSeq]);

  const [prevSecret, setPrevSecret] = React.useState(secret);
  if (prevSecret !== secret) {
    setPrevSecret(secret);
    setRevealed(false);
    setCopiedNoticeSeq(0);
    setInternalAck(false);
  }

  React.useEffect(() => {
    return () => {
      setRevealed(false);
      setCopiedNoticeSeq(0);
      setInternalAck(false);
    };
  }, []);

  const resolvedEmptyMessage = emptyMessage ?? messages.security.secretUnavailable;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md border border-line bg-panel p-4 text-fg',
        className,
      )}
    >
      <Alert variant="warning">
        <AlertDescription>{warningText ?? messages.security.oneTimeSecretWarning}</AlertDescription>
      </Alert>

      {label ? <div className="text-sm font-medium text-fg">{label}</div> : null}

      {secret === null ? (
        <div
          role="status"
          className="rounded-sm border border-line bg-panel-2 px-3 py-2 text-sm text-fg-muted"
        >
          <Text as="span" tone="muted" size="sm">
            {resolvedEmptyMessage}
          </Text>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-sm border border-line bg-panel-2 px-3 py-2">
            <Code className="min-w-0 flex-1 break-all border-0 bg-transparent px-0 py-0 text-sm">
              {revealed ? (
                secret
              ) : (
                <>
                  <span className="sr-only">{messages.security.maskedValueLabel}</span>
                  <span aria-hidden="true">{MASKED_SECRET_BULLETS}</span>
                </>
              )}
            </Code>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={revealed}
                onClick={() => setRevealed((prev) => !prev)}
                className="gap-1.5"
              >
                {revealed ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {revealed ? messages.security.hideSecret : messages.security.revealSecret}
                </span>
              </Button>
              <CopyButton
                value={secret}
                size="sm"
                onCopied={() => {
                  setCopiedNoticeSeq((seq) => seq + 1);
                  onCopied?.();
                }}
              />
            </div>
          </div>

          <span role="status" aria-live="polite" className="sr-only">
            {copiedNotice ? messages.security.secretCopied : ''}
          </span>

          <div className="flex items-center gap-2 pt-1">
            <Checkbox
              id={ackId}
              checked={isAcknowledged}
              onCheckedChange={(checked) => setIsAcknowledged(Boolean(checked))}
            />
            <Label htmlFor={ackId} className="cursor-pointer text-sm font-normal text-fg">
              {messages.security.acknowledgeSaved}
            </Label>
          </div>
        </>
      )}
    </div>
  );
}
OneTimeSecretReveal.displayName = 'OneTimeSecretReveal';
