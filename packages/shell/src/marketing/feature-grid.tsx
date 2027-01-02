'use client';
// SPDX-License-Identifier: MIT

import { Heading, type HeadingProps } from '@hopeui/ui/typography';
import { cn } from '@hopeui/ui/utils';
import * as React from 'react';

/** Individual feature card descriptor rendered inside {@link FeatureGrid}. */
export interface FeatureGridItem {
  /** Stable unique identifier used as the list key. */
  id: string;
  /** Feature title displayed at the top of the cell. */
  title: React.ReactNode;
  /** Supporting explanation of the feature. */
  description: React.ReactNode;
  /** Optional decorative icon automatically marked `aria-hidden="true"`. */
  icon?: React.ReactNode;
}

/** Visual presentation variant for {@link FeatureGrid} items. */
export type FeatureGridVariant = 'cards' | 'minimal' | 'bordered';

/** Desktop column count options for {@link FeatureGrid}. */
export type FeatureGridColumns = 2 | 3 | 4;

/** Props for the responsive marketing {@link FeatureGrid} block. */
export interface FeatureGridProps extends React.HTMLAttributes<HTMLElement> {
  /** Ordered collection of features to display. */
  items: readonly FeatureGridItem[];
  /** Number of columns at desktop viewports (`2`, `3`, or `4`). Defaults to `3`. */
  columns?: FeatureGridColumns;
  /** Surface styling applied to each feature item. Defaults to `'cards'`. */
  variant?: FeatureGridVariant;
  /** Optional heading rendered above the feature grid. */
  heading?: React.ReactNode;
  /** Semantic heading level for the optional section heading. Defaults to `2`. */
  headingLevel?: HeadingProps['level'];
  /** Optional supporting copy rendered below the section heading. */
  description?: React.ReactNode;
}

const COLUMN_CLASSES: Record<FeatureGridColumns, string> = {
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

const VARIANT_CLASSES: Record<FeatureGridVariant, string> = {
  cards: 'rounded-lg border border-line bg-panel p-6 shadow-raised',
  minimal: 'p-2',
  bordered: 'rounded-md border border-line bg-canvas p-6',
};

function resolveChildHeadingLevel(parentLevel: HeadingProps['level']): HeadingProps['level'] {
  const next = (parentLevel ?? 2) + 1;
  if (next >= 6) {
    return 6;
  }
  return next as 1 | 2 | 3 | 4 | 5 | 6;
}

/** Responsive 2-, 3-, or 4-column feature grid with decorative icons hidden from assistive tech. */
export const FeatureGrid = React.forwardRef<HTMLElement, FeatureGridProps>(function FeatureGrid(
  {
    items,
    columns = 3,
    variant = 'cards',
    heading,
    headingLevel = 2,
    description,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...props
  },
  ref,
) {
  const headingId = React.useId();
  const itemHeadingLevel = heading ? resolveChildHeadingLevel(headingLevel) : 3;

  return (
    <section
      ref={ref}
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabel ? undefined : (ariaLabelledBy ?? (heading ? headingId : undefined))
      }
      data-columns={columns}
      data-variant={variant}
      className={cn('w-full bg-canvas py-12 text-fg sm:py-16', className)}
      {...props}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {heading || description ? (
          <div className="mb-10 max-w-2xl">
            {heading ? (
              <Heading id={headingId} level={headingLevel} size="2xl">
                {heading}
              </Heading>
            ) : null}
            {description ? (
              <p className="mt-3 text-base leading-relaxed text-fg-muted">{description}</p>
            ) : null}
          </div>
        ) : null}

        <ul className={cn('grid gap-6', COLUMN_CLASSES[columns])}>
          {items.map((item) => (
            <li
              key={item.id}
              className={cn('flex flex-col items-start gap-3', VARIANT_CLASSES[variant])}
            >
              {item.icon ? (
                <div
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-panel-2 text-primary-text"
                >
                  {item.icon}
                </div>
              ) : null}
              <Heading
                level={itemHeadingLevel}
                size="md"
                className="text-base font-semibold text-fg"
              >
                {item.title}
              </Heading>
              <p className="text-sm leading-relaxed text-fg-muted">{item.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
});
FeatureGrid.displayName = 'FeatureGrid';
