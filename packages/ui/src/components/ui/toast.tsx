// SPDX-License-Identifier: MIT
'use client';

import { Toast as BaseToast } from '@base-ui/react/toast';
import { HopeUIError, getDocument } from '@hopeui/core';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** CVA class generator for Toast surface variants. */
export const toastVariants = cva(
  'pointer-events-auto relative flex w-full items-start justify-between gap-3 rounded-md border bg-panel p-4 text-sm shadow-toast',
  {
    variants: {
      variant: {
        default: 'border-line text-fg',
        destructive: 'border-destructive/50 text-destructive',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/** Supported visual and semantic severity variants for Toast notifications. */
export type ToastVariant = NonNullable<VariantProps<typeof toastVariants>['variant']>;

/** Action button configuration attached to an imperative toast call. */
export interface ToastActionConfig {
  label: string;
  altText: string;
  onClick: () => void;
}

/** Payload passed to useToast().toast() to enqueue a notification. */
export interface ToastOptions {
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: ToastVariant;
  duration?: number;
  action?: ToastActionConfig;
  closeLabel?: string;
}

/** Internal notification record stored by ToastProvider. */
export interface ToastRecord extends ToastOptions {
  id: string;
  open: boolean;
}

interface ToastContextValue {
  toasts: readonly ToastRecord[];
  toast: (options: ToastOptions) => string;
  dismiss: (id?: string) => void;
  regionLabel: string;
  swipeDirection: 'right' | 'left' | 'up' | 'down';
}

interface StandaloneToastContextValue {
  standalone: boolean;
  onClose?: () => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);
const StandaloneToastContext = React.createContext<StandaloneToastContextValue | null>(null);
const DEFAULT_MAX_TOASTS = 5;

let toastCounter = 0;

function createToastId(): string {
  toastCounter += 1;
  return `hopeui-toast-${toastCounter}`;
}

/** Props for ToastProvider configuring duration, swipe dismissal, and bounded queue size. */
export interface ToastProviderProps {
  children: React.ReactNode;
  duration?: number;
  label?: string;
  swipeDirection?: 'right' | 'left' | 'up' | 'down';
  maxToasts?: number;
}

interface ToastBridgeProps {
  children: React.ReactNode;
  duration: number;
  regionLabel: string;
  swipeDirection: 'right' | 'left' | 'up' | 'down';
  maxToasts: number;
}

function ToastBridge({
  children,
  duration,
  regionLabel,
  swipeDirection,
  maxToasts,
}: ToastBridgeProps) {
  const manager = BaseToast.useToastManager<ToastOptions>();
  const activeIdsRef = React.useRef<string[]>([]);

  // Base UI ToastStore.addToast prepends newest toasts at index 0 ([toastToAdd, ...prev]),
  // so reversing yields chronological oldest-first order for both rendering and FIFO eviction.
  const activeManagerToasts = React.useMemo(
    () =>
      [...manager.toasts]
        .filter((item) => item.transitionStatus !== 'ending' && !item.limited)
        .reverse(),
    [manager.toasts],
  );

  React.useEffect(() => {
    activeIdsRef.current = activeManagerToasts.map((item) => item.id);
  }, [activeManagerToasts]);

  const toasts = React.useMemo<ToastRecord[]>(
    () =>
      activeManagerToasts.map((item) => ({
        id: item.id,
        open: true,
        title: item.title,
        description: item.description,
        variant: item.data?.variant ?? (item.type as ToastVariant | undefined) ?? 'default',
        duration: item.data?.duration ?? item.timeout,
        action: item.data?.action,
        closeLabel: item.data?.closeLabel,
      })),
    [activeManagerToasts],
  );

  const dismiss = React.useCallback(
    (id?: string) => {
      if (id !== undefined) {
        activeIdsRef.current = activeIdsRef.current.filter((existing) => existing !== id);
        manager.close(id);
        return;
      }
      const ids = [...activeIdsRef.current];
      activeIdsRef.current = [];
      for (const existing of ids) {
        manager.close(existing);
      }
    },
    [manager],
  );

  const toast = React.useCallback(
    (options: ToastOptions) => {
      const id = createToastId();
      const variant = options.variant ?? 'default';
      // Keep priority 'low' so Base UI does not hide focusable toast cards with aria-hidden or
      // render a duplicate sr-only role="alert" node; Toast sets role="status"|"alert" directly.
      manager.add({
        id,
        title: options.title,
        description: options.description,
        type: variant,
        priority: 'low',
        timeout: options.duration ?? duration,
        data: options,
      });
      activeIdsRef.current = [...activeIdsRef.current, id];
      while (activeIdsRef.current.length > maxToasts) {
        const oldest = activeIdsRef.current.shift();
        if (oldest) {
          manager.close(oldest);
        }
      }
      return id;
    },
    [duration, manager, maxToasts],
  );

  const value = React.useMemo<ToastContextValue>(
    () => ({ toasts, toast, dismiss, regionLabel, swipeDirection }),
    [toasts, toast, dismiss, regionLabel, swipeDirection],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

/** Context and Base UI Toast provider managing a bounded notification queue. */
export function ToastProvider({
  children,
  duration = 5000,
  label,
  swipeDirection = 'right',
  maxToasts = DEFAULT_MAX_TOASTS,
}: ToastProviderProps) {
  const { messages } = useHope();
  const toastManager = React.useMemo(() => BaseToast.createToastManager<ToastOptions>(), []);
  const normalizedCap =
    Number.isFinite(maxToasts) && maxToasts >= 1 ? Math.floor(maxToasts) : DEFAULT_MAX_TOASTS;
  const regionLabel = label ?? messages.toast.region;

  return (
    <BaseToast.Provider toastManager={toastManager} timeout={duration} limit={normalizedCap}>
      <ToastBridge
        duration={duration}
        regionLabel={regionLabel}
        swipeDirection={swipeDirection}
        maxToasts={normalizedCap}
      >
        {children}
      </ToastBridge>
    </BaseToast.Provider>
  );
}

/**
 * Trigger and dismiss notifications managed by ToastProvider.
 * Throws `HopeUIError` (`HUI-UI-TOAST-001`) when called outside `ToastProvider`.
 */
export function useToast(): Pick<ToastContextValue, 'toasts' | 'toast' | 'dismiss'> {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new HopeUIError('HUI-UI-TOAST-001', 'useToast must be used within a ToastProvider');
  }
  return ctx;
}

/** Props for an individual Toast notification element. */
export interface ToastProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof toastVariants> {
  toastObject?: BaseToast.Root.ToastObject<ToastOptions>;
  open?: boolean;
  duration?: number;
  onOpenChange?: (open: boolean) => void;
  swipeDirection?: 'right' | 'left' | 'up' | 'down';
}

/** Accessible toast card exposing role="status" for default and role="alert" for destructive. */
export const Toast = React.forwardRef<HTMLDivElement, ToastProps>(function Toast(
  {
    className,
    variant = 'default',
    toastObject,
    open,
    duration,
    onOpenChange,
    swipeDirection = 'right',
    children,
    ...props
  },
  ref,
) {
  const role = variant === 'destructive' ? 'alert' : 'status';
  const ariaLive = variant === 'destructive' ? 'assertive' : 'polite';

  React.useEffect(() => {
    if (toastObject || open === false || !onOpenChange) {
      return undefined;
    }
    if (duration === undefined || !Number.isFinite(duration) || duration <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => {
      onOpenChange(false);
    }, duration);
    return () => {
      clearTimeout(timer);
    };
  }, [toastObject, open, duration, onOpenChange]);

  const itemContext = React.useMemo<StandaloneToastContextValue>(
    () => ({
      standalone: !toastObject,
      onClose: onOpenChange ? () => onOpenChange(false) : undefined,
    }),
    [toastObject, onOpenChange],
  );

  if (open === false) {
    return null;
  }

  if (!toastObject) {
    return (
      <StandaloneToastContext.Provider value={itemContext}>
        <div
          ref={ref}
          role={role}
          aria-live={ariaLive}
          data-type={variant}
          className={cn(toastVariants({ variant }), className)}
          {...props}
        >
          {children}
        </div>
      </StandaloneToastContext.Provider>
    );
  }

  return (
    <StandaloneToastContext.Provider value={itemContext}>
      <BaseToast.Root
        ref={ref}
        toast={toastObject}
        swipeDirection={swipeDirection}
        role={role}
        aria-live={ariaLive}
        aria-modal={undefined}
        aria-hidden={undefined}
        className={cn(toastVariants({ variant }), className)}
        {...props}
      >
        {children}
      </BaseToast.Root>
    </StandaloneToastContext.Provider>
  );
});
Toast.displayName = 'Toast';

/** Primary title text rendered inside a Toast. */
export const ToastTitle = React.forwardRef<
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof BaseToast.Title>
>(function ToastTitle({ className, render, children, ...props }, ref) {
  const itemContext = React.useContext(StandaloneToastContext);
  if (itemContext?.standalone) {
    return (
      <h2
        ref={ref}
        className={cn(
          'text-sm font-semibold',
          typeof className === 'string' ? className : undefined,
        )}
        {...(props as React.HTMLAttributes<HTMLHeadingElement>)}
      >
        {children}
      </h2>
    );
  }
  return (
    <BaseToast.Title
      ref={ref}
      render={render}
      className={cn('text-sm font-semibold', typeof className === 'string' ? className : undefined)}
      {...props}
    >
      {children}
    </BaseToast.Title>
  );
});
ToastTitle.displayName = 'ToastTitle';

/** Secondary description text rendered inside a Toast. */
export const ToastDescription = React.forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof BaseToast.Description>
>(function ToastDescription({ className, render, ...props }, ref) {
  const itemContext = React.useContext(StandaloneToastContext);
  if (itemContext?.standalone) {
    return (
      <p
        ref={ref}
        className={cn(
          'text-sm text-fg-muted',
          typeof className === 'string' ? className : undefined,
        )}
        {...(props as React.HTMLAttributes<HTMLParagraphElement>)}
      />
    );
  }
  return (
    <BaseToast.Description
      ref={ref}
      render={render}
      className={cn('text-sm text-fg-muted', typeof className === 'string' ? className : undefined)}
      {...props}
    />
  );
});
ToastDescription.displayName = 'ToastDescription';

/** Props for ToastAction supporting optional accessible altText compatibility. */
export interface ToastActionProps extends React.ComponentPropsWithoutRef<typeof BaseToast.Action> {
  altText?: string;
}

/** Action button inside a Toast for undo or contextual follow-up actions. */
export const ToastAction = React.forwardRef<HTMLButtonElement, ToastActionProps>(
  function ToastAction({ className, altText, render, nativeButton, ...props }, ref) {
    const itemContext = React.useContext(StandaloneToastContext);
    const resolvedClassName = cn(
      'inline-flex h-8 shrink-0 items-center justify-center rounded-sm border border-line bg-panel-2 px-3 text-xs font-medium text-fg transition-colors hover:bg-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
      typeof className === 'string' ? className : undefined,
    );
    if (itemContext?.standalone) {
      return (
        <button
          ref={ref}
          type="button"
          aria-label={props['aria-label'] ?? altText}
          className={resolvedClassName}
          {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        />
      );
    }
    return (
      <BaseToast.Action
        ref={ref}
        render={render}
        nativeButton={nativeButton}
        aria-label={props['aria-label'] ?? altText}
        aria-hidden={undefined}
        className={resolvedClassName}
        {...props}
      />
    );
  },
);
ToastAction.displayName = 'ToastAction';

/** Props for the keyboard-focusable ToastClose button. */
export interface ToastCloseProps extends React.ComponentPropsWithoutRef<typeof BaseToast.Close> {
  closeLabel?: string;
}

/** Accessible close button dismissing a single Toast notification. */
export const ToastClose = React.forwardRef<HTMLButtonElement, ToastCloseProps>(function ToastClose(
  { className, closeLabel, onClick, render, nativeButton, ...props },
  ref,
) {
  const { messages } = useHope();
  const itemContext = React.useContext(StandaloneToastContext);
  const resolvedCloseLabel = closeLabel ?? messages.toast.close;
  const resolvedClassName = cn(
    'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
    typeof className === 'string' ? className : undefined,
  );
  if (itemContext?.standalone) {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={resolvedCloseLabel}
        className={resolvedClassName}
        onClick={(event) => {
          (onClick as React.MouseEventHandler<HTMLButtonElement> | undefined)?.(event);
          if (!event.defaultPrevented) {
            itemContext.onClose?.();
          }
        }}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }
  return (
    <BaseToast.Close
      ref={ref}
      type="button"
      render={render}
      nativeButton={nativeButton}
      aria-label={resolvedCloseLabel}
      aria-hidden={undefined}
      className={resolvedClassName}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          itemContext?.onClose?.();
        }
      }}
      {...props}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </BaseToast.Close>
  );
});
ToastClose.displayName = 'ToastClose';

/** Props for the Toaster viewport renderer. */
export interface ToasterProps {
  className?: string;
}

/** Renders all active notifications managed by the enclosing ToastProvider. */
export function Toaster({ className }: ToasterProps) {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new HopeUIError('HUI-UI-TOAST-001', 'Toaster must be used within a ToastProvider');
  }
  const { dismiss, regionLabel, swipeDirection } = ctx;
  const { portalContainer } = useHope();
  const { toasts } = BaseToast.useToastManager<ToastOptions>();
  const activeToasts = [...toasts]
    .filter((item) => item.transitionStatus !== 'ending' && !item.limited)
    .reverse();

  React.useEffect(() => {
    if (activeToasts.length === 0) {
      return undefined;
    }
    const doc = getDocument();
    if (!doc) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }
      const hasModal = doc.querySelector(
        '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]',
      );
      if (hasModal) {
        return;
      }
      dismiss();
    };
    doc.addEventListener('keydown', handleKeyDown);
    return () => {
      doc.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeToasts.length, dismiss]);

  return (
    <BaseToast.Portal container={portalContainer}>
      <BaseToast.Viewport
        aria-label={regionLabel}
        className={cn(
          'fixed right-4 bottom-4 z-(--token-z-toast) flex w-full max-w-sm flex-col gap-2 outline-none',
          className,
        )}
      >
        {activeToasts.map((item) => {
          const data = item.data;
          const variant = data?.variant ?? (item.type as ToastVariant | undefined) ?? 'default';
          return (
            <Toast
              key={item.id}
              toastObject={item}
              variant={variant}
              swipeDirection={swipeDirection}
            >
              <div className="flex-1 space-y-1">
                {item.title ? <ToastTitle>{item.title}</ToastTitle> : null}
                {item.description ? <ToastDescription>{item.description}</ToastDescription> : null}
              </div>
              <div className="flex items-center gap-1.5">
                {data?.action ? (
                  <ToastAction altText={data.action.altText} onClick={data.action.onClick}>
                    {data.action.label}
                  </ToastAction>
                ) : null}
                <ToastClose closeLabel={data?.closeLabel} />
              </div>
            </Toast>
          );
        })}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
}
