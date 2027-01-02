'use client';
// SPDX-License-Identifier: MIT

import { useTimeout } from '@hopeui/hooks';
import { Button, Code, CopyButton, cn, useHope } from '@hopeui/ui';
import { Eye, EyeOff } from 'lucide-react';
import * as React from 'react';

const DEFAULT_MASK_CHAR = '\u2022';
const DEFAULT_AUTO_MASK_MS = 15_000;

/** Props for the timed-reveal {@link MaskedText} security component. */
export interface MaskedTextProps {
  /** Sensitive string value masked by default. */
  value: string;
  /** Number of leading characters kept visible when masked. Defaults to `4`. */
  visiblePrefix?: number;
  /** Number of trailing characters kept visible when masked. Defaults to `4`. */
  visibleSuffix?: number;
  /** Repeating character used to obscure the middle segment. Defaults to bullet (`\u2022`). */
  maskChar?: string;
  /** Allows temporarily revealing the unmasked string when true. Defaults to `true`. */
  revealable?: boolean;
  /** Milliseconds before a revealed value automatically re-masks; pass `null` to disable. Defaults to `15000`. */
  autoMaskMs?: number | null;
  /** Displays a {@link CopyButton} alongside the value when true. Defaults to `false`. */
  copyable?: boolean;
  /** Accessible label for the masked value; defaults to `messages.security.maskedValueLabel`. */
  label?: string;
  /** Additional CSS classes merged onto the outer wrapper. */
  className?: string;
}

function maskSensitiveValue(
  value: string,
  visiblePrefix: number,
  visibleSuffix: number,
  maskChar: string,
): string {
  if (value.length === 0) {
    return '';
  }
  const safePrefix = Math.max(0, Math.floor(visiblePrefix));
  const safeSuffix = Math.max(0, Math.floor(visibleSuffix));
  const char = maskChar.length > 0 ? maskChar : DEFAULT_MASK_CHAR;
  if (value.length <= safePrefix + safeSuffix) {
    return char.repeat(Math.max(4, value.length));
  }
  const start = safePrefix > 0 ? value.slice(0, safePrefix) : '';
  const end = safeSuffix > 0 ? value.slice(value.length - safeSuffix) : '';
  return `${start}${char.repeat(4)}${end}`;
}

/**
 * Inline sensitive text display that obscures middle characters by default, supports optional
 * reveal toggling with automatic timed re-masking via `useTimeout`, and cleans up timers on unmount.
 */
export function MaskedText({
  value,
  visiblePrefix = 4,
  visibleSuffix = 4,
  maskChar = DEFAULT_MASK_CHAR,
  revealable = true,
  autoMaskMs = DEFAULT_AUTO_MASK_MS,
  copyable = false,
  label,
  className,
}: MaskedTextProps) {
  const { messages } = useHope();
  const [revealed, setRevealed] = React.useState(false);

  const effectiveDelay = revealed && autoMaskMs !== null && autoMaskMs > 0 ? autoMaskMs : null;

  useTimeout(() => {
    setRevealed(false);
  }, effectiveDelay);

  const masked = maskSensitiveValue(value, visiblePrefix, visibleSuffix, maskChar);
  const resolvedLabel = label ?? messages.security.maskedValueLabel;

  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <Code>
        {revealed ? (
          value
        ) : (
          <>
            <span className="sr-only">{resolvedLabel}</span>
            <span aria-hidden="true">{masked}</span>
          </>
        )}
      </Code>
      {revealable ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={revealed ? messages.security.hideValue : messages.security.revealValue}
          aria-pressed={revealed}
          onClick={() => setRevealed((prev) => !prev)}
          className="h-7 w-7 p-0"
        >
          {revealed ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </Button>
      ) : null}
      {copyable ? <CopyButton value={value} size="sm" /> : null}
    </span>
  );
}
MaskedText.displayName = 'MaskedText';
