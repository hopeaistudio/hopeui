'use client';
// SPDX-License-Identifier: MIT

import { Heading, type HeadingProps } from '@hopeui/ui/typography';
import { cn } from '@hopeui/ui/utils';
import * as React from 'react';

/** Layout alignment options for {@link HeroSection}. */
export type HeroSectionAlign = 'center' | 'split';

/** Props for the marketing {@link HeroSection} block. */
export interface HeroSectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Optional eyebrow label rendered above the main headline. */
  eyebrow?: React.ReactNode;
  /** Primary headline rendered via semantic {@link Heading}. */
  title: React.ReactNode;
  /** Heading outline level (`1` through `6`). Defaults to `1`. */
  headingLevel?: HeadingProps['level'];
  /** Optional supporting summary copy rendered beneath the headline. */
  description?: React.ReactNode;
  /** Optional call-to-action controls slot. */
  actions?: React.ReactNode;
  /** Optional visual media slot (screenshot, diagram, or interactive preview). */
  media?: React.ReactNode;
  /** Layout composition mode: centered stack or two-column split. Defaults to `'center'`. */
  align?: HeroSectionAlign;
}

/** Semantic marketing hero section with configurable heading level, actions, media, and alignment. */
export const HeroSection = React.forwardRef<HTMLElement, HeroSectionProps>(function HeroSection(
  {
    eyebrow,
    title,
    headingLevel = 1,
    description,
    actions,
    media,
    align = 'center',
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...props
  },
  ref,
) {
  const headingId = React.useId();
  const isSplit = align === 'split';

  return (
    <section
      ref={ref}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : (ariaLabelledBy ?? headingId)}
      data-align={align}
      className={cn('w-full bg-canvas py-16 text-fg sm:py-24', className)}
      {...props}
    >
      <div
        className={cn(
          'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8',
          isSplit
            ? 'grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-12'
            : 'flex flex-col items-center text-center',
        )}
      >
        <div
          className={cn(
            'flex flex-col gap-5',
            isSplit ? 'items-start text-left' : 'max-w-3xl items-center text-center',
          )}
        >
          {eyebrow ? (
            <div className="inline-flex items-center rounded-full border border-line bg-panel-2 px-3 py-1 text-xs font-medium text-primary-text">
              {eyebrow}
            </div>
          ) : null}

          <Heading
            id={headingId}
            level={headingLevel}
            size="3xl"
            className="text-3xl font-bold tracking-tight text-fg sm:text-4xl lg:text-5xl"
          >
            {title}
          </Heading>

          {description ? (
            <p className="max-w-2xl text-base leading-relaxed text-fg-muted sm:text-lg">
              {description}
            </p>
          ) : null}

          {actions ? (
            <div
              className={cn(
                'mt-2 flex flex-wrap items-center gap-3',
                isSplit ? 'justify-start' : 'justify-center',
              )}
            >
              {actions}
            </div>
          ) : null}
        </div>

        {media ? <div className={cn('w-full', !isSplit && 'mt-12 max-w-5xl')}>{media}</div> : null}
      </div>
    </section>
  );
});
HeroSection.displayName = 'HeroSection';
