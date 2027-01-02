// SPDX-License-Identifier: MIT
'use client';

import { Toggle as BaseToggle } from '@base-ui/react/toggle';
import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Option descriptor for an individual segment in SegmentedControl. */
export interface SegmentedControlItem {
  /** Unique string value identifying this segment. */
  value: string;
  /** Visible content rendered inside the segment button. */
  label: React.ReactNode;
  /** Optional decorative leading icon rendered before the label. */
  icon?: React.ReactNode;
  /** Disables selecting this segment when true. */
  disabled?: boolean;
  /** Optional explicit accessible label for icon-only or terse segments. */
  ariaLabel?: string;
}

/** Props for the single-selection SegmentedControl built on Base UI ToggleGroup. */
export interface SegmentedControlProps {
  /** Ordered list of segments displayed in the control. */
  items: readonly SegmentedControlItem[];
  /** Controlled active segment value. */
  value?: string;
  /** Initial active segment value when uncontrolled. */
  defaultValue?: string;
  /** Callback invoked when the active segment changes. */
  onValueChange?: (value: string) => void;
  /** Disables all segments in the group when true. */
  disabled?: boolean;
  /** Accessible name applied to the segmented control group container. */
  'aria-label'?: string;
  /** Additional CSS classes merged onto the segmented control container. */
  className?: string;
}

/** Accessible mutually-exclusive segmented button group preserving an active selection. */
export const SegmentedControl = React.forwardRef<HTMLDivElement, SegmentedControlProps>(
  function SegmentedControl(
    { items, value, defaultValue, onValueChange, disabled, 'aria-label': ariaLabel, className },
    ref,
  ) {
    const controlledValue = React.useMemo(
      () => (value !== undefined ? [value] : undefined),
      [value],
    );
    const initialDefaultValue = React.useMemo(
      () => (defaultValue !== undefined ? [defaultValue] : undefined),
      [defaultValue],
    );

    return (
      <BaseToggleGroup<string>
        ref={ref}
        multiple={false}
        value={controlledValue}
        defaultValue={initialDefaultValue}
        onValueChange={(nextValues, eventDetails) => {
          const next = nextValues[0];
          if (next === undefined) {
            eventDetails.cancel();
            return;
          }
          onValueChange?.(next);
        }}
        disabled={disabled}
        {...(ariaLabel !== undefined ? { 'aria-label': ariaLabel } : {})}
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-line bg-panel-2 p-1',
          className,
        )}
      >
        {items.map((item) => (
          <BaseToggle<string>
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            {...(item.ariaLabel !== undefined ? { 'aria-label': item.ariaLabel } : {})}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-sm font-medium whitespace-nowrap text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[pressed]:bg-panel data-[pressed]:text-fg data-[pressed]:shadow-xs"
          >
            {item.icon ? (
              <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
          </BaseToggle>
        ))}
      </BaseToggleGroup>
    );
  },
);
SegmentedControl.displayName = 'SegmentedControl';
