'use client';
// SPDX-License-Identifier: MIT

import {
  Badge,
  Button,
  Code,
  CopyButton,
  Heading,
  Text,
  cn,
  useHope,
  type BadgeProps,
} from '@hopeui/ui';
import * as React from 'react';

/** Supported HTTP and operational status codes for {@link StatusPage}. */
export type StatusPageCode = 403 | 404 | 500 | 'maintenance';

/** Props for the full-page {@link StatusPage} component. */
export interface StatusPageProps {
  /** Status condition mapped to localized title, description, and semantic badge styling. */
  code: StatusPageCode;
  /** Optional custom heading text overriding the localized default title. */
  title?: React.ReactNode;
  /** Optional custom description overriding the localized default description. */
  description?: React.ReactNode;
  /** Optional diagnostic request identifier rendered with inline code and a copy control. */
  requestId?: string;
  /** Optional primary call-to-action node. */
  primaryAction?: React.ReactNode;
  /** Optional secondary action node. */
  secondaryAction?: React.ReactNode;
  /** Convenience target path rendering a default Go Home link when `primaryAction` is omitted. */
  homeHref?: string;
  /** Convenience handler rendering a default Go Back button when `secondaryAction` is omitted. */
  onGoBack?: () => void;
  /** Additional CSS classes merged onto the outer `<section>` container. */
  className?: string;
}

const BADGE_VARIANT_BY_CODE: Record<StatusPageCode, NonNullable<BadgeProps['variant']>> = {
  403: 'warn',
  404: 'default',
  500: 'danger',
  maintenance: 'warn',
};

/**
 * Accessible full-page status view for 403, 404, 500, and maintenance states.
 * Renders a direct `<h1>` heading (without nesting `EmptyState`) so page landmarks keep a single `h1`.
 */
export function StatusPage({
  code,
  title,
  description,
  requestId,
  primaryAction,
  secondaryAction,
  homeHref,
  onGoBack,
  className,
}: StatusPageProps) {
  const { messages, router } = useHope();
  const LinkComponent = router.Link;

  const defaultCopy =
    code === 403
      ? {
          title: messages.shell.status403Title,
          description: messages.shell.status403Description,
          badgeText: '403',
        }
      : code === 404
        ? {
            title: messages.shell.status404Title,
            description: messages.shell.status404Description,
            badgeText: '404',
          }
        : code === 500
          ? {
              title: messages.shell.status500Title,
              description: messages.shell.status500Description,
              badgeText: '500',
            }
          : {
              title: messages.shell.statusMaintenanceTitle,
              description: messages.shell.statusMaintenanceDescription,
              badgeText: '503',
            };

  const resolvedTitle = title ?? defaultCopy.title;
  const resolvedDescription = description ?? defaultCopy.description;

  const resolvedPrimary =
    primaryAction ??
    (homeHref ? (
      <Button render={<LinkComponent to={homeHref}>{messages.shell.goHome}</LinkComponent>} />
    ) : null);

  const resolvedSecondary =
    secondaryAction ??
    (onGoBack ? (
      <Button type="button" variant="outline" onClick={onGoBack}>
        {messages.shell.goBack}
      </Button>
    ) : null);

  return (
    <section
      className={cn(
        'mx-auto flex min-h-[24rem] max-w-lg flex-col items-center justify-center gap-4 px-6 py-12 text-center',
        className,
      )}
    >
      <Badge variant={BADGE_VARIANT_BY_CODE[code]}>{defaultCopy.badgeText}</Badge>
      <Heading level={1} size="2xl">
        {resolvedTitle}
      </Heading>
      <Text tone="muted" size="md">
        {resolvedDescription}
      </Text>
      {requestId ? (
        <div className="mt-1 inline-flex items-center gap-2 rounded-sm border border-line bg-panel px-3 py-1.5">
          <Code>{requestId}</Code>
          <CopyButton value={requestId} size="sm" />
        </div>
      ) : null}
      {resolvedPrimary || resolvedSecondary ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          {resolvedPrimary}
          {resolvedSecondary}
        </div>
      ) : null}
    </section>
  );
}
StatusPage.displayName = 'StatusPage';
