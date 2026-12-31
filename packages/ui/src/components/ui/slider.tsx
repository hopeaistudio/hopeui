// SPDX-License-Identifier: MIT
'use client';

import { Slider as BaseSlider } from '@base-ui/react/slider';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the single-thumb and range Slider control built on Base UI Slider. */
export interface SliderProps {
  /** Controlled numeric value or array of thumb values for range mode. */
  value?: number | readonly number[];
  /** Initial numeric value or array of thumb values when uncontrolled. */
  defaultValue?: number | readonly number[];
  /** Callback invoked when any thumb value changes. */
  onValueChange?: (value: number | number[]) => void;
  /** Minimum value on the slider scale. Defaults to 0. */
  min?: number;
  /** Maximum value on the slider scale. Defaults to 100. */
  max?: number;
  /** Step increment between selectable values. Defaults to 1. */
  step?: number;
  /** Disables pointer and keyboard interaction when true. */
  disabled?: boolean;
  /** Accessible name applied to slider thumbs when thumbLabels are not provided. */
  'aria-label'?: string;
  /** Element ID reference naming the slider control. */
  'aria-labelledby'?: string;
  /** Individual accessible names for each thumb in single or range mode. */
  thumbLabels?: readonly string[];
  /** Additional CSS classes merged onto the slider root element. */
  className?: string;
}

/** Accessible continuous and discrete range slider built on Base UI Slider. */
export const Slider = React.forwardRef<HTMLDivElement, SliderProps>(function Slider(
  {
    value,
    defaultValue,
    onValueChange,
    min = 0,
    max = 100,
    step = 1,
    disabled,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    thumbLabels,
    className,
  },
  ref,
) {
  const { messages } = useHope();
  const source = value ?? defaultValue;
  const thumbCount = Array.isArray(source) ? Math.max(1, source.length) : 1;

  return (
    <BaseSlider.Root
      ref={ref}
      value={value}
      defaultValue={defaultValue}
      onValueChange={
        onValueChange
          ? (nextValue) => {
              onValueChange(typeof nextValue === 'number' ? nextValue : [...nextValue]);
            }
          : undefined
      }
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      {...(ariaLabelledBy !== undefined ? { 'aria-labelledby': ariaLabelledBy } : {})}
      className={cn(
        'relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50',
        className,
      )}
    >
      <BaseSlider.Control className="relative flex w-full cursor-pointer items-center py-2 data-[disabled]:cursor-not-allowed">
        <BaseSlider.Track className="relative h-1.5 w-full grow rounded-full bg-panel-2">
          <BaseSlider.Indicator className="h-full rounded-full bg-primary" />
          {Array.from({ length: thumbCount }, (_, index) => {
            const explicitThumbLabel = thumbLabels?.[index] ?? ariaLabel;
            const resolvedThumbLabel =
              explicitThumbLabel ??
              (ariaLabelledBy === undefined ? messages.slider.label : undefined);
            return (
              <BaseSlider.Thumb
                key={index}
                index={index}
                {...(resolvedThumbLabel !== undefined ? { 'aria-label': resolvedThumbLabel } : {})}
                {...(ariaLabelledBy !== undefined && explicitThumbLabel === undefined
                  ? { 'aria-labelledby': ariaLabelledBy }
                  : {})}
                className="h-4 w-4 rounded-full border-2 border-primary bg-panel shadow-sm transition-colors focus-visible:outline-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-canvas data-[disabled]:pointer-events-none"
              />
            );
          })}
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
});
Slider.displayName = 'Slider';
