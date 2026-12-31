// SPDX-License-Identifier: MIT
'use client';

import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';
import { DialogEventContext } from './dialog-context.js';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  type DialogCloseProps,
  type DialogProps,
  type DialogTriggerProps,
} from './dialog.js';

/** Props for the root slide-over Drawer component. */
export type DrawerProps = DialogProps;

/** Props for DrawerTrigger supporting both `render` and legacy `asChild`. */
export type DrawerTriggerProps = DialogTriggerProps;

/** Props for DrawerClose supporting both `render` and legacy `asChild`. */
export type DrawerCloseProps = DialogCloseProps;

/** Root slide-over drawer state provider built on Base UI Dialog. */
export const Drawer = Dialog;

/** Interactive trigger that opens an enclosing Drawer. */
export const DrawerTrigger = DialogTrigger;

/** Interactive control that closes an enclosing Drawer. */
export const DrawerClose = DialogClose;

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
export const DrawerTitle = DialogTitle;

/** Accessible drawer description linked to the Drawer via aria-describedby. */
export const DrawerDescription = DialogDescription;

/** Props for DrawerContent including side alignment, dismissal callbacks, and required accessible title. */
export interface DrawerContentProps extends Omit<
  React.ComponentPropsWithoutRef<typeof BaseDialog.Popup>,
  'title'
> {
  title: string;
  description?: string;
  side?: 'left' | 'right';
  closeLabel?: string;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onPointerDownOutside?: (event: Event) => void;
  onInteractOutside?: (event: Event) => void;
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/** Slide-over side panel with focus trap, Escape dismissal, and accessible close button. */
export const DrawerContent = React.forwardRef<HTMLDivElement, DrawerContentProps>(
  function DrawerContent(
    {
      className,
      title,
      description,
      side = 'right',
      closeLabel,
      onEscapeKeyDown,
      onPointerDownOutside,
      onInteractOutside,
      onOpenAutoFocus,
      onCloseAutoFocus,
      initialFocus,
      finalFocus,
      children,
      ...props
    },
    ref,
  ) {
    const { messages, portalContainer } = useHope();
    const handlersRef = React.useContext(DialogEventContext);
    const resolvedCloseLabel = closeLabel ?? messages.common.close;

    React.useEffect(() => {
      if (!handlersRef) {
        return undefined;
      }
      handlersRef.current = {
        onEscapeKeyDown,
        onPointerDownOutside,
        onInteractOutside,
      };
      return () => {
        handlersRef.current = {};
      };
    }, [handlersRef, onEscapeKeyDown, onPointerDownOutside, onInteractOutside]);

    const resolvedInitialFocus = React.useMemo(() => {
      if (initialFocus !== undefined) {
        return initialFocus;
      }
      if (!onOpenAutoFocus) {
        return undefined;
      }
      return () => {
        const event = new Event('openAutoFocus', { cancelable: true });
        onOpenAutoFocus(event);
        return !event.defaultPrevented;
      };
    }, [initialFocus, onOpenAutoFocus]);

    const resolvedFinalFocus = React.useMemo(() => {
      if (finalFocus !== undefined) {
        return finalFocus;
      }
      if (!onCloseAutoFocus) {
        return undefined;
      }
      return () => {
        const event = new Event('closeAutoFocus', { cancelable: true });
        onCloseAutoFocus(event);
        return !event.defaultPrevented;
      };
    }, [finalFocus, onCloseAutoFocus]);

    return (
      <BaseDialog.Portal container={portalContainer}>
        <BaseDialog.Backdrop className="fixed inset-0 z-(--token-z-overlay) bg-canvas/75 backdrop-blur-xs transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <BaseDialog.Popup
          ref={ref}
          initialFocus={resolvedInitialFocus}
          finalFocus={resolvedFinalFocus}
          className={cn(
            'fixed inset-y-0 z-(--token-z-modal) flex w-full max-w-md flex-col border-line bg-panel p-6 text-fg shadow-modal focus-visible:outline-none',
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
                <BaseDialog.Description className="sr-only">{title}</BaseDialog.Description>
              )}
            </DrawerHeader>
            <BaseDialog.Close
              type="button"
              aria-label={resolvedCloseLabel}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </BaseDialog.Close>
          </div>
          <div className="mt-4 flex flex-1 flex-col overflow-y-auto">{children}</div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    );
  },
);
DrawerContent.displayName = 'DrawerContent';
