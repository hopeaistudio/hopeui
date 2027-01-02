// SPDX-License-Identifier: MIT

import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { HopeProvider } from '@hopeui/ui';
import { act, render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { loadMcpAppBridge } from '../entries/mcp-apps.js';
import {
  DEFAULT_MCP_SANDBOX,
  MCP_APPS_PROTOCOL_VERSION,
  McpAppFrame,
  assertSafeMcpSandbox,
  isAllowedMcpOrigin,
} from '../entries/mcp-frame.js';
import { useMcpHostTheme } from '../entries/mcp-widget.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-accent');
  document.documentElement.removeAttribute('data-density');
});

describe('MCP Apps protocol helpers', () => {
  it('validates sandbox flags and rejects unsafe combinations with HUI-AI-MCP-001', () => {
    expect(() => assertSafeMcpSandbox(DEFAULT_MCP_SANDBOX)).not.toThrow();
    expect(() => assertSafeMcpSandbox('allow-forms')).not.toThrow();

    for (const unsafe of [
      'allow-same-origin allow-scripts',
      'allow-scripts allow-top-navigation',
      'allow-scripts allow-top-navigation-by-user-activation',
      'allow-scripts allow-popups-to-escape-sandbox',
    ]) {
      try {
        assertSafeMcpSandbox(unsafe);
        expect.unreachable(`Expected "${unsafe}" to throw`);
      } catch (err) {
        expect(isHopeUIError(err, 'HUI-AI-MCP-001')).toBe(true);
      }
    }
  });

  it('validates exact normalized origins and requires explicit opt-in for opaque "null"', () => {
    expect(isAllowedMcpOrigin('https://widget.example.com', ['https://widget.example.com'])).toBe(
      true,
    );
    expect(
      isAllowedMcpOrigin('https://widget.example.com:443', ['https://widget.example.com']),
    ).toBe(true);
    expect(
      isAllowedMcpOrigin('https://widget.example.com.evil.com', ['https://widget.example.com']),
    ).toBe(false);
    expect(isAllowedMcpOrigin('null', ['https://widget.example.com'])).toBe(false);
    expect(isAllowedMcpOrigin('null', ['null'])).toBe(true);
    expect(isAllowedMcpOrigin('', ['https://widget.example.com'])).toBe(false);
    expect(isAllowedMcpOrigin('not-a-url', ['https://widget.example.com'])).toBe(false);
    expect(isAllowedMcpOrigin('data:text/html,hi', ['https://widget.example.com'])).toBe(false);
    expect(isAllowedMcpOrigin('https://widget.example.com', ['null', 'not-a-url'])).toBe(false);

    // Structured Origin API path
    class MockOrigin {
      readonly opaque: boolean;
      readonly value: string;
      constructor(raw: string) {
        const u = new URL(raw);
        this.value = u.origin;
        this.opaque = u.origin === 'null';
      }
      isSameOrigin(other: MockOrigin): boolean {
        return this.value === other.value;
      }
      static from(raw: string): MockOrigin {
        return new MockOrigin(raw);
      }
    }
    vi.stubGlobal('Origin', MockOrigin);
    try {
      expect(
        isAllowedMcpOrigin('https://widget.example.com:443', [
          'null',
          'not-a-url',
          'https://widget.example.com',
        ]),
      ).toBe(true);
      expect(isAllowedMcpOrigin('not-a-url', ['https://widget.example.com'])).toBe(false);
      expect(isAllowedMcpOrigin('data:text/plain,a', ['https://widget.example.com'])).toBe(false);
      expect(isAllowedMcpOrigin('https://other.example.com', ['https://widget.example.com'])).toBe(
        false,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('McpAppFrame', () => {
  it('renders default sandboxed iframe, passes axe, rejects spoofed source/origin, completes 2026-01-26 handshake, syncs dual-format theme via MutationObserver, and clamps height', async () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.setAttribute('data-density', 'compact');

    const onInitialized = vi.fn();
    const onSecurityViolation = vi.fn();
    const postedMessages: Array<{ data: unknown; targetOrigin: string }> = [];

    const { container } = render(
      <HopeProvider>
        <McpAppFrame
          srcDoc="<p>Widget</p>"
          allowedOrigins={['null', 'https://widget.example.com']}
          minHeight={150}
          maxHeight={600}
          initialHeight={240}
          handshakeTimeoutMs={0}
          onInitialized={onInitialized}
          onSecurityViolation={onSecurityViolation}
        />
      </HopeProvider>,
    );

    const iframe = screen.getByTitle('Embedded MCP application') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-forms');

    const axeResults = await axe(container, { iframes: false });
    expect(axeResults.violations).toHaveLength(0);

    // Mock contentWindow for jsdom postMessage testing
    const fakeFrameWin = {
      postMessage: vi.fn((data: unknown, targetOrigin: string) => {
        postedMessages.push({ data, targetOrigin });
      }),
    } as unknown as Window;
    Object.defineProperty(iframe, 'contentWindow', {
      value: fakeFrameWin,
      configurable: true,
    });

    // 1. Spoofed source with MCP envelope -> rejected with HUI-AI-MCP-001
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://widget.example.com',
          source: window,
          data: { jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: {} },
        }),
      );
    });
    expect(onSecurityViolation).toHaveBeenCalledTimes(1);
    expect(isHopeUIError(onSecurityViolation.mock.calls[0][0], 'HUI-AI-MCP-001')).toBe(true);

    // 2. Disallowed origin from real iframe source -> rejected with HUI-AI-MCP-001
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example.com',
          source: fakeFrameWin,
          data: { jsonrpc: '2.0', id: 2, method: 'ui/initialize', params: {} },
        }),
      );
    });
    expect(onSecurityViolation).toHaveBeenCalledTimes(2);
    expect(isHopeUIError(onSecurityViolation.mock.calls[1][0], 'HUI-AI-MCP-001')).toBe(true);

    // 3. Valid ui/initialize handshake -> responds with 2026-01-26 + dual-format hostContext
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://widget.example.com',
          source: fakeFrameWin,
          data: {
            jsonrpc: '2.0',
            id: 'init-1',
            method: 'ui/initialize',
            params: {
              protocolVersion: MCP_APPS_PROTOCOL_VERSION,
              appInfo: { name: 'demo-widget', version: '1.0.0' },
            },
          },
        }),
      );
    });

    expect(onInitialized).toHaveBeenCalledWith({ name: 'demo-widget', version: '1.0.0' });
    expect(postedMessages).toHaveLength(1);
    const initReply = postedMessages[0].data as {
      jsonrpc: string;
      id: string;
      result: {
        protocolVersion: string;
        hostCapabilities: { styles: { variables: boolean } };
        hostContext: {
          theme: string;
          density: string;
          variables: Record<string, string>;
          styles: { variables: Record<string, string> };
        };
      };
    };
    expect(initReply.result.protocolVersion).toBe('2026-01-26');
    expect(initReply.result.hostCapabilities.styles.variables).toBe(true);
    expect(initReply.result.hostContext.theme).toBe('dark');
    expect(initReply.result.hostContext.density).toBe('compact');
    expect(
      initReply.result.hostContext.styles.variables['--color-background-primary'],
    ).toBeTruthy();

    // 4. MutationObserver propagates dual-format host-context-changed on theme flip
    await act(async () => {
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.setAttribute('data-density', 'comfortable');
      await Promise.resolve();
    });

    expect(postedMessages.length).toBeGreaterThanOrEqual(2);
    const themeNotif = postedMessages.at(-1)?.data as {
      method: string;
      params: {
        theme: string;
        density: string;
        variables: Record<string, string>;
        styles: { variables: Record<string, string> };
      };
    };
    expect(themeNotif.method).toBe('ui/notifications/host-context-changed');
    expect(themeNotif.params.theme).toBe('light');
    expect(themeNotif.params.density).toBe('comfortable');
    expect(themeNotif.params.styles.variables['--color-text-primary']).toBeTruthy();
    expect(typeof themeNotif.params.variables).toBe('object');

    // 5. size-changed clamps height within [150, 600]
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://widget.example.com',
          source: fakeFrameWin,
          data: {
            jsonrpc: '2.0',
            method: 'ui/notifications/size-changed',
            params: { height: 2500 },
          },
        }),
      );
    });
    expect(iframe.style.height).toBe('600px');

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://widget.example.com',
          source: fakeFrameWin,
          data: {
            jsonrpc: '2.0',
            method: 'ui/notifications/size-changed',
            params: { height: 40 },
          },
        }),
      );
    });
    expect(iframe.style.height).toBe('150px');
  });

  it('throws HUI-AI-MCP-001 on unsafe sandbox prop and reports HUI-AI-MCP-002 on handshake timeout', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(() =>
        render(
          <McpAppFrame
            src="https://widget.example.com"
            allowedOrigins={['https://widget.example.com']}
            sandbox="allow-scripts allow-same-origin"
          />,
        ),
      ).toThrowError(/allow-same-origin/);
    } finally {
      consoleErrorSpy.mockRestore();
    }

    vi.useFakeTimers();
    const errors: HopeUIError[] = [];
    render(
      <HopeProvider>
        <McpAppFrame
          srcDoc="<p>Slow widget</p>"
          allowedOrigins={['null']}
          handshakeTimeoutMs={50}
          onError={(err) => errors.push(err)}
        />
      </HopeProvider>,
    );

    act(() => {
      vi.advanceTimersByTime(60);
    });

    expect(errors.some((e) => isHopeUIError(e, 'HUI-AI-MCP-002'))).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Failed to initialize embedded MCP application.',
    );
  });

  it('applies dual-layer src verification, accepts opaque "null" from verified src under default sandbox, negotiates 2025-11-21, and isolates sibling McpAppFrame instances', () => {
    // 1. Disallowed src rejected upfront with HUI-AI-MCP-001 and src omitted from DOM
    const disallowedViolations: HopeUIError[] = [];
    const { unmount: unmountBad } = render(
      <HopeProvider>
        <McpAppFrame
          title="Blocked widget"
          src="https://evil.example.com/widget"
          allowedOrigins={['https://widget.example.com']}
          handshakeTimeoutMs={0}
          onSecurityViolation={(err) => disallowedViolations.push(err)}
        />
      </HopeProvider>,
    );
    const badIframe = screen.getByTitle('Blocked widget') as HTMLIFrameElement;
    expect(badIframe.getAttribute('src')).toBeNull();
    expect(disallowedViolations).toHaveLength(1);
    expect(isHopeUIError(disallowedViolations[0], 'HUI-AI-MCP-001')).toBe(true);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    unmountBad();

    // 2. Two sibling frames with verified src accept opaque 'null' origin without crosstalk and negotiate 2025-11-21
    const violationsA: HopeUIError[] = [];
    const violationsB: HopeUIError[] = [];
    const postedA: Array<{ data: unknown; targetOrigin: string }> = [];
    const postedB: Array<{ data: unknown; targetOrigin: string }> = [];

    render(
      <HopeProvider>
        <McpAppFrame
          title="Widget A"
          src="https://widget-a.example.com/app"
          allowedOrigins={['https://widget-a.example.com']}
          handshakeTimeoutMs={0}
          onSecurityViolation={(err) => violationsA.push(err)}
        />
        <McpAppFrame
          title="Widget B"
          src="https://widget-b.example.com/app"
          allowedOrigins={['https://widget-b.example.com']}
          handshakeTimeoutMs={0}
          onSecurityViolation={(err) => violationsB.push(err)}
        />
      </HopeProvider>,
    );

    const iframeA = screen.getByTitle('Widget A') as HTMLIFrameElement;
    const iframeB = screen.getByTitle('Widget B') as HTMLIFrameElement;
    expect(iframeA).toHaveAttribute('src', 'https://widget-a.example.com/app');
    expect(iframeB).toHaveAttribute('src', 'https://widget-b.example.com/app');

    const winA = {
      postMessage: vi.fn((data: unknown, targetOrigin: string) => {
        postedA.push({ data, targetOrigin });
      }),
    } as unknown as Window;
    const winB = {
      postMessage: vi.fn((data: unknown, targetOrigin: string) => {
        postedB.push({ data, targetOrigin });
      }),
    } as unknown as Window;
    Object.defineProperty(iframeA, 'contentWindow', { value: winA, configurable: true });
    Object.defineProperty(iframeB, 'contentWindow', { value: winB, configurable: true });

    // Opaque 'null' handshake from Widget A requesting legacy 2025-11-21
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: winA,
          data: {
            jsonrpc: '2.0',
            id: 'legacy-1',
            method: 'ui/initialize',
            params: { protocolVersion: '2025-11-21' },
          },
        }),
      );
    });

    // Zero crosstalk violations on sibling Widget B
    expect(violationsA).toHaveLength(0);
    expect(violationsB).toHaveLength(0);
    expect(postedA).toHaveLength(1);
    expect(postedA[0].targetOrigin).toBe('*');
    expect(
      (postedA[0].data as { result: { protocolVersion: string } }).result.protocolVersion,
    ).toBe('2025-11-21');
    expect(postedB).toHaveLength(0);

    // 3. Relative /path src defers origin validation during SSR without rendering a false error alert
    const ssrHtml = renderToString(
      <HopeProvider>
        <McpAppFrame
          title="SSR Relative Widget"
          src="/widgets/metrics"
          allowedOrigins={['https://app.example.com']}
        />
      </HopeProvider>,
    );
    expect(ssrHtml).not.toContain('role="alert"');
    expect(ssrHtml).not.toContain('src="/widgets/metrics"');

    // 4. Passing both src and srcDoc simultaneously fails closed with HUI-AI-MCP-001 and strips both
    const bothValidViolations: HopeUIError[] = [];
    const bothValidPosted: unknown[] = [];
    render(
      <HopeProvider>
        <McpAppFrame
          title="Ambiguous Valid Frame"
          src="https://widget-a.example.com/app"
          srcDoc="<script>window.parent.postMessage({}, '*')</script>"
          allowedOrigins={['https://widget-a.example.com']}
          handshakeTimeoutMs={0}
          onSecurityViolation={(err) => bothValidViolations.push(err)}
        />
      </HopeProvider>,
    );
    const ambiguousFrame = screen.getByTitle('Ambiguous Valid Frame') as HTMLIFrameElement;
    expect(ambiguousFrame).not.toHaveAttribute('src');
    expect(ambiguousFrame).not.toHaveAttribute('srcdoc');
    expect(bothValidViolations.some((err) => err.code === 'HUI-AI-MCP-001')).toBe(true);
    const ambiguousWin = {
      postMessage: vi.fn((msg: unknown) => bothValidPosted.push(msg)),
    } as unknown as Window;
    Object.defineProperty(ambiguousFrame, 'contentWindow', {
      value: ambiguousWin,
      configurable: true,
    });
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: ambiguousWin,
          data: { jsonrpc: '2.0', id: 'ambig-1', method: 'ui/initialize' },
        }),
      );
    });
    expect(bothValidPosted).toHaveLength(0);

    // 5. Passing invalid src together with srcDoc must NOT mount or execute srcDoc
    const bothInvalidViolations: HopeUIError[] = [];
    render(
      <HopeProvider>
        <McpAppFrame
          title="Ambiguous Evil Frame"
          src="https://evil.example.com/app"
          srcDoc="<p>untrusted</p>"
          allowedOrigins={['https://widget-a.example.com']}
          handshakeTimeoutMs={0}
          onSecurityViolation={(err) => bothInvalidViolations.push(err)}
        />
      </HopeProvider>,
    );
    const evilFrame = screen.getByTitle('Ambiguous Evil Frame') as HTMLIFrameElement;
    expect(evilFrame).not.toHaveAttribute('src');
    expect(evilFrame).not.toHaveAttribute('srcdoc');
    expect(bothInvalidViolations.some((err) => err.code === 'HUI-AI-MCP-001')).toBe(true);
  });
});

