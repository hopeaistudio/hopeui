// SPDX-License-Identifier: MIT

import { HopeUIError } from '@hopeui/core';
import { setTransportLastEventIdGetter, setTransportRetryMsGetter } from './internal.js';
import {
  DEFAULT_MAX_BUFFER_SIZE,
  coerceUnvalidatedEvent,
  fetchHttpSnapshot,
  resolveReconnectUrl,
  resolveRequestHeaders,
  streamSseResponse,
  validateAgUiEvent,
} from './sse-shared.js';
import type { AgUiEvent, AiReconnectContext, AiRunInput, AiTransport } from './types.js';

const MAX_TRACKED_RUNS = 128;

interface RunSseMeta {
  lastEventId?: string;
  lastRetryMs?: number;
}

function makeRunKey(threadId: string, runId: string): string {
  return `${threadId}\0${runId}`;
}

/** Configuration options for {@link createAgUiHttpTransport}. */
export interface AgUiHttpTransportOptions {
  url: string;
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  credentials?: RequestCredentials;
  fetch?: typeof globalThis.fetch;
  validate?: boolean;
  maxBufferSize?: number;
  reconnectUrl?: string | ((ctx: AiReconnectContext) => string);
  reconnectMethod?: 'GET' | 'POST';
  snapshotUrl?: string | ((threadId: string) => string);
  onError?: (error: HopeUIError) => void;
}

/**
 * Creates an HTTP POST Server-Sent Events transport speaking the AG-UI 1.0 protocol.
 * Frames are parsed with `eventsource-parser` and validated against `@ag-ui/core/schemas`.
 */
export function createAgUiHttpTransport(options: AgUiHttpTransportOptions): AiTransport {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const credentials = options.credentials ?? 'same-origin';
  const validate = options.validate ?? true;
  const maxBufferSize = options.maxBufferSize ?? DEFAULT_MAX_BUFFER_SIZE;
  const runMetaMap = new Map<string, RunSseMeta>();
  let latestRunKey: string | undefined;

  const setRunMeta = (key: string, meta: RunSseMeta): RunSseMeta => {
    runMetaMap.set(key, meta);
    if (runMetaMap.size > MAX_TRACKED_RUNS) {
      const oldestKey = runMetaMap.keys().next().value;
      if (oldestKey !== undefined && oldestKey !== key) {
        runMetaMap.delete(oldestKey);
      }
    }
    latestRunKey = key;
    return meta;
  };

  const getOrCreateRunMeta = (key: string): RunSseMeta => {
    const existing = runMetaMap.get(key);
    if (existing) {
      latestRunKey = key;
      return existing;
    }
    return setRunMeta(key, {});
  };

  const lookupRunMeta = (threadId?: string, runId?: string): RunSseMeta | undefined => {
    if (threadId !== undefined && runId !== undefined) {
      return runMetaMap.get(makeRunKey(threadId, runId));
    }
    return latestRunKey !== undefined ? runMetaMap.get(latestRunKey) : undefined;
  };

  const parseFrame = (frame: { data: string }): AgUiEvent[] => {
    let decoded: unknown;
    try {
      decoded = JSON.parse(frame.data);
    } catch (err) {
      throw new HopeUIError('HUI-AI-STREAM-001', 'Failed to parse AG-UI SSE JSON frame.', {
        cause: err,
      });
    }
    return [validate ? validateAgUiEvent(decoded) : coerceUnvalidatedEvent(decoded)];
  };

  const transport: AiTransport = {
    protocol: 'ag-ui',
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      const meta = setRunMeta(makeRunKey(input.threadId, input.runId), {});
      const headers = await resolveRequestHeaders(options.headers);
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (!headers.has('Accept')) {
        headers.set('Accept', 'text/event-stream');
      }
      const response = await fetchImpl(options.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(input),
        credentials,
        signal,
      });
      yield* streamSseResponse({
        response,
        signal,
        maxBufferSize,
        onId(id) {
          meta.lastEventId = id;
        },
        onRetry(retryMs) {
          meta.lastRetryMs = retryMs;
        },
        onError: options.onError,
        parseFrame,
      });
    },
  };

  if (options.reconnectUrl !== undefined) {
    const reconnectTarget = options.reconnectUrl;
    const reconnectMethod = options.reconnectMethod ?? 'POST';
    transport.reconnect = async function* (
      ctx: AiReconnectContext,
      signal: AbortSignal,
    ): AsyncIterable<AgUiEvent> {
      const meta = getOrCreateRunMeta(makeRunKey(ctx.threadId, ctx.runId));
      const headers = await resolveRequestHeaders(options.headers);
      if (!headers.has('Accept')) {
        headers.set('Accept', 'text/event-stream');
      }
      const effectiveLastEventId = ctx.lastEventId ?? meta.lastEventId;
      if (effectiveLastEventId !== undefined) {
        headers.set('Last-Event-ID', effectiveLastEventId);
      }
      const init: RequestInit = {
        method: reconnectMethod,
        headers,
        credentials,
        signal,
      };
      if (reconnectMethod === 'POST') {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        init.body = JSON.stringify({ threadId: ctx.threadId, runId: ctx.runId });
      }
      const response = await fetchImpl(resolveReconnectUrl(reconnectTarget, ctx), init);
      yield* streamSseResponse({
        response,
        signal,
        maxBufferSize,
        onId(id) {
          meta.lastEventId = id;
        },
        onRetry(retryMs) {
          meta.lastRetryMs = retryMs;
        },
        onError: options.onError,
        parseFrame,
      });
    };
  }

  if (options.snapshotUrl !== undefined) {
    const snapshotUrl = options.snapshotUrl;
    transport.fetchSnapshot = (threadId, signal) =>
      fetchHttpSnapshot({
        snapshotUrl,
        threadId,
        signal,
        headers: options.headers,
        credentials,
        fetchImpl,
      });
  }

  setTransportLastEventIdGetter(
    transport,
    (threadId, runId) => lookupRunMeta(threadId, runId)?.lastEventId,
  );
  setTransportRetryMsGetter(
    transport,
    (threadId, runId) => lookupRunMeta(threadId, runId)?.lastRetryMs,
  );
  return transport;
}
