'use client';
// SPDX-License-Identifier: MIT

import { Breadcrumb, Button, Heading, Text, cn, useHope, type BreadcrumbItem } from '@hopeui/ui';
import { ArrowLeft } from 'lucide-react';
import * as React from 'react';

/** Props for the semantic {@link PageHeader} component. */
export interface PageHeaderProps {
  /** Primary page heading rendered inside an `<h1>`. */
  title: React.ReactNode;
  /** Optional supporting summary rendered below the heading. */
  description?: React.ReactNode;
  /** Optional breadcrumb trail rendered above the heading row. */
  breadcrumbs?: readonly BreadcrumbItem[];
  /** Optional inline badge rendered alongside the page title. */
  badge?: React.ReactNode;
  /** Optional trailing action controls aligned to the right. */
  actions?: React.ReactNode;
  /** Route target rendered as a router-adapted back link. */
  backHref?: string;
  /** Click handler rendered as a back button when `backHref` is not provided (or invoked alongside `backHref`). */
  onBack?: () => void;
  /** Accessible label for the back control; defaults to `messages.shell.back`. */
  backLabel?: string;
  /** Optional bottom tab strip rendered along the lower edge of the header. */
  tabs?: React.ReactNode;
  /** Additional CSS classes merged onto the `<header>` element. */
  className?: string;
}

/**
 * Semantic page header combining optional breadcrumbs, back navigation, primary `<h1>` title,
 * status badge, description, trailing actions, and bottom section tabs.
 */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  badge,
  actions,
  backHref,
  onBack,
  backLabel,
  tabs,
  className,
}: PageHeaderProps) {
  const { messages, router } = useHope();
  const LinkComponent = router.Link;
  const resolvedBackLabel = backLabel ?? messages.shell.back;

  return (
    <header className={cn('flex flex-col gap-3 border-b border-line pb-4', className)}>
      {breadcrumbs && breadcrumbs.length > 0 ? <Breadcrumb items={breadcrumbs} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {backHref ? (
            <div>
              <LinkComponent
                to={backHref}
                onClick={onBack}
                aria-label={resolvedBackLabel}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-sm px-1.5 text-sm font-medium text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{resolvedBackLabel}</span>
              </LinkComponent>
            </div>
          ) : onBack ? (
            <div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onBack}
                aria-label={resolvedBackLabel}
                className="-ml-2 gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{resolvedBackLabel}</span>
              </Button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5">
            <Heading level={1} size="xl">
              {title}
            </Heading>
            {badge ? <span className="inline-flex items-center">{badge}</span> : null}
          </div>
          {description ? (
            <Text tone="muted" size="sm">
              {description}
            </Text>
          ) : null}
        </div>

        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {tabs ? <div className="pt-1">{tabs}</div> : null}
    </header>
  );
}
PageHeader.displayName = 'PageHeader';
