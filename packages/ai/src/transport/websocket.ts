// SPDX-License-Identifier: MIT

import { HopeUIError, isHopeUIError } from '@hopeui/core';
import {
  DEFAULT_MAX_BUFFER_SIZE,
  MAX_CONSECUTIVE_FRAME_ERRORS,
  coerceUnvalidatedEvent,
  createAbortError,
  validateAgUiEvent,
} from './sse-shared.js';
import type { AgUiEvent, AiRunInput, AiTransport } from './types.js';

/** Minimal WebSocket interface accepted by {@link createWebSocketTransport} for native or mock sockets. */
export interface WebSocketLike {
  readonly readyState: number;
  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'open', listener: () => void): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  addEventListener(type: 'error', listener: (event: unknown) => void): void;
  addEventListener(
    type: 'close',
    listener: (event: { code?: number; reason?: string; wasClean?: boolean }) => void,
  ): void;
  removeEventListener(type: 'open', listener: () => void): void;
  removeEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  removeEventListener(type: 'error', listener: (event: unknown) => void): void;
  removeEventListener(
    type: 'close',
    listener: (event: { code?: number; reason?: string; wasClean?: boolean }) => void,
  ): void;
}

/** Configuration options for {@link createWebSocketTransport}. */
export interface WebSocketTransportOptions {
  url: string;
  protocols?: string | string[];
  encode?: (input: AiRunInput) => string | ArrayBuffer | Uint8Array;
  decode?: (data: unknown) => AgUiEvent | AgUiEvent[] | null;
  validate?: boolean;
  maxBufferSize?: number;
  /** Optional interval in milliseconds between client heartbeat frames. Disabled when omitted or <= 0. */
  heartbeatIntervalMs?: number;
  /**
   * Optional liveness timeout in milliseconds after sending a heartbeat frame.
   * When positive, failing to receive any incoming frame within the window fails with `HUI-AI-STREAM-002`.
   */
  heartbeatTimeoutMs?: number;
  /** Heartbeat payload sent on each interval tick. Defaults to `'{"type":"ping"}'`. */
  heartbeatPayload?: string | ArrayBuffer | Uint8Array | (() => string | ArrayBuffer | Uint8Array);
  onError?: (error: HopeUIError) => void;
  webSocketFactory?: (url: string, protocols?: string | string[]) => WebSocketLike;
  reconnect?: AiTransport['reconnect'];
  fetchSnapshot?: AiTransport['fetchSnapshot'];
}

const utf8Encoder = new TextEncoder();

function measureMessageSize(data: unknown): number {
  if (typeof data === 'string') {
    return utf8Encoder.encode(data).byteLength;
  }
  if (data instanceof ArrayBuffer) {
    return data.byteLength;
  }
  if (ArrayBuffer.isView(data)) {
    return data.byteLength;
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return data.size;
  }
  return 0;
}

