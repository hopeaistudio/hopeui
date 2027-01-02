// SPDX-License-Identifier: MIT
'use client';

import { Slider as BaseSlider } from '@base-ui/react/slider';
import { useIsomorphicLayoutEffect } from '@hopeui/hooks';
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
  /** Optional element ID associating the slider with an external `<Label htmlFor>`. */
  id?: string;
  /** Optional form input name applied to the underlying range input(s). */
  name?: string;
  /** Disables pointer and keyboard interaction when true. */
  disabled?: boolean;
  /** Accessible name applied to slider thumbs when thumbLabels are not provided. */
  'aria-label'?: string;
  /** Element ID reference naming the slider control. */
  'aria-labelledby'?: string;
  /** Space-separated IDs of descriptive or error elements associated with the slider. */
  'aria-describedby'?: string;
  /** Marks the slider as invalid for assistive technologies. */
  'aria-invalid'?: boolean;
  /** Marks the slider as required for assistive technologies. */
  'aria-required'?: boolean;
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
    id,
    name,
    disabled,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    'aria-required': ariaRequired,
    thumbLabels,
    className,
  },
  ref,
) {
  const { messages } = useHope();
  const source = value ?? defaultValue;
  const thumbCount = Array.isArray(source) ? Math.max(1, source.length) : 1;
  const primaryInputRef = React.useRef<HTMLInputElement | null>(null);
  const defaultInputIdRef = React.useRef<string | null>(null);

  useIsomorphicLayoutEffect(() => {
    const input = primaryInputRef.current;
    if (!input) {
      return;
    }
    if (defaultInputIdRef.current === null && input.id && input.id !== id) {
      defaultInputIdRef.current = input.id;
    }
    if (thumbCount === 1 && id !== undefined) {
      input.id = id;
    } else if (defaultInputIdRef.current !== null && input.id !== defaultInputIdRef.current) {
      input.id = defaultInputIdRef.current;
    }
  }, [id, thumbCount]);

  return (
    <BaseSlider.Root
      ref={ref}
      id={thumbCount > 1 ? id : undefined}
      name={name}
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
      data-invalid={ariaInvalid ? '' : undefined}
      data-required={ariaRequired ? '' : undefined}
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
            const labelledByHtmlFor = thumbCount === 1 && id !== undefined;
            const resolvedThumbLabel =
              explicitThumbLabel ??
              (ariaLabelledBy === undefined && !labelledByHtmlFor
                ? messages.slider.label
                : undefined);
            return (
              <BaseSlider.Thumb
                key={index}
                index={index}
                inputRef={(node) => {
                  if (index === 0) {
                    primaryInputRef.current = node;
                  }
                  if (!node) return;
                  if (index === 0 && thumbCount === 1 && id !== undefined) {
                    if (defaultInputIdRef.current === null && node.id && node.id !== id) {
                      defaultInputIdRef.current = node.id;
                    }
                    node.id = id;
                  }
                  if (ariaInvalid !== undefined) {
                    node.setAttribute('aria-invalid', String(ariaInvalid));
                  } else {
                    node.removeAttribute('aria-invalid');
                  }
                }}
                {...(resolvedThumbLabel !== undefined ? { 'aria-label': resolvedThumbLabel } : {})}
                {...(ariaLabelledBy !== undefined && explicitThumbLabel === undefined
                  ? { 'aria-labelledby': ariaLabelledBy }
                  : {})}
                {...(ariaDescribedBy !== undefined ? { 'aria-describedby': ariaDescribedBy } : {})}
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
