// SPDX-License-Identifier: MIT
'use client';

import { ChevronRight } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Individual trail entry rendered by {@link Breadcrumb}. */
export interface BreadcrumbItem {
  label: React.ReactNode;
  href?: string;
  current?: boolean;
}

/** Props for the accessible {@link Breadcrumb} navigation trail component. */
export interface BreadcrumbProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  items: readonly BreadcrumbItem[];
  separator?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}

/** Accessible breadcrumb navigation trail delegating links to the configured router adapter. */
export const Breadcrumb = React.forwardRef<HTMLElement, BreadcrumbProps>(function Breadcrumb(
  { items, separator, ariaLabel, 'aria-label': nativeAriaLabel, className, ...props },
  ref,
) {
  const { messages, router } = useHope();
  const resolvedAriaLabel = ariaLabel ?? nativeAriaLabel ?? messages.breadcrumb.label;
  const resolvedSeparator = separator ?? (
    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
  );
  const hasExplicitCurrent = items.some((item) => item.current === true);

  return (
    <nav ref={ref} aria-label={resolvedAriaLabel} className={cn('text-sm', className)} {...props}>
      <ol className="flex flex-wrap items-center gap-1.5 text-fg-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isCurrent =
            item.current === true ||
            (item.current !== false && !hasExplicitCurrent && isLast && !item.href);

          return (
            <li key={`${index}-${item.href ?? ''}`} className="inline-flex items-center gap-1.5">
              {index > 0 ? (
                <span aria-hidden="true" className="inline-flex items-center text-fg-faint">
                  {resolvedSeparator}
                </span>
              ) : null}
              {isCurrent ? (
                <span aria-current="page" className="font-medium text-fg">
                  {item.label}
                </span>
              ) : item.href ? (
                <router.Link
                  to={item.href}
                  className="rounded-sm text-fg-muted transition-colors hover:text-fg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {item.label}
                </router.Link>
              ) : (
                <span className="text-fg-muted">{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
});
Breadcrumb.displayName = 'Breadcrumb';
