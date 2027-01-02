// SPDX-License-Identifier: MIT
'use client';

import { HopeUIError } from '@hopeui/core';
import { useIsClient } from '@hopeui/hooks';
import { cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import {
  DEFAULT_MCP_SANDBOX,
  MCP_APPS_LEGACY_PROTOCOL_VERSION,
  MCP_APPS_PROTOCOL_VERSION,
  assertSafeMcpSandbox,
  buildMcpHostContextNotification,
  buildMcpInitializeResponse,
  collectHopeMcpHostContext,
  isAllowedMcpOrigin,
} from '../mcp/protocol.js';

const registeredMcpIframes = new Set<HTMLIFrameElement>();

function isOtherMountedMcpFrame(
  source: MessageEventSource | null,
  currentIframe: HTMLIFrameElement | null,
): boolean {
  if (!source) {
    return false;
  }
  for (const iframe of registeredMcpIframes) {
    if (iframe !== currentIframe && iframe.contentWindow === source) {
      return true;
    }
  }
  return false;
}

function sandboxHasToken(sandbox: string, token: string): boolean {
  const lower = token.toLowerCase();
  return sandbox
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .some((part) => part === lower);
}

interface SrcValidationResult {
  allowed: boolean;
  deferred?: boolean;
  safeSrc?: string;
  reason?: string;
}

const DANGEROUS_SRC_RE = /^\s*(?:javascript|data|vbscript)\s*:/i;

function validateMcpSrc(
  src: string | undefined,
  allowedOrigins: readonly string[],
  isClient: boolean,
): SrcValidationResult {
  if (src === undefined) {
    return { allowed: false, safeSrc: undefined };
  }
  const trimmed = src.trim();
  if (trimmed.length === 0 || DANGEROUS_SRC_RE.test(trimmed)) {
    return {
      allowed: false,
      safeSrc: undefined,
      reason: `Rejected unsafe MCP iframe src "${trimmed}".`,
    };
  }
  if (/^[/\\]{2}/.test(trimmed) || /^\/\\/.test(trimmed)) {
    return {
      allowed: false,
      safeSrc: undefined,
      reason: `Rejected ambiguous protocol-relative MCP iframe src "${trimmed}".`,
    };
  }

  if (!isClient && trimmed.startsWith('/')) {
    // Relative src cannot be matched against runtime origin during SSR or initial hydration;
    // defer origin verification and iframe src mounting until client mount to prevent false banners.
    return { allowed: false, deferred: true, safeSrc: undefined };
  }

  const baseHref = isClient && typeof window !== 'undefined' ? window.location.href : undefined;
  let parsed: URL;
  try {
    parsed = baseHref ? new URL(trimmed, baseHref) : new URL(trimmed);
  } catch {
    return {
      allowed: false,
      safeSrc: undefined,
      reason: `Rejected malformed MCP iframe src "${trimmed}".`,
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      allowed: false,
      safeSrc: undefined,
      reason: `Rejected non-HTTP(S) MCP iframe src protocol "${parsed.protocol}".`,
    };
  }

  if (!isAllowedMcpOrigin(parsed.origin, allowedOrigins)) {
    return {
      allowed: false,
      safeSrc: undefined,
      reason: `Rejected MCP iframe src from disallowed origin "${parsed.origin}".`,
    };
  }

  return { allowed: true, safeSrc: trimmed };
}

/** Props for the sandboxed {@link McpAppFrame} MCP Apps `2026-01-26` host iframe component. */
export interface McpAppFrameProps {
  src?: string;
  srcDoc?: string;
  allowedOrigins: readonly string[];
  sandbox?: string;
  title?: string;
  autoResize?: boolean;
  minHeight?: number;
  maxHeight?: number;
  initialHeight?: number;
  handshakeTimeoutMs?: number;
  onInitialized?: (appInfo: Record<string, unknown> | undefined) => void;
  onMessage?: (payload: Record<string, unknown>) => void;
  onSecurityViolation?: (error: HopeUIError) => void;
  onError?: (error: HopeUIError) => void;
  className?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMcpRpcEnvelope(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value) || value.jsonrpc !== '2.0') {
    return false;
  }
  return typeof value.method === 'string' && value.method.startsWith('ui/');
}

function clampHeight(value: number, minHeight: number, maxHeight: number): number {
  return Math.min(maxHeight, Math.max(minHeight, Math.round(value)));
}

