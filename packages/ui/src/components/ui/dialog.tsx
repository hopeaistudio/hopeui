// SPDX-License-Identifier: MIT
'use client';

import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import * as React from 'react';
import { resolveRenderProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';
import { DialogEventContext, type DialogEventHandlers } from './dialog-context.js';

/** Props for the root modal Dialog component. */
export interface DialogProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, eventDetails?: BaseDialog.Root.ChangeEventDetails) => void;
  modal?: boolean | 'trap-focus';
  children?: React.ReactNode;
}

/** Root modal dialog state provider built on Base UI Dialog. */
export function Dialog({ open, defaultOpen, onOpenChange, modal = true, children }: DialogProps) {
  const handlersRef = React.useRef<DialogEventHandlers>({});

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean, details: BaseDialog.Root.ChangeEventDetails) => {
      if (!nextOpen) {
        const handlers = handlersRef.current;
        if (details.reason === 'escape-key' && handlers.onEscapeKeyDown) {
          const synthetic = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
          handlers.onEscapeKeyDown(synthetic);
          if (synthetic.defaultPrevented) {
            details.cancel();
            return;
          }
        }
        if (
          details.reason === 'outside-press' &&
          (handlers.onPointerDownOutside || handlers.onInteractOutside)
        ) {
          const synthetic = new Event('pointerdown', { cancelable: true });
          handlers.onPointerDownOutside?.(synthetic);
          handlers.onInteractOutside?.(synthetic);
          if (synthetic.defaultPrevented) {
            details.cancel();
            return;
          }
        }
      }
      onOpenChange?.(nextOpen, details);
    },
    [onOpenChange],
  );

  return (
    <DialogEventContext.Provider value={handlersRef}>
      <BaseDialog.Root
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={handleOpenChange}
        modal={modal}
      >
        {children}
      </BaseDialog.Root>
    </DialogEventContext.Provider>
  );
}

/** Props for DialogTrigger supporting both `render` and legacy `asChild`. */
export interface DialogTriggerProps extends React.ComponentPropsWithoutRef<
  typeof BaseDialog.Trigger
> {
  asChild?: boolean;
}

/** Interactive trigger that opens an enclosing Dialog. */
export const DialogTrigger = React.forwardRef<HTMLButtonElement, DialogTriggerProps>(
  function DialogTrigger({ asChild = false, render, children, nativeButton, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BaseDialog.Trigger
        ref={ref}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        {...props}
      >
        {resolved.children}
      </BaseDialog.Trigger>
    );
  },
);
DialogTrigger.displayName = 'DialogTrigger';

/** Props for DialogClose supporting both `render` and legacy `asChild`. */
export interface DialogCloseProps extends React.ComponentPropsWithoutRef<typeof BaseDialog.Close> {
  asChild?: boolean;
}

/** Interactive control that closes an enclosing Dialog. */
export const DialogClose = React.forwardRef<HTMLButtonElement, DialogCloseProps>(
  function DialogClose({ asChild = false, render, children, nativeButton, ...props }, ref) {
    const resolved = resolveRenderProps({ asChild, render, children });
    return (
      <BaseDialog.Close
        ref={ref}
        render={resolved.render}
        nativeButton={nativeButton ?? (resolved.isNonButtonIntrinsic ? false : undefined)}
        {...props}
      >
        {resolved.children}
      </BaseDialog.Close>
    );
  },
);
DialogClose.displayName = 'DialogClose';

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
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof BaseDialog.Title>
>(function DialogTitle({ className, ...props }, ref) {
  return (
    <BaseDialog.Title
      ref={ref}
      className={cn('text-lg font-semibold leading-tight text-fg', className)}
      {...props}
    />
  );
});
DialogTitle.displayName = 'DialogTitle';

/** Accessible modal description linked to the Dialog via aria-describedby. */
export const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof BaseDialog.Description>
>(function DialogDescription({ className, ...props }, ref) {
  return (
    <BaseDialog.Description
      ref={ref}
      className={cn('text-sm text-fg-muted', className)}
      {...props}
    />
  );
});
DialogDescription.displayName = 'DialogDescription';

/** Props for DialogContent requiring an accessible modal title. */
export interface DialogContentProps extends Omit<
  React.ComponentPropsWithoutRef<typeof BaseDialog.Popup>,
  'title'
> {
  title: string;
  description?: string;
  closeLabel?: string;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onPointerDownOutside?: (event: Event) => void;
  onInteractOutside?: (event: Event) => void;
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/** Centered modal dialog panel with backdrop, focus trap, Escape dismissal, and close button. */
export const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
  function DialogContent(
    {
      className,
      title,
      description,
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
            'fixed top-1/2 left-1/2 z-(--token-z-modal) w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line bg-panel p-6 text-fg shadow-modal focus-visible:outline-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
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
                <BaseDialog.Description className="sr-only">{title}</BaseDialog.Description>
              )}
            </DialogHeader>
            <BaseDialog.Close
              type="button"
              aria-label={resolvedCloseLabel}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </BaseDialog.Close>
          </div>
          <div className="mt-4">{children}</div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    );
  },
);
DialogContent.displayName = 'DialogContent';