describe('useMcpHostTheme & loadMcpAppBridge', () => {
  it('completes widget handshake, applies host CSS variables to :root, and handles timeout', async () => {
    vi.useFakeTimers();
    const posted: unknown[] = [];
    const parentSpy = vi.spyOn(window.parent, 'postMessage').mockImplementation((msg: unknown) => {
      posted.push(msg);
    });

    const { result } = renderHook(() =>
      useMcpHostTheme({
        hostOrigin: 'https://host.example.com',
        timeoutMs: 500,
      }),
    );

    expect(parentSpy).toHaveBeenCalledTimes(1);
    const req = posted[0] as { id: string; method: string; params: { protocolVersion: string } };
    expect(req.method).toBe('ui/initialize');
    expect(req.params.protocolVersion).toBe('2026-01-26');

    // Wrong origin is ignored
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://other.example.com',
          source: window.parent,
          data: { jsonrpc: '2.0', id: req.id, result: { hostContext: { theme: 'light' } } },
        }),
      );
    });
    expect(result.current.initialized).toBe(false);

    // Valid host reply initializes theme & variables
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://host.example.com',
          source: window.parent,
          data: {
            jsonrpc: '2.0',
            id: req.id,
            result: {
              protocolVersion: '2026-01-26',
              hostContext: {
                theme: 'light',
                density: 'comfortable',
                variables: { '--color-surface': '248 249 252' },
                styles: { variables: { '--color-background-primary': 'rgb(248 249 252)' } },
              },
            },
          },
        }),
      );
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.theme).toBe('light');
    expect(result.current.density).toBe('comfortable');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--color-background-primary')).toBe(
      'rgb(248 249 252)',
    );

    // Subsequent host-context-changed notification updates theme
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://host.example.com',
          source: window.parent,
          data: {
            jsonrpc: '2.0',
            method: 'ui/notifications/host-context-changed',
            params: {
              theme: 'dark',
              density: 'compact',
              variables: {},
              styles: { variables: { '--color-text-primary': 'rgb(232 230 227)' } },
            },
          },
        }),
      );
    });
    expect(result.current.theme).toBe('dark');
    expect(result.current.density).toBe('compact');

    // Partial host-context-changed (variables only) preserves previous theme & density
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://host.example.com',
          source: window.parent,
          data: {
            jsonrpc: '2.0',
            method: 'ui/notifications/host-context-changed',
            params: {
              styles: { variables: { '--color-accent': 'rgb(129 140 248)' } },
            },
          },
        }),
      );
    });
    expect(result.current.theme).toBe('dark');
    expect(result.current.density).toBe('compact');
    expect(document.documentElement.style.getPropertyValue('--color-accent')).toBe(
      'rgb(129 140 248)',
    );

    // JSON-RPC error response reports HUI-AI-MCP-002 immediately without waiting for timeout
    const rpcErrors: HopeUIError[] = [];
    const { result: errResult } = renderHook(() =>
      useMcpHostTheme({
        hostOrigin: 'https://host.example.com',
        timeoutMs: 10000,
        onError: (e) => rpcErrors.push(e),
      }),
    );
    const errReq = posted.at(-1) as { id: string };
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://host.example.com',
          source: window.parent,
          data: {
            jsonrpc: '2.0',
            id: errReq.id,
            error: { code: -32601, message: 'Method not supported' },
          },
        }),
      );
    });
    expect(isHopeUIError(errResult.current.error, 'HUI-AI-MCP-002')).toBe(true);
    expect(rpcErrors).toHaveLength(1);

    // Timeout path reports HUI-AI-MCP-002
    const onTimeoutErr = vi.fn();
    const { result: timeoutResult } = renderHook(() =>
      useMcpHostTheme({ timeoutMs: 100, onError: onTimeoutErr }),
    );
    act(() => {
      vi.advanceTimersByTime(120);
    });
    expect(isHopeUIError(timeoutResult.current.error, 'HUI-AI-MCP-002')).toBe(true);
    expect(onTimeoutErr).toHaveBeenCalledTimes(1);

    // postMessage throwing reports HUI-AI-MCP-002 asynchronously via microtask
    parentSpy.mockImplementationOnce(() => {
      throw new Error('detached frame');
    });
    const onPostErr = vi.fn();
    renderHook(() => useMcpHostTheme({ timeoutMs: 0, onError: onPostErr }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(onPostErr).toHaveBeenCalledTimes(1);
    expect(isHopeUIError(onPostErr.mock.calls[0][0], 'HUI-AI-MCP-002')).toBe(true);
  });

  it('dynamically loads unbundled @modelcontextprotocol/ext-apps/app-bridge via loadMcpAppBridge', async () => {
    const bridgeMod = await loadMcpAppBridge();
    expect(typeof bridgeMod.AppBridge).toBe('function');
    expect(typeof bridgeMod.PostMessageTransport).toBe('function');
    // Cached second call returns identical module
    expect(await loadMcpAppBridge()).toBe(bridgeMod);
  });
});
