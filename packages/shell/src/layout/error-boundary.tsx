'use client';
// SPDX-License-Identifier: MIT

import { getWindow } from '@hopeui/core';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Heading,
  Text,
  cn,
  useHope,
} from '@hopeui/ui';
import { AlertTriangle } from 'lucide-react';
import * as React from 'react';

/** Context passed to a custom {@link ErrorBoundary} fallback render function. */
export interface ErrorBoundaryFallbackContext {
  /** Caught rendering error value. */
  error: unknown;
  /** Resets the boundary state so children attempt to render again. */
  reset: () => void;
}

/** Props for the localized React {@link ErrorBoundary} component. */
export interface ErrorBoundaryProps {
  /** Static fallback node or render function receiving `{ error, reset }`. */
  fallback?: React.ReactNode | ((ctx: ErrorBoundaryFallbackContext) => React.ReactNode);
  /** Optional callback invoked inside `componentDidCatch` when an error is caught. */
  onError?: (error: unknown, errorInfo: React.ErrorInfo) => void;
  /** Optional callback invoked when the boundary resets manually or via `resetKeys`. */
  onReset?: () => void;
  /** Shallowly compared keys that automatically reset the error boundary when changed. */
  resetKeys?: readonly unknown[];
  /** Additional CSS classes merged onto the default fallback card. */
  className?: string;
  /** Protected React subtree. */
  children: React.ReactNode;
}

interface ErrorBoundaryCoreProps {
  renderFallback: (ctx: ErrorBoundaryFallbackContext) => React.ReactNode;
  onError?: (error: unknown, errorInfo: React.ErrorInfo) => void;
  onReset?: () => void;
  resetKeys?: readonly unknown[];
  children: React.ReactNode;
}

interface ErrorBoundaryCoreState {
  hasError: boolean;
  error: unknown;
}

function areResetKeysEqual(
  prevKeys: readonly unknown[] | undefined,
  nextKeys: readonly unknown[] | undefined,
): boolean {
  if (prevKeys === nextKeys) {
    return true;
  }
  if (!prevKeys || !nextKeys || prevKeys.length !== nextKeys.length) {
    return false;
  }
  for (let i = 0; i < prevKeys.length; i += 1) {
    if (!Object.is(prevKeys[i], nextKeys[i])) {
      return false;
    }
  }
  return true;
}

class ErrorBoundaryCore extends React.Component<ErrorBoundaryCoreProps, ErrorBoundaryCoreState> {
  static displayName = 'ErrorBoundaryCore';

  override state: ErrorBoundaryCoreState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryCoreState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
  }

  override componentDidUpdate(prevProps: ErrorBoundaryCoreProps): void {
    if (this.state.hasError && !areResetKeysEqual(prevProps.resetKeys, this.props.resetKeys)) {
      this.reset();
    }
  }

  private reset = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.renderFallback({
        error: this.state.error,
        reset: this.reset,
      });
    }
    return this.props.children;
  }
}

/**
 * Localized React error boundary that catches subtree rendering exceptions, resets automatically
 * when `resetKeys` change, and renders a localized retry and reload fallback card by default.
 */
export function ErrorBoundary({
  fallback,
  onError,
  onReset,
  resetKeys,
  className,
  children,
}: ErrorBoundaryProps) {
  const { messages } = useHope();

  const renderFallback = (ctx: ErrorBoundaryFallbackContext): React.ReactNode => {
    if (typeof fallback === 'function') {
      return fallback(ctx);
    }
    if (fallback !== undefined) {
      return fallback;
    }
    return (
      <Card role="alert" className={cn('mx-auto my-6 max-w-md', className)}>
        <CardHeader>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <Heading level={2} size="lg">
              {messages.shell.errorBoundaryTitle}
            </Heading>
          </div>
        </CardHeader>
        <CardContent>
          <Text tone="muted" size="sm">
            {messages.shell.errorBoundaryDescription}
          </Text>
        </CardContent>
        <CardFooter className="gap-2">
          <Button type="button" variant="default" size="sm" onClick={ctx.reset}>
            {messages.common.retry}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              getWindow()?.location.reload();
            }}
          >
            {messages.shell.reloadPage}
          </Button>
        </CardFooter>
      </Card>
    );
  };

  return (
    <ErrorBoundaryCore
      renderFallback={renderFallback}
      onError={onError}
      onReset={onReset}
      resetKeys={resetKeys}
    >
      {children}
    </ErrorBoundaryCore>
  );
}
ErrorBoundary.displayName = 'ErrorBoundary';
