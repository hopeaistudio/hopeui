// SPDX-License-Identifier: MIT

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Root modal dialog state provider built on Radix Dialog. */
export const Dialog = DialogPrimitive.Root;

/** Interactive trigger that opens an enclosing Dialog. */
export const DialogTrigger = DialogPrimitive.Trigger;

/** Interactive control that closes an enclosing Dialog. */
export const DialogClose = DialogPrimitive.Close;

/** Header container grouping DialogTitle and DialogDescription. */
export const DialogHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function DialogHeader({ className, ...props }, ref) {
    return <div ref={ref} className={cn('flex flex-col gap-1.5', className)} {...props} />;
  },
);
DialogHeader.displayName = 'DialogHeader';

/** Footer action row aligned to the trailing edge of a Dialog. */
export const DialogFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function DialogFooter({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn('mt-4 flex flex-wrap items-center justify-end gap-2', className)}
        {...props}
      />
    );
  },
);
DialogFooter.displayName = 'DialogFooter';

/** Accessible modal heading linked to the Dialog via aria-labelledby. */
export const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(function DialogTitle({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Title
      ref={ref}
      className={cn('text-lg font-semibold leading-tight text-fg', className)}
      {...props}
    />
  );
});
DialogTitle.displayName = 'DialogTitle';

/** Accessible modal description linked to the Dialog via aria-describedby. */
export const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(function DialogDescription({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Description
      ref={ref}
      className={cn('text-sm text-fg-muted', className)}
      {...props}
    />
  );
});
DialogDescription.displayName = 'DialogDescription';

/** Props for DialogContent requiring an accessible modal title. */
export interface DialogContentProps extends React.ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  title: string;
  description?: string;
  closeLabel?: string;
}

/** Centered modal dialog panel with overlay, focus trap, Escape dismissal, and close button. */
export const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(function DialogContent(
  { className, title, description, closeLabel = 'Close', children, ...props },
  ref,
) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-canvas/75 backdrop-blur-xs" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed top-1/2 left-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line bg-panel p-6 text-fg shadow-xl focus-visible:outline-none',
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? (
              <DialogDescription>{description}</DialogDescription>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </DialogHeader>
          <DialogPrimitive.Close
            type="button"
            aria-label={closeLabel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </DialogPrimitive.Close>
        </div>
        <div className="mt-4">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
DialogContent.displayName = 'DialogContent';
