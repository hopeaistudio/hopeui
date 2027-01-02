'use client';
// SPDX-License-Identifier: MIT

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@hopeui/ui/accordion';
import { useHope } from '@hopeui/ui/provider';
import { Heading, type HeadingProps } from '@hopeui/ui/typography';
import { cn } from '@hopeui/ui/utils';
import * as React from 'react';

/** Individual question-and-answer item rendered inside {@link FaqAccordion}. */
export interface FaqAccordionItem {
  /** Stable unique identifier used as the accordion item value. */
  id: string;
  /** Question text displayed in the accordion trigger button. */
  question: React.ReactNode;
  /** Answer content shown when the item is expanded. */
  answer: React.ReactNode;
  /** Disables expanding or collapsing this item when true. */
  disabled?: boolean;
}

/** Props for the marketing {@link FaqAccordion} block wrapping `@hopeui/ui/accordion`. */
export interface FaqAccordionProps extends React.HTMLAttributes<HTMLElement> {
  /** Ordered collection of FAQ questions and answers. */
  items: readonly FaqAccordionItem[];
  /** Selection mode allowing single or multiple simultaneously expanded panels. Defaults to `'single'`. */
  type?: 'single' | 'multiple';
  /** Section heading. Defaults to `messages.marketing.faqHeading`; pass `null` to omit. */
  heading?: React.ReactNode;
  /** Semantic heading level for the section heading. Defaults to `2`. */
  headingLevel?: HeadingProps['level'];
  /** Optional supporting copy rendered below the section heading. */
  description?: React.ReactNode;
  /** Controlled expanded item ID or IDs. */
  value?: string | readonly string[];
  /** Initial expanded item ID or IDs when uncontrolled. */
  defaultValue?: string | readonly string[];
  /** Callback invoked when expanded items change. */
  onValueChange?: (value: string | string[]) => void;
}

/** Accessible frequently-asked-questions section backed by `@hopeui/ui/accordion`. */
export const FaqAccordion = React.forwardRef<HTMLElement, FaqAccordionProps>(function FaqAccordion(
  {
    items,
    type = 'single',
    heading,
    headingLevel = 2,
    description,
    value,
    defaultValue,
    onValueChange,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const headingId = React.useId();
  const resolvedHeading = heading === undefined ? messages.marketing.faqHeading : heading;

  return (
    <section
      ref={ref}
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabel
          ? undefined
          : (ariaLabelledBy ?? (resolvedHeading !== null ? headingId : undefined))
      }
      className={cn('w-full bg-canvas py-12 text-fg sm:py-16', className)}
      {...props}
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        {resolvedHeading !== null || description ? (
          <div className="mb-8">
            {resolvedHeading !== null ? (
              <Heading id={headingId} level={headingLevel} size="2xl">
                {resolvedHeading}
              </Heading>
            ) : null}
            {description ? (
              <p className="mt-3 text-base leading-relaxed text-fg-muted">{description}</p>
            ) : null}
          </div>
        ) : null}

        <Accordion
          type={type}
          value={value}
          defaultValue={defaultValue}
          onValueChange={onValueChange}
          className="border-t border-line"
        >
          {items.map((item) => (
            <AccordionItem key={item.id} value={item.id} disabled={item.disabled}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent>{item.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
});
FaqAccordion.displayName = 'FaqAccordion';
