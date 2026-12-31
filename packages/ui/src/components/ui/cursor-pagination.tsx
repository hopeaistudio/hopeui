// SPDX-License-Identifier: MIT
'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';
import { Button } from './button.js';

/** Props for cursor-based {@link CursorPagination} navigation controls. */
export interface CursorPaginationProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  hasPrevious?: boolean;
  hasNext: boolean;
  onPrevious?: () => void;
  onNext: () => void;
  mode?: 'buttons' | 'load-more';
  loading?: boolean;
  ariaLabel?: string;
  className?: string;
}

/** Accessible cursor-based pagination supporting Previous/Next buttons or Load More mode. */
export const CursorPagination = React.forwardRef<HTMLElement, CursorPaginationProps>(
  function CursorPagination(
    {
      hasPrevious = false,
      hasNext,
      onPrevious,
      onNext,
      mode = 'buttons',
      loading = false,
      ariaLabel,
      'aria-label': nativeAriaLabel,
      className,
      ...props
    },
    ref,
  ) {
    const { messages } = useHope();
    const resolvedAriaLabel = ariaLabel ?? nativeAriaLabel ?? messages.pagination.label;

    return (
      <nav
        ref={ref}
        aria-label={resolvedAriaLabel}
        aria-busy={loading || undefined}
        className={cn('flex flex-wrap items-center gap-2', className)}
        {...props}
      >
        {mode === 'load-more' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasNext || loading}
            onClick={onNext}
          >
            {loading ? messages.common.loading : messages.pagination.loadMore}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasPrevious || !onPrevious || loading}
              onClick={onPrevious}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{messages.pagination.previous}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasNext || loading}
              onClick={onNext}
            >
              <span>{messages.pagination.next}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </>
        )}
      </nav>
    );
  },
);
CursorPagination.displayName = 'CursorPagination';
