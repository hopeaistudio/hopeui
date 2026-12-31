// SPDX-License-Identifier: MIT

'use client';

import { Columns3 } from 'lucide-react';
import * as React from 'react';
import { formatMessage } from '../../i18n/messages.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';
import type { ColumnState } from './table-columns.js';

/** Localizable label overrides for the ColumnChooser popover. */
export interface ColumnChooserLabels {
  buttonLabel: string;
  hiddenCount: (count: number) => string;
  ariaLabel: string;
  heading: string;
  resetLabel: string;
  mobileHint: string;
}

/** Props for the ColumnChooser visibility control. */
export interface ColumnChooserProps {
  state: ColumnState;
  className?: string;
  label?: string;
  labels?: Partial<ColumnChooserLabels>;
}

/** Interactive popover allowing users to toggle and reset table column visibility. */
export function ColumnChooser({ state, className, label, labels }: ColumnChooserProps) {
  const { messages } = useHope();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelId = React.useId();

  const providerDefaults: ColumnChooserLabels = {
    buttonLabel: messages.columnChooser.button,
    hiddenCount: (count) => formatMessage(messages.columnChooser.hiddenCount, { count }),
    ariaLabel: messages.columnChooser.ariaLabel,
    heading: messages.columnChooser.heading,
    resetLabel: messages.columnChooser.reset,
    mobileHint: messages.columnChooser.mobileHint,
  };

  const resolvedLabels: ColumnChooserLabels = {
    ...providerDefaults,
    ...labels,
    buttonLabel: label ?? labels?.buttonLabel ?? providerDefaults.buttonLabel,
  };

  React.useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={resolvedLabels.ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-line bg-panel px-3 text-xs font-medium text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Columns3 className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
        <span>{resolvedLabels.buttonLabel}</span>
        {state.hiddenCount > 0 ? (
          <span className="text-fg-muted">{resolvedLabels.hiddenCount(state.hiddenCount)}</span>
        ) : null}
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={resolvedLabels.heading}
          className="absolute right-0 z-40 mt-2 w-64 rounded-md border border-line bg-panel p-3 text-fg shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-2">
            <span className="text-xs font-semibold text-fg">{resolvedLabels.heading}</span>
            <button
              type="button"
              onClick={() => state.reset()}
              className="rounded-sm px-1.5 py-0.5 text-xs font-medium text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {resolvedLabels.resetLabel}
            </button>
          </div>
          <ul className="flex flex-col gap-1.5">
            {state.specs.map((spec) => {
              const checked = state.isVisible(spec.key);
              return (
                <li key={spec.key}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-sm px-1 py-1 text-sm text-fg hover:bg-panel-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={spec.locked}
                      onChange={() => state.toggle(spec.key)}
                      className="h-4 w-4 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <span className={spec.locked ? 'text-fg-muted' : undefined}>{spec.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {state.isMobile ? (
            <p className="mt-2 border-t border-line pt-2 text-xs text-fg-muted">
              {resolvedLabels.mobileHint}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
