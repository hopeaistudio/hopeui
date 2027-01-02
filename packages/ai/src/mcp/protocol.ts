// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';
import type { McpHostContextNotification } from '../transport/types.js';

/** Official MCP Apps specification protocol version supported by HopeUI hosts and widgets. */
export const MCP_APPS_PROTOCOL_VERSION = '2026-01-26';

/** Backward-compatible legacy MCP Apps protocol version. */
export const MCP_APPS_LEGACY_PROTOCOL_VERSION = '2025-11-21';

/** Default least-privilege iframe `sandbox` attribute enforced by `McpAppFrame`. */
export const DEFAULT_MCP_SANDBOX = 'allow-scripts allow-forms';

const HOPE_THEME_CSS_VARS = [
  '--color-surface',
  '--color-panel-bg',
  '--color-panel-bg-subtle',
  '--color-border',
  '--color-text-primary',
  '--color-text-secondary',
  '--color-text-muted',
  '--color-accent',
  '--color-accent-text',
  '--color-on-accent',
  '--color-danger-text',
  '--color-success-text',
  '--color-warn-text',
  '--font-sans',
  '--font-mono',
  '--token-radius-sm',
  '--token-radius-md',
  '--token-radius-lg',
] as const;

const RGB_TRIPLET_RE = /^\d{1,3}\s+\d{1,3}\s+\d{1,3}$/;

function toCssColorValue(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim() ?? '';
  if (trimmed.length === 0) {
    return fallback;
  }
  if (RGB_TRIPLET_RE.test(trimmed)) {
    return `rgb(${trimmed})`;
  }
  return trimmed;
}

/**
 * Validates an iframe `sandbox` attribute string for MCP Apps isolation. Throws
 * `HopeUIError('HUI-AI-MCP-001')` if `allow-same-origin` is combined with `allow-scripts`
 * or if any navigation/popup escape token (`allow-top-navigation*`,
 * `allow-popups-to-escape-sandbox`) is present.
 */
export function assertSafeMcpSandbox(sandbox: string): void {
  const tokens = new Set(
    sandbox
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 0),
  );

  if (tokens.has('allow-same-origin') && tokens.has('allow-scripts')) {
    throw new HopeUIError(
      'HUI-AI-MCP-001',
      'Unsafe MCP iframe sandbox: "allow-same-origin" must not be combined with "allow-scripts".',
      { sandbox },
    );
  }

  for (const token of tokens) {
    if (token.startsWith('allow-top-navigation') || token === 'allow-popups-to-escape-sandbox') {
      throw new HopeUIError(
        'HUI-AI-MCP-001',
        `Unsafe MCP iframe sandbox token "${token}" is prohibited.`,
        { sandbox, token },
      );
    }
  }
}

interface OriginLike {
  readonly opaque: boolean;
  isSameOrigin(other: OriginLike): boolean;
}

interface OriginConstructorLike {
  from(value: unknown): OriginLike;
}

function getOriginApi(): OriginConstructorLike | null {
  const ctor = (globalThis as { Origin?: unknown }).Origin;
  if (typeof ctor === 'function' && typeof (ctor as { from?: unknown }).from === 'function') {
    return ctor as unknown as OriginConstructorLike;
  }
  return null;
}

/**
 * Validates a `MessageEvent.origin` against an explicit `allowedOrigins` list using structured
 * origin normalization (the `Origin` API when available, with `URL` origin fallback). Opaque
 * `'null'` origins only match when `'null'` is explicitly present in `allowedOrigins`.
 */
export function isAllowedMcpOrigin(origin: string, allowedOrigins: readonly string[]): boolean {
  if (typeof origin !== 'string' || origin.length === 0 || allowedOrigins.length === 0) {
    return false;
  }
  if (origin === 'null') {
    return allowedOrigins.includes('null');
  }

  const OriginApi = getOriginApi();
  if (OriginApi) {
    let incomingOrigin: OriginLike;
    try {
      incomingOrigin = OriginApi.from(origin);
    } catch {
      return false;
    }
    if (incomingOrigin.opaque) {
      return false;
    }
    for (const candidate of allowedOrigins) {
      if (candidate === 'null') {
        continue;
      }
      try {
        const trusted = OriginApi.from(candidate);
        if (!trusted.opaque && incomingOrigin.isSameOrigin(trusted)) {
          return true;
        }
      } catch {
        // Skip invalid allowlist entry.
      }
    }
    return false;
  }

  let normalizedIncoming: string;
  try {
    normalizedIncoming = new URL(origin).origin;
  } catch {
    return false;
  }
  if (normalizedIncoming === 'null') {
    return false;
  }

  for (const candidate of allowedOrigins) {
    if (candidate === 'null') {
      continue;
    }
    try {
      const normalizedAllowed = new URL(candidate).origin;
      if (normalizedAllowed !== 'null' && normalizedIncoming === normalizedAllowed) {
        return true;
      }
    } catch {
      // Skip invalid allowlist entry.
    }
  }
  return false;
}

/**
 * Collects the active HopeUI theme, density, backward-compatible flat HopeUI CSS custom
 * properties, and official MCP Apps `2026-01-26` `styles.variables` from the host document.
 */
