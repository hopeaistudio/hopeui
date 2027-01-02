// SPDX-License-Identifier: MIT
'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** CVA class generator for {@link Banner} semantic status variants. */
export const bannerVariants = cva(
  'relative flex w-full flex-wrap items-center justify-between gap-3 border-b bg-panel px-4 py-3 text-sm',
  {
    variants: {
      variant: {
        info: 'border-primary/50 text-fg',
        warning: 'border-warning/50 text-warning',
        danger: 'border-destructive/50 text-destructive',
        success: 'border-ok/50 text-ok',
      },
    },
    defaultVariants: {
      variant: 'info',
    },
  },
);

/** Props for the full-width {@link Banner} notification bar. */
export interface BannerProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof bannerVariants> {
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/** Accessible full-width status banner using role="alert" for warning/danger and role="status" otherwise. */
export const Banner = React.forwardRef<HTMLDivElement, BannerProps>(function Banner(
  {
    variant = 'info',
    dismissible = false,
    onDismiss,
    dismissLabel,
    action,
    icon,
    role,
    className,
    children,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const [dismissed, setDismissed] = React.useState(false);

  if (dismissed) {
    return null;
  }

  const resolvedVariant = variant ?? 'info';
  const resolvedRole =
    role ?? (resolvedVariant === 'warning' || resolvedVariant === 'danger' ? 'alert' : 'status');
  const showDismiss = dismissible || Boolean(onDismiss);
  const resolvedDismissLabel = dismissLabel ?? messages.common.dismiss;

  const handleDismiss = () => {
    if (dismissible) {
      setDismissed(true);
    }
    onDismiss?.();
  };

  return (
    <div
      ref={ref}
      role={resolvedRole}
      className={cn(bannerVariants({ variant: resolvedVariant }), className)}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {icon ? (
          <span aria-hidden="true" className="shrink-0">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {action || showDismiss ? (
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {showDismiss ? (
            <button
              type="button"
              aria-label={resolvedDismissLabel}
              onClick={handleDismiss}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
Banner.displayName = 'Banner';
