// SPDX-License-Identifier: MIT
'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import * as React from 'react';
import { formatMessage } from '../../i18n/messages.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

type PaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

function buildRange(start: number, end: number): number[] {
  const result: number[] = [];
  for (let current = start; current <= end; current += 1) {
    result.push(current);
  }
  return result;
}

function getPaginationTokens(
  page: number,
  pageCount: number,
  siblingCount: number,
): PaginationToken[] {
  if (pageCount <= 0) {
    return [];
  }
  const totalSlots = siblingCount * 2 + 5;
  if (pageCount <= totalSlots) {
    return buildRange(1, pageCount);
  }

  const leftSibling = Math.max(page - siblingCount, 1);
  const rightSibling = Math.min(page + siblingCount, pageCount);
  const showLeftEllipsis = leftSibling > 3;
  const showRightEllipsis = rightSibling < pageCount - 2;

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftCount = 3 + siblingCount * 2;
    return [...buildRange(1, leftCount), 'ellipsis-end', pageCount];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightCount = 3 + siblingCount * 2;
    return [1, 'ellipsis-start', ...buildRange(pageCount - rightCount + 1, pageCount)];
  }

  if (showLeftEllipsis && showRightEllipsis) {
    return [
      1,
      'ellipsis-start',
      ...buildRange(leftSibling, rightSibling),
      'ellipsis-end',
      pageCount,
    ];
  }

  return buildRange(1, pageCount);
}

/** Props for the numbered {@link Pagination} navigation control. */
export interface PaginationProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  pageSize?: number;
  pageSizeOptions?: readonly number[];
  onPageSizeChange?: (size: number) => void;
  /** Displays the formatted page-of-total summary visibly when true; otherwise kept screen-reader accessible. */
  showPageSummary?: boolean;
  ariaLabel?: string;
  className?: string;
}

/** Accessible numbered pagination bar with ellipsis ranges and optional page-size selector. */
export const Pagination = React.forwardRef<HTMLElement, PaginationProps>(function Pagination(
  {
    page,
    pageCount,
    onPageChange,
    siblingCount = 1,
    pageSize,
    pageSizeOptions,
    onPageSizeChange,
    showPageSummary = false,
    ariaLabel,
    'aria-label': nativeAriaLabel,
    className,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const safePageCount = Math.max(0, Math.floor(pageCount));
  const safePage = safePageCount > 0 ? Math.min(Math.max(1, Math.floor(page)), safePageCount) : 1;
  const safeSiblingCount = Math.max(0, Math.floor(siblingCount));
  const tokens = React.useMemo(
    () => getPaginationTokens(safePage, safePageCount, safeSiblingCount),
    [safePage, safePageCount, safeSiblingCount],
  );
  const resolvedAriaLabel = ariaLabel ?? nativeAriaLabel ?? messages.pagination.label;
  const pageSummary =
    safePageCount > 0
      ? formatMessage(messages.pagination.pageOf, { page: safePage, total: safePageCount })
      : null;

  return (
    <nav
      ref={ref}
      aria-label={resolvedAriaLabel}
      className={cn('flex flex-wrap items-center gap-2', className)}
      {...props}
    >
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1 || safePageCount <= 0}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-line bg-panel px-2.5 text-sm font-medium text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{messages.pagination.previous}</span>
        </button>

        {tokens.map((token) => {
          if (typeof token !== 'number') {
            return (
              <span
                key={token}
                aria-hidden="true"
                className="inline-flex h-8 min-w-8 items-center justify-center px-1 text-sm text-fg-muted"
              >
                {'\u2026'}
              </span>
            );
          }

          const isCurrent = token === safePage;
          return (
            <button
              key={token}
              type="button"
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={formatMessage(messages.pagination.page, { page: token })}
              onClick={() => {
                if (!isCurrent) {
                  onPageChange(token);
                }
              }}
              className={cn(
                'inline-flex h-8 min-w-8 items-center justify-center rounded-sm border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                isCurrent
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-line bg-panel text-fg hover:bg-panel-2',
              )}
            >
              {token}
            </button>
          );
        })}

        <button
          type="button"
          disabled={safePage >= safePageCount}
          onClick={() => onPageChange(Math.min(safePageCount, safePage + 1))}
          className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-line bg-panel px-2.5 text-sm font-medium text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50"
        >
          <span>{messages.pagination.next}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {pageSummary ? (
        <span className={showPageSummary ? 'text-sm text-fg-muted' : 'sr-only'}>{pageSummary}</span>
      ) : null}

      {pageSize !== undefined &&
      pageSizeOptions &&
      pageSizeOptions.length > 0 &&
      onPageSizeChange ? (
        <select
          aria-label={messages.pagination.pageSize}
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          className="h-8 rounded-sm border border-line bg-field px-2 text-sm text-fg transition-colors focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {pageSizeOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : null}
    </nav>
  );
});
Pagination.displayName = 'Pagination';