export function collectHopeMcpHostContext(
  doc?: Document | null,
): McpHostContextNotification['params'] {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : null);
  const root = targetDoc?.documentElement ?? null;
  const rawTheme = root?.getAttribute('data-theme');
  const theme: 'dark' | 'light' = rawTheme === 'light' ? 'light' : 'dark';
  const rawDensity = root?.getAttribute('data-density');
  const density: 'compact' | 'default' | 'comfortable' =
    rawDensity === 'compact' || rawDensity === 'comfortable' ? rawDensity : 'default';

  const computed =
    root && typeof globalThis.getComputedStyle === 'function'
      ? globalThis.getComputedStyle(root)
      : null;

  const variables: Record<string, string> = {};
  for (const key of HOPE_THEME_CSS_VARS) {
    const val = computed?.getPropertyValue(key)?.trim();
    if (val) {
      variables[key] = val;
    }
  }

  const isDark = theme === 'dark';
  const styleVariables: Record<string, string> = {
    '--color-background-primary': toCssColorValue(
      variables['--color-surface'],
      isDark ? 'rgb(26 26 46)' : 'rgb(248 249 252)',
    ),
    '--color-background-secondary': toCssColorValue(
      variables['--color-panel-bg'],
      isDark ? 'rgb(42 42 62)' : 'rgb(255 255 255)',
    ),
    '--color-background-tertiary': toCssColorValue(
      variables['--color-panel-bg-subtle'],
      isDark ? 'rgb(50 50 72)' : 'rgb(241 243 249)',
    ),
    '--color-text-primary': toCssColorValue(
      variables['--color-text-primary'],
      isDark ? 'rgb(232 230 227)' : 'rgb(24 24 38)',
    ),
    '--color-text-secondary': toCssColorValue(
      variables['--color-text-secondary'],
      isDark ? 'rgb(180 176 169)' : 'rgb(82 82 102)',
    ),
    '--color-text-tertiary': toCssColorValue(
      variables['--color-text-muted'],
      isDark ? 'rgb(164 160 152)' : 'rgb(104 104 124)',
    ),
    '--color-text-inverse': toCssColorValue(variables['--color-on-accent'], 'rgb(255 255 255)'),
    '--color-text-info': toCssColorValue(
      variables['--color-accent-text'],
      isDark ? 'rgb(251 113 133)' : 'rgb(185 28 28)',
    ),
    '--color-text-danger': toCssColorValue(
      variables['--color-danger-text'],
      isDark ? 'rgb(252 138 138)' : 'rgb(185 28 28)',
    ),
    '--color-text-success': toCssColorValue(
      variables['--color-success-text'],
      isDark ? 'rgb(34 197 94)' : 'rgb(21 128 61)',
    ),
    '--color-text-warning': toCssColorValue(
      variables['--color-warn-text'],
      isDark ? 'rgb(250 204 21)' : 'rgb(161 98 7)',
    ),
    '--color-border-primary': toCssColorValue(
      variables['--color-border'],
      isDark ? 'rgb(42 42 69)' : 'rgb(216 220 232)',
    ),
    '--color-ring-primary': toCssColorValue(
      variables['--color-accent'],
      isDark ? 'rgb(225 29 72)' : 'rgb(190 18 60)',
    ),
    '--font-sans': variables['--font-sans'] || "'Inter', system-ui, -apple-system, sans-serif",
    '--font-mono': variables['--font-mono'] || "'JetBrains Mono', ui-monospace, Menlo, monospace",
    '--border-radius-sm': variables['--token-radius-sm'] || '6px',
    '--border-radius-md': variables['--token-radius-md'] || '10px',
    '--border-radius-lg': variables['--token-radius-lg'] || '14px',
  };

  return {
    theme,
    density,
    variables,
    styles: {
      variables: styleVariables,
    },
  };
}

/** Builds a dual-format JSON-RPC 2.0 `ui/notifications/host-context-changed` notification payload. */
export function buildMcpHostContextNotification(
  params: McpHostContextNotification['params'],
): McpHostContextNotification {
  return {
    jsonrpc: '2.0',
    method: 'ui/notifications/host-context-changed',
    params,
  };
}

/**
 * Builds a JSON-RPC 2.0 `ui/initialize` response advertising MCP Apps host context.
 * Supports negotiating `2026-01-26` (default) or backward-compatible `2025-11-21`.
 */
export function buildMcpInitializeResponse(
  id: string | number | null,
  hostContext: McpHostContextNotification['params'],
  hostVersion = '0.3.0',
  protocolVersion: string = MCP_APPS_PROTOCOL_VERSION,
): Record<string, unknown> {
  const negotiatedVersion =
    protocolVersion === MCP_APPS_LEGACY_PROTOCOL_VERSION
      ? MCP_APPS_LEGACY_PROTOCOL_VERSION
      : MCP_APPS_PROTOCOL_VERSION;
  return {
    jsonrpc: '2.0',
    id,
    result: {
      protocolVersion: negotiatedVersion,
      hostInfo: {
        name: '@hopeui/ai',
        version: hostVersion,
      },
      hostCapabilities: {
        styles: {
          variables: true,
        },
      },
      hostContext,
    },
  };
}
