'use client';
// SPDX-License-Identifier: MIT

import { Banner, cn, useHope, type BannerProps } from '@hopeui/ui';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import * as React from 'react';

/** Severity level supported by {@link SecurityBanner}. */
export type SecurityBannerLevel = 'info' | 'warning' | 'critical';

/** Props for the enterprise {@link SecurityBanner} alert bar. */
export interface SecurityBannerProps {
  /** Severity level controlling ARIA semantics, icon, styling, and dismissibility rules. */
  level: SecurityBannerLevel;
  /** Primary security headline rendered in bold text. */
  title: React.ReactNode;
  /** Optional supporting explanation or remediation details. */
  description?: React.ReactNode;
  /** Optional trailing action button or link. */
  action?: React.ReactNode;
  /**
   * Renders a dismiss control for `info` and `warning` levels.
   * Ignored when `level === 'critical'`, because critical security notices cannot be dismissed.
   */
  dismissible?: boolean;
  /** Optional callback invoked when a non-critical banner is dismissed. */
  onDismiss?: () => void;
  /** Accessible label for the banner region; defaults to `messages.security.bannerLabel`. */
  label?: string;
  /** Additional CSS classes merged onto the underlying {@link Banner}. */
  className?: string;
}

const VARIANT_BY_LEVEL: Record<SecurityBannerLevel, NonNullable<BannerProps['variant']>> = {
  info: 'info',
  warning: 'warning',
  critical: 'danger',
};

/**
 * Full-width security notice bar designed to sit above application chrome.
 * Enforces `role="alert"` and non-dismissible behavior whenever `level === 'critical'`.
 */
export function SecurityBanner({
  level,
  title,
  description,
  action,
  dismissible = false,
  onDismiss,
  label,
  className,
}: SecurityBannerProps) {
  const { messages } = useHope();

  const canDismiss = level !== 'critical' && Boolean(dismissible);
  const resolvedRole = level === 'info' ? 'status' : 'alert';
  const resolvedLabel = label ?? messages.security.bannerLabel;

  const icon =
    level === 'critical' ? (
      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
    ) : level === 'warning' ? (
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
    ) : (
      <Info className="h-4 w-4" aria-hidden="true" />
    );

  return (
    <Banner
      variant={VARIANT_BY_LEVEL[level]}
      role={resolvedRole}
      aria-label={resolvedLabel}
      dismissible={canDismiss}
      onDismiss={canDismiss ? onDismiss : undefined}
      action={action}
      icon={icon}
      data-security-level={level}
      className={cn(className)}
    >
      <div className="flex flex-col gap-0.5">
        <strong className="font-semibold">{title}</strong>
        {description ? <span className="text-xs">{description}</span> : null}
      </div>
    </Banner>
  );
}
SecurityBanner.displayName = 'SecurityBanner';
