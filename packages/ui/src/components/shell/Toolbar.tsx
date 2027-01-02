// SPDX-License-Identifier: MIT

'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Horizontal toolbar container aligning filters and action controls. */
export const Toolbar = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function Toolbar({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn('flex flex-wrap items-center justify-between gap-3', className)}
        {...props}
      />
    );
  },
);
Toolbar.displayName = 'Toolbar';

/** Flex-wrapped group for filter controls inside a Toolbar. */
export const FilterBar = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function FilterBar({ className, ...props }, ref) {
    return (
      <div ref={ref} className={cn('flex flex-wrap items-center gap-2', className)} {...props} />
    );
  },
);
FilterBar.displayName = 'FilterBar';

/** Props for the keyboard-navigable TabBar component. */
export interface TabBarProps {
  tabs: ReadonlyArray<readonly [string, string]>;
  active: string;
  onSelect: (key: string) => void;
  className?: string;
  ariaLabel?: string;
}

/** Accessible tablist bar supporting Left/Right/Home/End keyboard navigation. */
export function TabBar({ tabs, active, onSelect, className, ariaLabel }: TabBarProps) {
  const { messages } = useHope();
  const resolvedAriaLabel = ariaLabel ?? messages.tabBar.label;
  const buttonRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabs[nextIndex];
      if (targetTab) {
        onSelect(targetTab[0]);
        buttonRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div
      role="tablist"
      aria-label={resolvedAriaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-md border border-line bg-panel-2 p-1',
        className,
      )}
    >
      {tabs.map(([key, label], index) => {
        const selected = key === active;
        return (
          <button
            key={key}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(key)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'rounded-sm px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              selected ? 'bg-panel text-fg shadow-xs' : 'text-fg-muted hover:text-fg',
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