function defaultDecode(data: unknown): AgUiEvent | null {
  if (typeof data !== 'string') {
    throw new HopeUIError(
      'HUI-AI-STREAM-001',
      'WebSocket default decoder expects UTF-8 JSON text.',
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch (err) {
    throw new HopeUIError('HUI-AI-STREAM-001', 'Failed to parse WebSocket JSON frame.', {
      cause: err,
    });
  }
  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    !Array.isArray(parsed) &&
    ((parsed as { type?: unknown }).type === 'pong' ||
      (parsed as { type?: unknown }).type === 'PONG')
  ) {
    return null;
  }
  return parsed as AgUiEvent;
}

/**
 * Creates a WebSocket streaming transport that sends encoded {@link AiRunInput} frames
 * and yields validated {@link AgUiEvent} messages until completion or closure.
 * Supports optional periodic heartbeat keepalive frames (`heartbeatIntervalMs`) and liveness
 * timeout detection (`heartbeatTimeoutMs`).
 */
export function createWebSocketTransport(options: WebSocketTransportOptions): AiTransport {
  const validate = options.validate ?? true;
  const maxBufferSize = options.maxBufferSize ?? DEFAULT_MAX_BUFFER_SIZE;
  const encode = options.encode ?? ((input: AiRunInput) => JSON.stringify(input));
  const decode = options.decode ?? defaultDecode;
  const heartbeatIntervalMs =
    typeof options.heartbeatIntervalMs === 'number' &&
    Number.isFinite(options.heartbeatIntervalMs) &&
    options.heartbeatIntervalMs > 0
      ? options.heartbeatIntervalMs
      : 0;
  const heartbeatTimeoutMs =
    typeof options.heartbeatTimeoutMs === 'number' &&
    Number.isFinite(options.heartbeatTimeoutMs) &&
    options.heartbeatTimeoutMs > 0
      ? options.heartbeatTimeoutMs
      : 0;
  const resolveHeartbeatPayload = () => {
    if (typeof options.heartbeatPayload === 'function') {
      return options.heartbeatPayload();
    }
    return options.heartbeatPayload ?? '{"type":"ping"}';
  };
  const createSocket =
    options.webSocketFactory ??
    ((url: string, protocols?: string | string[]): WebSocketLike =>
      protocols !== undefined ? new WebSocket(url, protocols) : new WebSocket(url));

  const transport: AiTransport = {
    protocol: 'websocket',
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      if (signal.aborted) {
        throw createAbortError(signal);
      }

      const socket = createSocket(options.url, options.protocols);
      const queue: AgUiEvent[] = [];
      let waiter: (() => void) | null = null;
      let done = false;
      let terminalSeen = false;
      let failure: Error | null = null;
      let consecutiveErrors = 0;
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
      let heartbeatTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

      const clearHeartbeatTimeout = () => {
        if (heartbeatTimeoutTimer !== null) {
          clearTimeout(heartbeatTimeoutTimer);
          heartbeatTimeoutTimer = null;
        }
      };

      const stopHeartbeat = () => {
        if (heartbeatTimer !== null) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        clearHeartbeatTimeout();
      };

      const wake = () => {
        if (waiter) {
          const resolve = waiter;
          waiter = null;
          resolve();
        }
      };

      const fail = (err: Error, closeCode = 1008) => {
        stopHeartbeat();
        if (failure || done) {
          return;
        }
        failure = err;
        done = true;
        try {
          socket.close(closeCode, err.message.slice(0, 100));
        } catch {
          // Socket may already be closed.
        }
        wake();
      };

      const startHeartbeat = () => {
        if (heartbeatIntervalMs <= 0 || heartbeatTimer !== null) {
          return;
        }
        heartbeatTimer = setInterval(() => {
          if (done || signal.aborted || socket.readyState !== 1) {
            stopHeartbeat();
            return;
          }
          try {
            socket.send(resolveHeartbeatPayload());
          } catch (err) {
            fail(
              new HopeUIError(
                'HUI-AI-STREAM-002',
                err instanceof Error ? err.message : 'Failed to send WebSocket heartbeat frame.',
                { cause: err },
              ),
            );
            return;
          }
          if (heartbeatTimeoutMs > 0 && heartbeatTimeoutTimer === null) {
            heartbeatTimeoutTimer = setTimeout(() => {
              heartbeatTimeoutTimer = null;
              fail(
                new HopeUIError(
                  'HUI-AI-STREAM-002',
                  `WebSocket heartbeat timed out after ${heartbeatTimeoutMs} ms.`,
                  { heartbeatTimeoutMs },
                ),
                1001,
              );
            }, heartbeatTimeoutMs);
          }
        }, heartbeatIntervalMs);
      };

      const onOpen = () => {
        if (signal.aborted || done) {
          return;
        }
        try {
          socket.send(encode(input));
          startHeartbeat();
        } catch (err) {
          fail(
            new HopeUIError(
              'HUI-AI-STREAM-002',
              err instanceof Error ? err.message : 'Failed to send WebSocket run input.',
              { cause: err },
            ),
          );
        }
      };

      const onMessage = (event: { data: unknown }) => {
        if (done) {
          return;
        }
        clearHeartbeatTimeout();
        const size = measureMessageSize(event.data);
        if (size > maxBufferSize) {
          const overflowErr = new HopeUIError(
            'HUI-AI-STREAM-003',
            `WebSocket message exceeded maxBufferSize (${maxBufferSize} bytes).`,
            { maxBufferSize, size },
          );
          options.onError?.(overflowErr);
          fail(overflowErr, 1009);
          return;
        }
        try {
          const decoded = decode(event.data);
          if (decoded === null) {
            consecutiveErrors = 0;
            return;
          }
          const items = Array.isArray(decoded) ? decoded : [decoded];
          const validated = items.map((item) =>
            validate ? validateAgUiEvent(item) : coerceUnvalidatedEvent(item),
          );
          consecutiveErrors = 0;
          for (const ev of validated) {
            queue.push(ev);
            if (ev.type === 'RUN_FINISHED' || ev.type === 'RUN_ERROR') {
              terminalSeen = true;
              done = true;
              stopHeartbeat();
            }
          }
          wake();
        } catch (err) {
          const frameErr = isHopeUIError(err)
            ? err
            : new HopeUIError(
                'HUI-AI-STREAM-001',
                err instanceof Error ? err.message : 'Invalid WebSocket event payload.',
                { cause: err },
              );
          consecutiveErrors += 1;
          options.onError?.(frameErr);
          if (consecutiveErrors >= MAX_CONSECUTIVE_FRAME_ERRORS) {
            fail(frameErr, 1008);
          }
        }
      };

      const onSocketError = () => {
        fail(new HopeUIError('HUI-AI-STREAM-002', 'WebSocket transport encountered an error.'));
      };

      const onClose = (event: { code?: number; reason?: string; wasClean?: boolean }) => {
        stopHeartbeat();
        if (done) {
          wake();
          return;
        }
        if (terminalSeen || (event.wasClean === true && event.code === 1000)) {
          done = true;
          wake();
          return;
        }
        fail(
          new HopeUIError(
            'HUI-AI-STREAM-002',
            `WebSocket closed unexpectedly (code ${event.code ?? 'unknown'}).`,
            { code: event.code, reason: event.reason },
          ),
        );
      };

      const onAbort = () => {
        fail(createAbortError(signal), 1000);
      };

      socket.addEventListener('open', onOpen);
      socket.addEventListener('message', onMessage);
      socket.addEventListener('error', onSocketError);
      socket.addEventListener('close', onClose);
      signal.addEventListener('abort', onAbort, { once: true });

      // Handle sockets that are already open when returned by a custom factory.
      if (socket.readyState === 1) {
        onOpen();
      }

      try {
        while (true) {
          while (queue.length > 0) {
            if (signal.aborted) {
              throw createAbortError(signal);
            }
            const next = queue.shift();
            if (next) {
              yield next;
            }
          }
          if (failure) {
            throw failure;
          }
          if (done) {
            return;
          }
          await new Promise<void>((resolve) => {
            waiter = resolve;
          });
        }
      } finally {
        stopHeartbeat();
        signal.removeEventListener('abort', onAbort);
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('message', onMessage);
        socket.removeEventListener('error', onSocketError);
        socket.removeEventListener('close', onClose);
        if (socket.readyState === 0 || socket.readyState === 1) {
          try {
            socket.close(1000, 'Stream finished');
          } catch {
            // Ignore close errors on already-closing sockets.
          }
        }
      }
    },
  };

  if (options.reconnect) {
    transport.reconnect = options.reconnect;
  }
  if (options.fetchSnapshot) {
    transport.fetchSnapshot = options.fetchSnapshot;
  }

  return transport;
}
