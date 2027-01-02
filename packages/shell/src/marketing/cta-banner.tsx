'use client';
// SPDX-License-Identifier: MIT

import { Heading, type HeadingProps } from '@hopeui/ui/typography';
import { cn } from '@hopeui/ui/utils';
import * as React from 'react';

/** Surface contrast variants supported by {@link CtaBanner}. */
export type CtaBannerVariant = 'default' | 'accent' | 'subtle';

/** Props for the marketing {@link CtaBanner} call-to-action section. */
export interface CtaBannerProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Primary headline rendered inside the banner. */
  title: React.ReactNode;
  /** Semantic heading level for the banner headline. Defaults to `2`. */
  headingLevel?: HeadingProps['level'];
  /** Optional supporting summary copy rendered beneath the headline. */
  description?: React.ReactNode;
  /** Action controls rendered alongside or below the copy. */
  actions: React.ReactNode;
  /** Optional short label rendered above the headline. */
  eyebrow?: React.ReactNode;
  /** Visual surface treatment (`'default'`, `'accent'`, or `'subtle'`). Defaults to `'default'`. */
  variant?: CtaBannerVariant;
}

const SURFACE_CLASSES: Record<CtaBannerVariant, string> = {
  default: 'border border-line bg-panel text-fg shadow-raised',
  accent: 'border border-primary bg-primary text-on-primary shadow-raised',
  subtle: 'border border-line bg-panel-2 text-fg',
};

/** High-contrast call-to-action banner with semantic token bindings across all theme presets. */
export const CtaBanner = React.forwardRef<HTMLElement, CtaBannerProps>(function CtaBanner(
  {
    title,
    headingLevel = 2,
    description,
    actions,
    eyebrow,
    variant = 'default',
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...props
  },
  ref,
) {
  const headingId = React.useId();
  const isAccent = variant === 'accent';

  return (
    <section
      ref={ref}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : (ariaLabelledBy ?? headingId)}
      data-variant={variant}
      className={cn('w-full py-12 sm:py-16', className)}
      {...props}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={cn(
            'flex flex-col gap-6 rounded-lg px-6 py-8 sm:px-10 sm:py-10 lg:flex-row lg:items-center lg:justify-between',
            SURFACE_CLASSES[variant],
          )}
        >
          <div className="max-w-2xl">
            {eyebrow ? (
              <p
                className={cn(
                  'mb-2 text-xs font-semibold tracking-wide uppercase',
                  isAccent ? 'text-on-primary' : 'text-primary-text',
                )}
              >
                {eyebrow}
              </p>
            ) : null}

            <Heading
              id={headingId}
              level={headingLevel}
              size="2xl"
              className={cn(isAccent ? 'text-on-primary' : 'text-fg')}
            >
              {title}
            </Heading>

            {description ? (
              <p
                className={cn(
                  'mt-3 text-base leading-relaxed',
                  isAccent ? 'text-on-primary' : 'text-fg-muted',
                )}
              >
                {description}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>
        </div>
      </div>
    </section>
  );
});
CtaBanner.displayName = 'CtaBanner';
