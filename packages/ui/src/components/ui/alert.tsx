// SPDX-License-Identifier: MIT

'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** CVA class generator for Alert semantic status variants. */
export const alertVariants = cva(
  'relative flex w-full items-start gap-3 rounded-md border bg-panel p-4 text-sm',
  {
    variants: {
      variant: {
        default: 'border-line text-fg',
        info: 'border-primary/50 text-fg',
        warning: 'border-warning/50 text-warning',
        destructive: 'border-destructive/50 text-destructive',
        success: 'border-ok/50 text-ok',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/** Props for the accessible Alert callout banner. */
export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof alertVariants> {
  icon?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
}

/** Semantic callout using role="alert" for warning/destructive and role="status" otherwise. */
export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(function Alert(
  { className, variant = 'default', role, icon, onDismiss, dismissLabel, children, ...props },
  ref,
) {
  const { messages } = useHope();
  const resolvedDismissLabel = dismissLabel ?? messages.alert.dismiss;
  const resolvedRole =
    role ?? (variant === 'destructive' || variant === 'warning' ? 'alert' : 'status');

  return (
    <div
      ref={ref}
      role={resolvedRole}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      {icon ? (
        <span aria-hidden="true" className="mt-0.5 shrink-0">
          {icon}
        </span>
      ) : null}
      <div className="flex-1 space-y-1">{children}</div>
      {onDismiss ? (
        <button
          type="button"
          aria-label={resolvedDismissLabel}
          onClick={onDismiss}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
});
Alert.displayName = 'Alert';

/** Bold heading rendered inside an Alert banner. */
export const AlertTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(function AlertTitle({ className, children, ...props }, ref) {
  return (
    <h4
      ref={ref}
      className={cn('font-semibold leading-tight tracking-tight', className)}
      {...props}
    >
      {children}
    </h4>
  );
});
AlertTitle.displayName = 'AlertTitle';

/** Supporting body text rendered inside an Alert banner. */
export const AlertDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(function AlertDescription({ className, ...props }, ref) {
  return <div ref={ref} className={cn('text-sm text-fg-muted', className)} {...props} />;
});
AlertDescription.displayName = 'AlertDescription';
