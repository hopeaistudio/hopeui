// SPDX-License-Identifier: MIT
'use client';

import { Globe } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select.js';

/** Single selectable locale entry rendered by {@link LocaleSwitcher}. */
export interface LocaleOption {
  code: string;
  label: string;
}

/** Props for the {@link LocaleSwitcher} language selector control. */
export interface LocaleSwitcherProps {
  locales: readonly LocaleOption[];
  value?: string;
  onValueChange: (code: string) => void;
  ariaLabel?: string;
  className?: string;
}

/** Accessible locale dropdown wired to HopeProvider defaults and Select primitives. */
export function LocaleSwitcher({
  locales,
  value,
  onValueChange,
  ariaLabel,
  className,
}: LocaleSwitcherProps) {
  const { locale, messages } = useHope();
  const resolvedValue = value ?? locale;
  const resolvedAriaLabel = ariaLabel ?? messages.localeSwitcher.label;
  const selectItems = React.useMemo(
    () => locales.map((option) => ({ value: option.code, label: option.label })),
    [locales],
  );

  return (
    <Select value={resolvedValue} onValueChange={onValueChange} items={selectItems}>
      <SelectTrigger
        aria-label={resolvedAriaLabel}
        className={cn('w-auto min-w-32 gap-2', className)}
      >
        <Globe className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
        <SelectValue placeholder={resolvedAriaLabel} />
      </SelectTrigger>
      <SelectContent>
        {locales.map((option) => (
          <SelectItem key={option.code} value={option.code}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