/**
 * Sandboxed MCP Apps (`protocolVersion: '2026-01-26'`) host iframe enforcing least-privilege
 * sandboxing (`allow-scripts allow-forms`), mutual `event.source` and `allowedOrigins` checks
 * (`HUI-AI-MCP-001`), JSON-RPC 2.0 `ui/initialize` handshake with timeout (`HUI-AI-MCP-002`),
 * dual-format 8-theme CSS variable propagation via `MutationObserver`, and bounded auto-resize.
 */
export function McpAppFrame({
  src,
  srcDoc,
  allowedOrigins,
  sandbox = DEFAULT_MCP_SANDBOX,
  title,
  autoResize = true,
  minHeight = 120,
  maxHeight = 1200,
  initialHeight = 320,
  handshakeTimeoutMs = 10_000,
  onInitialized,
  onMessage,
  onSecurityViolation,
  onError,
  className,
}: McpAppFrameProps) {
  // Enforce sandbox invariants synchronously on render so unsafe flags fail closed immediately.
  assertSafeMcpSandbox(sandbox);

  const { messages } = useHope();
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [height, setHeight] = React.useState(() =>
    clampHeight(initialHeight, minHeight, maxHeight),
  );
  const [initError, setInitError] = React.useState<HopeUIError | null>(null);
  const initializedRef = React.useRef(false);
  const verifiedOriginRef = React.useRef<string>('*');

  const callbacksRef = React.useRef({
    onInitialized,
    onMessage,
    onSecurityViolation,
    onError,
  });
  React.useEffect(() => {
    callbacksRef.current = { onInitialized, onMessage, onSecurityViolation, onError };
  }, [onError, onInitialized, onMessage, onSecurityViolation]);

  const isClient = useIsClient();
  const allowedOriginsKey = allowedOrigins.join('\0');
  const hasAllowSameOrigin = sandboxHasToken(sandbox, 'allow-same-origin');
  const hasAmbiguousSource = src !== undefined && srcDoc !== undefined;
  const srcCheck = React.useMemo(() => {
    if (hasAmbiguousSource) {
      return {
        allowed: false,
        deferred: false,
        safeSrc: undefined,
        reason: 'MCP iframe cannot specify both "src" and "srcDoc" simultaneously.',
      };
    }
    const allowedList = allowedOriginsKey.length > 0 ? allowedOriginsKey.split('\0') : [];
    return validateMcpSrc(src, allowedList, isClient);
  }, [allowedOriginsKey, hasAmbiguousSource, isClient, src]);
  const srcViolationError = React.useMemo(
    () =>
      hasAmbiguousSource || (src !== undefined && !srcCheck.allowed && !srcCheck.deferred)
        ? new HopeUIError(
            'HUI-AI-MCP-001',
            srcCheck.reason ?? 'Rejected MCP iframe src from disallowed origin.',
            hasAmbiguousSource ? { src, hasSrcDoc: true } : { src },
          )
        : null,
    [hasAmbiguousSource, src, srcCheck.allowed, srcCheck.deferred, srcCheck.reason],
  );

  React.useEffect(() => {
    if (typeof window === 'undefined' || srcCheck.deferred) {
      return undefined;
    }

    const iframeEl = iframeRef.current;
    if (iframeEl) {
      registeredMcpIframes.add(iframeEl);
    }

    const allowedList = allowedOriginsKey.length > 0 ? allowedOriginsKey.split('\0') : [];
    initializedRef.current = false;

    const postThemeContext = () => {
      const targetWin = iframeRef.current?.contentWindow;
      if (!targetWin || !initializedRef.current) {
        return;
      }
      const params = collectHopeMcpHostContext(document);
      const notification = buildMcpHostContextNotification(params);
      targetWin.postMessage(notification, verifiedOriginRef.current);
    };

    const reportSecurityViolation = (message: string, details: Record<string, unknown>) => {
      const err = new HopeUIError('HUI-AI-MCP-001', message, details);
      callbacksRef.current.onSecurityViolation?.(err);
      callbacksRef.current.onError?.(err);
    };

    if (srcViolationError) {
      callbacksRef.current.onSecurityViolation?.(srcViolationError);
      callbacksRef.current.onError?.(srcViolationError);
      return () => {
        if (iframeEl) {
          registeredMcpIframes.delete(iframeEl);
        }
      };
    }

    let timeoutId: ReturnType<typeof globalThis.setTimeout> | undefined;
    if (handshakeTimeoutMs > 0) {
      timeoutId = globalThis.setTimeout(() => {
        if (!initializedRef.current) {
          const timeoutErr = new HopeUIError(
            'HUI-AI-MCP-002',
            'MCP app ui/initialize handshake timed out.',
            { handshakeTimeoutMs },
          );
          setInitError(timeoutErr);
          callbacksRef.current.onError?.(timeoutErr);
        }
      }, handshakeTimeoutMs);
    }

    const handleMessage = (event: MessageEvent) => {
      const currentIframe = iframeRef.current;
      const frameWindow = currentIframe?.contentWindow ?? null;
      const fromThisFrame = frameWindow !== null && event.source === frameWindow;
      const isMcpEnvelope = isMcpRpcEnvelope(event.data);

      if (!fromThisFrame) {
        if (isMcpEnvelope && !isOtherMountedMcpFrame(event.source, currentIframe)) {
          reportSecurityViolation('Rejected MCP message from unauthorized window source.', {
            origin: event.origin,
          });
        }
        return;
      }

      const opaqueAllowedForVerifiedSrc =
        srcDoc === undefined &&
        !srcViolationError &&
        srcCheck.allowed &&
        !hasAllowSameOrigin &&
        event.origin === 'null';
      if (!isAllowedMcpOrigin(event.origin, allowedList) && !opaqueAllowedForVerifiedSrc) {
        reportSecurityViolation(`Rejected MCP message from disallowed origin "${event.origin}".`, {
          origin: event.origin,
        });
        return;
      }

      const data = event.data;
      if (!isRecord(data) || data.jsonrpc !== '2.0') {
        return;
      }

      const targetOrigin = event.origin === 'null' ? '*' : event.origin;

      if (data.method === 'ui/initialize') {
        initializedRef.current = true;
        verifiedOriginRef.current = targetOrigin;
        if (timeoutId !== undefined) {
          globalThis.clearTimeout(timeoutId);
          timeoutId = undefined;
        }
        setInitError(null);
        const hostContext = collectHopeMcpHostContext(document);
        const reqId = typeof data.id === 'string' || typeof data.id === 'number' ? data.id : null;
        const params = isRecord(data.params) ? data.params : undefined;
        const requestedVersion =
          params && typeof params.protocolVersion === 'string'
            ? params.protocolVersion
            : MCP_APPS_PROTOCOL_VERSION;
        const negotiatedVersion =
          requestedVersion === MCP_APPS_LEGACY_PROTOCOL_VERSION
            ? MCP_APPS_LEGACY_PROTOCOL_VERSION
            : MCP_APPS_PROTOCOL_VERSION;
        const response = buildMcpInitializeResponse(reqId, hostContext, '0.3.0', negotiatedVersion);
        frameWindow.postMessage(response, targetOrigin);

        const appInfo = params && isRecord(params.appInfo) ? params.appInfo : undefined;
        callbacksRef.current.onInitialized?.(appInfo);
      } else if (data.method === 'ui/notifications/size-changed' && autoResize) {
        const params = isRecord(data.params) ? data.params : undefined;
        const nextHeight = params && typeof params.height === 'number' ? params.height : undefined;
        if (nextHeight !== undefined && Number.isFinite(nextHeight)) {
          setHeight(clampHeight(nextHeight, minHeight, maxHeight));
        }
      }

      callbacksRef.current.onMessage?.(data);
    };

    window.addEventListener('message', handleMessage);

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      observer = new MutationObserver(() => {
        postThemeContext();
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-accent', 'data-density'],
      });
    }

    return () => {
      window.removeEventListener('message', handleMessage);
      observer?.disconnect();
      if (timeoutId !== undefined) {
        globalThis.clearTimeout(timeoutId);
      }
      if (iframeEl) {
        registeredMcpIframes.delete(iframeEl);
      }
    };
  }, [
    allowedOriginsKey,
    autoResize,
    handshakeTimeoutMs,
    hasAllowSameOrigin,
    maxHeight,
    minHeight,
    src,
    srcCheck.allowed,
    srcCheck.deferred,
    srcDoc,
    srcViolationError,
  ]);

  const resolvedTitle = title ?? messages.ai.mcpFrameTitle;
  const displayedError = srcViolationError ?? initError;
  const safeSrcDoc = srcViolationError || hasAmbiguousSource ? undefined : srcDoc;

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border border-line bg-panel text-fg',
        className,
      )}
    >
      {displayedError ? (
        <div
          role="alert"
          className="border-b border-destructive/40 bg-panel-2 px-3 py-2 text-xs text-destructive"
        >
          {messages.ai.mcpFrameError}
        </div>
      ) : null}
      <iframe
        ref={iframeRef}
        title={resolvedTitle}
        src={srcCheck.safeSrc}
        srcDoc={safeSrcDoc}
        sandbox={sandbox}
        referrerPolicy="no-referrer"
        style={{ height: `${height}px` }}
        className="w-full border-0 bg-canvas"
      />
    </div>
  );
}
McpAppFrame.displayName = 'McpAppFrame';
