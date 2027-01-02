// SPDX-License-Identifier: MIT
'use client';

import { HopeUIError } from '@hopeui/core';
import * as React from 'react';
import { MCP_APPS_PROTOCOL_VERSION, isAllowedMcpOrigin } from './protocol.js';

/** Configuration options for the sandboxed widget {@link useMcpHostTheme} hook. */
export interface UseMcpHostThemeOptions {
  appInfo?: { name: string; version: string };
  hostOrigin?: string;
  applyToDocument?: boolean;
  timeoutMs?: number;
  onError?: (error: HopeUIError) => void;
}

/** Reactive theme and style state synchronized from a HopeUI MCP Apps host. */
export interface McpWidgetThemeState {
  initialized: boolean;
  theme: 'dark' | 'light';
  density: 'compact' | 'default' | 'comfortable';
  variables: Record<string, string>;
  styleVariables: Record<string, string>;
  error: HopeUIError | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith('--') && typeof v === 'string') {
      out[k] = v;
    }
  }
  return out;
}

function applyThemeToRoot(
  theme: 'dark' | 'light',
  density: 'compact' | 'default' | 'comfortable',
  variables: Record<string, string>,
  styleVariables: Record<string, string>,
): void {
  if (typeof document === 'undefined' || !document.documentElement) {
    return;
  }
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-density', density);
  for (const [key, val] of Object.entries(variables)) {
    root.style.setProperty(key, val);
  }
  for (const [key, val] of Object.entries(styleVariables)) {
    root.style.setProperty(key, val);
  }
}

/**
 * Zero-dependency widget-side React hook for sandboxed MCP Apps (`protocolVersion: '2026-01-26'`).
 * Initiates the `ui/initialize` JSON-RPC 2.0 handshake with `window.parent`, verifies
 * `event.source === window.parent` (and optional `hostOrigin`), listens for dual-format
 * `ui/notifications/host-context-changed` notifications, and mirrors theme CSS variables onto `:root`.
 */
export function useMcpHostTheme(options: UseMcpHostThemeOptions = {}): McpWidgetThemeState {
  const {
    appInfo = { name: 'hopeui-mcp-widget', version: '0.3.0' },
    hostOrigin = '*',
    applyToDocument = true,
    timeoutMs = 10_000,
    onError,
  } = options;

  const onErrorRef = React.useRef(onError);
  React.useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const [state, setState] = React.useState<McpWidgetThemeState>({
    initialized: false,
    theme: 'dark',
    density: 'default',
    variables: {},
    styleVariables: {},
    error: null,
  });
  const [contextRevision, setContextRevision] = React.useState(0);

  React.useEffect(() => {
    if (!applyToDocument || contextRevision === 0) {
      return;
    }
    applyThemeToRoot(state.theme, state.density, state.variables, state.styleVariables);
  }, [
    applyToDocument,
    contextRevision,
    state.density,
    state.styleVariables,
    state.theme,
    state.variables,
  ]);

  const appName = appInfo.name;
  const appVersion = appInfo.version;

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.parent) {
      return undefined;
    }

    const requestId = `hopeui-init-${Date.now()}`;
    let handshakeCompleted = false;
    let disposed = false;

    const applyHostContext = (ctx: Record<string, unknown>, markInitialized: boolean) => {
      const flatVars = readStringMap(ctx.variables);
      const stylesObj = isRecord(ctx.styles) ? ctx.styles : undefined;
      const stdVars = readStringMap(stylesObj?.variables);

      setState((prev) => {
        const resolvedTheme: 'dark' | 'light' =
          ctx.theme === 'light' || ctx.theme === 'dark' ? ctx.theme : prev.theme;
        const resolvedDensity: 'compact' | 'default' | 'comfortable' =
          ctx.density === 'compact' || ctx.density === 'default' || ctx.density === 'comfortable'
            ? ctx.density
            : prev.density;
        return {
          initialized: markInitialized || prev.initialized,
          theme: resolvedTheme,
          density: resolvedDensity,
          variables: { ...prev.variables, ...flatVars },
          styleVariables: { ...prev.styleVariables, ...stdVars },
          error: null,
        };
      });
      setContextRevision((rev) => rev + 1);
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) {
        return;
      }
      if (hostOrigin !== '*' && !isAllowedMcpOrigin(event.origin, [hostOrigin])) {
        return;
      }
      const data = event.data;
      if (!isRecord(data) || data.jsonrpc !== '2.0') {
        return;
      }

      if (data.id === requestId && isRecord(data.error)) {
        handshakeCompleted = true;
        if (timer !== undefined) {
          globalThis.clearTimeout(timer);
          timer = undefined;
        }
        const errMessage =
          typeof data.error.message === 'string' && data.error.message.trim().length > 0
            ? data.error.message
            : 'MCP host rejected ui/initialize request.';
        const rpcErr = new HopeUIError('HUI-AI-MCP-002', errMessage, {
          code: data.error.code,
          data: data.error.data,
        });
        setState((prev) => ({ ...prev, error: rpcErr }));
        onErrorRef.current?.(rpcErr);
        return;
      }

      if (data.id === requestId && isRecord(data.result)) {
        handshakeCompleted = true;
        if (timer !== undefined) {
          globalThis.clearTimeout(timer);
          timer = undefined;
        }
        const hostContext = isRecord(data.result.hostContext) ? data.result.hostContext : {};
        applyHostContext(hostContext, true);
        return;
      }

      if (data.method === 'ui/notifications/host-context-changed' && isRecord(data.params)) {
        applyHostContext(data.params, false);
      }
    };

    window.addEventListener('message', handleMessage);

    let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
    if (timeoutMs > 0) {
      timer = globalThis.setTimeout(() => {
        if (!handshakeCompleted && !disposed) {
          const timeoutErr = new HopeUIError(
            'HUI-AI-MCP-002',
            'MCP host ui/initialize handshake timed out.',
            { timeoutMs },
          );
          setState((prev) => ({ ...prev, error: timeoutErr }));
          onErrorRef.current?.(timeoutErr);
        }
      }, timeoutMs);
    }

    try {
      window.parent.postMessage(
        {
          jsonrpc: '2.0',
          id: requestId,
          method: 'ui/initialize',
          params: {
            protocolVersion: MCP_APPS_PROTOCOL_VERSION,
            appInfo: { name: appName, version: appVersion },
            appCapabilities: {},
          },
        },
        hostOrigin,
      );
    } catch (err) {
      const postErr = new HopeUIError(
        'HUI-AI-MCP-002',
        'Failed to post ui/initialize request to MCP host.',
        { cause: err },
      );
      queueMicrotask(() => {
        if (!disposed) {
          setState((prev) => ({ ...prev, error: postErr }));
          onErrorRef.current?.(postErr);
        }
      });
    }

    return () => {
      disposed = true;
      window.removeEventListener('message', handleMessage);
      if (timer !== undefined) {
        globalThis.clearTimeout(timer);
      }
    };
  }, [appName, appVersion, applyToDocument, hostOrigin, timeoutMs]);

  return state;
}
