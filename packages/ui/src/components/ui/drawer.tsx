// SPDX-License-Identifier: MIT

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Root slide-over drawer state provider built on Radix Dialog. */
export const Drawer = DialogPrimitive.Root;

/** Interactive trigger that opens an enclosing Drawer. */
export const DrawerTrigger = DialogPrimitive.Trigger;

/** Interactive control that closes an enclosing Drawer. */
export const DrawerClose = DialogPrimitive.Close;

/** Header container grouping DrawerTitle and DrawerDescription. */
export const DrawerHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function DrawerHeader({ className, ...props }, ref) {
    return <div ref={ref} className={cn('flex flex-col gap-1.5', className)} {...props} />;
  },
);
DrawerHeader.displayName = 'DrawerHeader';

/** Sticky footer action row separated by a top divider inside a Drawer. */
export const DrawerFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function DrawerFooter({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          'mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4',
          className,
        )}
        {...props}
      />
    );
  },
);
DrawerFooter.displayName = 'DrawerFooter';

/** Accessible drawer heading linked to the Drawer via aria-labelledby. */
export const DrawerTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(function DrawerTitle({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Title
      ref={ref}
      className={cn('text-lg font-semibold leading-tight text-fg', className)}
      {...props}
    />
  );
});
DrawerTitle.displayName = 'DrawerTitle';

/** Accessible drawer description linked to the Drawer via aria-describedby. */
export const DrawerDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(function DrawerDescription({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Description
      ref={ref}
      className={cn('text-sm text-fg-muted', className)}
      {...props}
    />
  );
});
DrawerDescription.displayName = 'DrawerDescription';

/** Props for DrawerContent including side alignment and required accessible title. */
export interface DrawerContentProps extends React.ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  title: string;
  description?: string;
  side?: 'left' | 'right';
  closeLabel?: string;
}

/** Slide-over side panel with focus trap, Escape dismissal, and accessible close button. */
export const DrawerContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  DrawerContentProps
>(function DrawerContent(
  { className, title, description, side = 'right', closeLabel = 'Close', children, ...props },
  ref,
) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-canvas/75 backdrop-blur-xs" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed inset-y-0 z-50 flex w-full max-w-md flex-col border-line bg-panel p-6 text-fg shadow-xl focus-visible:outline-none',
          side === 'left' ? 'left-0 border-r' : 'right-0 border-l',
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description ? (
              <DrawerDescription>{description}</DrawerDescription>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </DrawerHeader>
          <DialogPrimitive.Close
            type="button"
            aria-label={closeLabel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </DialogPrimitive.Close>
        </div>
        <div className="mt-4 flex flex-1 flex-col overflow-y-auto">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
DrawerContent.displayName = 'DrawerContent';
