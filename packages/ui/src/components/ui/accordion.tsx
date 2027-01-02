// SPDX-License-Identifier: MIT
'use client';

import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { ChevronDown } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

function normalizeAccordionValue(
  value: string | readonly string[] | undefined,
): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return [...value];
  }
  return value === '' ? [] : [value as string];
}

/** Props for the root Accordion container supporting single or multiple expanded panels. */
export interface AccordionProps extends Omit<
  BaseAccordion.Root.Props<string>,
  'ref' | 'value' | 'defaultValue' | 'onValueChange'
> {
  type?: 'single' | 'multiple';
  value?: string | readonly string[];
  defaultValue?: string | readonly string[];
  onValueChange?: (value: string | string[]) => void;
}

/** Root collapsible accordion container built on Base UI Accordion. */
export const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(function Accordion(
  { type = 'single', multiple, value, defaultValue, onValueChange, className, ...props },
  ref,
) {
  const isMultiple = multiple ?? type === 'multiple';

  const normalizedValue = React.useMemo(() => normalizeAccordionValue(value), [value]);
  const normalizedDefaultValue = React.useMemo(
    () => normalizeAccordionValue(defaultValue),
    [defaultValue],
  );

  const handleValueChange = React.useCallback(
    (nextValues: string[]) => {
      if (!onValueChange) {
        return;
      }
      if (isMultiple) {
        onValueChange(nextValues);
      } else {
        onValueChange(nextValues[0] ?? '');
      }
    },
    [isMultiple, onValueChange],
  );

  return (
    <BaseAccordion.Root
      ref={ref}
      multiple={isMultiple}
      value={normalizedValue}
      defaultValue={normalizedDefaultValue}
      onValueChange={handleValueChange}
      className={cn('w-full', className)}
      {...props}
    />
  );
});
Accordion.displayName = 'Accordion';

/** Props for an individual AccordionItem section. */
export type AccordionItemProps = React.ComponentPropsWithoutRef<typeof BaseAccordion.Item>;

/** Individual accordion section grouping a trigger header and collapsible panel. */
export const AccordionItem = React.forwardRef<HTMLDivElement, AccordionItemProps>(
  function AccordionItem({ className, ...props }, ref) {
    return (
      <BaseAccordion.Item ref={ref} className={cn('border-b border-line', className)} {...props} />
    );
  },
);
AccordionItem.displayName = 'AccordionItem';

/** Props for an AccordionTrigger button wrapped in an accessible heading. */
export type AccordionTriggerProps = React.ComponentPropsWithoutRef<typeof BaseAccordion.Trigger>;

/** Interactive accordion header button with an animated chevron indicator. */
export const AccordionTrigger = React.forwardRef<HTMLButtonElement, AccordionTriggerProps>(
  function AccordionTrigger({ className, children, ...props }, ref) {
    return (
      <BaseAccordion.Header className="flex">
        <BaseAccordion.Trigger
          ref={ref}
          className={cn(
            'group flex flex-1 cursor-pointer items-center justify-between gap-2 py-3 text-left text-sm font-medium text-fg transition-colors hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
            className,
          )}
          {...props}
        >
          {children}
          <ChevronDown
            className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200 group-data-[panel-open]:rotate-180"
            aria-hidden="true"
          />
        </BaseAccordion.Trigger>
      </BaseAccordion.Header>
    );
  },
);
AccordionTrigger.displayName = 'AccordionTrigger';

/** Props for an expandable AccordionContent panel. */
export type AccordionContentProps = React.ComponentPropsWithoutRef<typeof BaseAccordion.Panel>;

/** Expandable accordion panel animated smoothly via the panel height CSS variable. */
export const AccordionContent = React.forwardRef<HTMLDivElement, AccordionContentProps>(
  function AccordionContent({ className, children, ...props }, ref) {
    return (
      <BaseAccordion.Panel
        ref={ref}
        className={cn(
          'h-(--accordion-panel-height) overflow-hidden text-sm text-fg-muted transition-[height] duration-200 ease-standard data-[starting-style]:h-0 data-[ending-style]:h-0',
          className,
        )}
        {...props}
      >
        <div className="pb-3">{children}</div>
      </BaseAccordion.Panel>
    );
  },
);
AccordionContent.displayName = 'AccordionContent';
