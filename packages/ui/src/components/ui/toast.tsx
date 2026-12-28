// SPDX-License-Identifier: MIT

import * as ToastPrimitive from '@radix-ui/react-toast';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** CVA class generator for Toast surface variants. */
export const toastVariants = cva(
  'pointer-events-auto relative flex w-full items-start justify-between gap-3 rounded-md border bg-panel p-4 text-sm shadow-lg',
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
}

const ToastContext = React.createContext<ToastContextValue | null>(null);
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

/** Context and Radix Toast provider managing a bounded notification queue. */
export function ToastProvider({
  children,
  duration = 5000,
  label = 'Notifications',
  swipeDirection = 'right',
  maxToasts = DEFAULT_MAX_TOASTS,
}: ToastProviderProps) {
  const [toasts, setToasts] = React.useState<ToastRecord[]>([]);
  const normalizedCap =
    Number.isFinite(maxToasts) && maxToasts >= 1 ? Math.floor(maxToasts) : DEFAULT_MAX_TOASTS;

  const dismiss = React.useCallback((id?: string) => {
    setToasts((prev) => {
      if (id === undefined) {
        return [];
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const toast = React.useCallback(
    (options: ToastOptions) => {
      const id = createToastId();
      setToasts((prev) => [...prev, { ...options, id, open: true }].slice(-normalizedCap));
      return id;
    },
    [normalizedCap],
  );

  const value = React.useMemo<ToastContextValue>(
    () => ({ toasts, toast, dismiss }),
    [toasts, toast, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      <ToastPrimitive.Provider duration={duration} label={label} swipeDirection={swipeDirection}>
        {children}
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}

/**
 * Trigger and dismiss notifications managed by ToastProvider.
 */
export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

/** Props for an individual Toast notification element. */
export interface ToastProps
  extends
    React.ComponentPropsWithoutRef<typeof ToastPrimitive.Root>,
    VariantProps<typeof toastVariants> {}

/** Accessible toast card exposing role="status" for default and role="alert" for destructive. */
export const Toast = React.forwardRef<React.ComponentRef<typeof ToastPrimitive.Root>, ToastProps>(
  function Toast({ className, variant = 'default', children, ...props }, ref) {
    const role = variant === 'destructive' ? 'alert' : 'status';
    const ariaLive = variant === 'destructive' ? 'assertive' : 'polite';

    return (
      <ToastPrimitive.Root ref={ref} asChild {...props}>
        <div role={role} aria-live={ariaLive} className={cn(toastVariants({ variant }), className)}>
          {children}
        </div>
      </ToastPrimitive.Root>
    );
  },
);
Toast.displayName = 'Toast';

/** Primary title text rendered inside a Toast. */
export const ToastTitle = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Title>
>(function ToastTitle({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Title ref={ref} className={cn('text-sm font-semibold', className)} {...props} />
  );
});
ToastTitle.displayName = 'ToastTitle';

/** Secondary description text rendered inside a Toast. */
export const ToastDescription = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Description>
>(function ToastDescription({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Description
      ref={ref}
      className={cn('text-sm text-fg-muted', className)}
      {...props}
    />
  );
});
ToastDescription.displayName = 'ToastDescription';

/** Action button inside a Toast for undo or contextual follow-up actions. */
export const ToastAction = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitive.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Action>
>(function ToastAction({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Action
      ref={ref}
      className={cn(
        'inline-flex h-8 shrink-0 items-center justify-center rounded-sm border border-line bg-panel-2 px-3 text-xs font-medium text-fg transition-colors hover:bg-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
      {...props}
    />
  );
});
ToastAction.displayName = 'ToastAction';

/** Props for the keyboard-focusable ToastClose button. */
export interface ToastCloseProps extends React.ComponentPropsWithoutRef<
  typeof ToastPrimitive.Close
> {
  closeLabel?: string;
}

/** Accessible close button dismissing a single Toast notification. */
export const ToastClose = React.forwardRef<
  React.ComponentRef<typeof ToastPrimitive.Close>,
  ToastCloseProps
>(function ToastClose({ className, closeLabel = 'Close notification', ...props }, ref) {
  return (
    <ToastPrimitive.Close
      ref={ref}
      type="button"
      aria-label={closeLabel}
      className={cn(
        'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-fg-muted transition-colors hover:bg-panel-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
      {...props}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </ToastPrimitive.Close>
  );
});
ToastClose.displayName = 'ToastClose';

/** Props for the Toaster viewport renderer. */
export interface ToasterProps {
  className?: string;
}

/** Renders all active notifications managed by the enclosing ToastProvider. */
export function Toaster({ className }: ToasterProps) {
  const { toasts, dismiss } = useToast();

  return (
    <ToastPrimitive.Viewport asChild>
      <div
        className={cn(
          'fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 outline-none',
          className,
        )}
      >
        {toasts.map((item) => (
          <Toast
            key={item.id}
            open={item.open}
            variant={item.variant}
            duration={item.duration}
            onOpenChange={(open) => {
              if (!open) {
                dismiss(item.id);
              }
            }}
          >
            <div className="flex-1 space-y-1">
              {item.title ? <ToastTitle>{item.title}</ToastTitle> : null}
              {item.description ? <ToastDescription>{item.description}</ToastDescription> : null}
            </div>
            <div className="flex items-center gap-1.5">
              {item.action ? (
                <ToastAction altText={item.action.altText} onClick={item.action.onClick}>
                  {item.action.label}
                </ToastAction>
              ) : null}
              <ToastClose closeLabel={item.closeLabel} />
            </div>
          </Toast>
        ))}
      </div>
    </ToastPrimitive.Viewport>
  );
}
