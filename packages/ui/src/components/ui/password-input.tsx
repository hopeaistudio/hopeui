// SPDX-License-Identifier: MIT
'use client';

import { Eye, EyeOff } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';
import { Input } from './input.js';

/** Props for the PasswordInput field with optional visibility toggle button. */
export interface PasswordInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  /** Renders an accessible show/hide visibility toggle button when true. Defaults to true. */
  revealable?: boolean;
  /** Autocomplete hint forwarded to the underlying input. Defaults to current-password. */
  autoComplete?: string;
}

/** Accessible password text field wrapping Input with a localized reveal toggle. */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    { revealable = true, autoComplete = 'current-password', disabled, className, ...props },
    ref,
  ) {
    const { messages } = useHope();
    const [revealed, setRevealed] = React.useState(false);
    const isVisible = revealable && revealed;

    return (
      <div className={cn('relative flex w-full items-center', className)}>
        <Input
          ref={ref}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          disabled={disabled}
          className={cn(revealable && 'pr-10')}
          {...props}
        />
        {revealable ? (
          <button
            type="button"
            aria-pressed={revealed}
            aria-label={revealed ? messages.passwordInput.hide : messages.passwordInput.show}
            disabled={disabled}
            onClick={() => setRevealed((prev) => !prev)}
            className="absolute right-1 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
          >
            {revealed ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    );
  },
);
PasswordInput.displayName = 'PasswordInput';
