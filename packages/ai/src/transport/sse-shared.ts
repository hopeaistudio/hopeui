// SPDX-License-Identifier: MIT

import { EventSchema } from '@ag-ui/core/schemas';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { createParser, type EventSourceMessage } from 'eventsource-parser';
import type { AgUiEvent, AiReconnectContext, AiSnapshotResult, SseEventPayload } from './types.js';

/** Default SSE parser buffer ceiling (1 MiB) before aborting with `HUI-AI-STREAM-003`. */
export const DEFAULT_MAX_BUFFER_SIZE = 1_048_576;

/** Maximum consecutive malformed frames tolerated before terminating the stream. */
export const MAX_CONSECUTIVE_FRAME_ERRORS = 5;

/** Creates a standards-compliant `AbortError` for cancelled transport operations. */
export function createAbortError(signal?: AbortSignal): Error {
  if (signal?.reason instanceof Error) {
    return signal.reason;
  }
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

/** Returns `true` when an error or active signal represents caller-initiated abort. */
export function isAbortFailure(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

/** Resolves static or async header factories into a mutable `Headers` instance. */
export async function resolveRequestHeaders(
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>),
): Promise<Headers> {
  const raw = typeof headers === 'function' ? await headers() : headers;
  return new Headers(raw);
}

/** Validates an unknown payload against the `@ag-ui/core` Zod `EventSchema`. */
export function validateAgUiEvent(raw: unknown): AgUiEvent {
  const parsed = EventSchema.safeParse(raw);
  if (!parsed.success) {
    throw new HopeUIError('HUI-AI-STREAM-001', 'Event failed AG-UI schema validation.', {
      issues: parsed.error.issues,
    });
  }
  return parsed.data as AgUiEvent;
}

/** Coerces a lightly checked object with a string `type` discriminator into an {@link AgUiEvent}. */
export function coerceUnvalidatedEvent(raw: unknown): AgUiEvent {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new HopeUIError('HUI-AI-STREAM-001', 'Event payload must be a JSON object.');
  }
  const record = raw as Record<string, unknown>;
  if (typeof record.type !== 'string' || record.type.length === 0) {
    throw new HopeUIError('HUI-AI-STREAM-001', 'Event payload is missing a string "type" field.');
  }
  return record as AgUiEvent;
}

/** Options controlling shared HTTP SSE frame decoding and validation. */
export interface StreamSseOptions {
  response: Response;
  signal: AbortSignal;
  maxBufferSize?: number;
  onId?: (id: string) => void;
  onRetry?: (retryMs: number) => void;
  onError?: (error: HopeUIError) => void;
  parseFrame: (frame: SseEventPayload) => AgUiEvent[];
}

/** Streams and parses an HTTP `text/event-stream` response into validated {@link AgUiEvent} objects. */
export async function* streamSseResponse(options: StreamSseOptions): AsyncGenerator<AgUiEvent> {
  const { response, signal, onId, onRetry, onError, parseFrame } = options;
  const maxBufferSize = options.maxBufferSize ?? DEFAULT_MAX_BUFFER_SIZE;

  if (!response.ok) {
    throw new HopeUIError(
      'HUI-AI-STREAM-002',
      `HTTP ${response.status} ${response.statusText || 'Error'} while opening stream.`,
      { status: response.status, statusText: response.statusText },
    );
  }

  if (!response.body) {
    throw new HopeUIError('HUI-AI-STREAM-002', 'SSE response did not include a readable body.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const queue: AgUiEvent[] = [];
  let fatalError: HopeUIError | null = null;
  let consecutiveErrors = 0;

  const parser = createParser({
    maxBufferSize,
    onId(id: string) {
      onId?.(id);
    },
    onRetry(retryMs: number) {
      onRetry?.(retryMs);
    },
    onEvent(message: EventSourceMessage) {
      if (fatalError) {
        return;
      }
      try {
        const mapped = parseFrame({
          event: message.event,
          id: message.id,
          data: message.data,
        });
        consecutiveErrors = 0;
        for (const ev of mapped) {
          queue.push(ev);
        }
      } catch (err) {
        const streamErr = isHopeUIError(err)
          ? err
          : new HopeUIError(
              'HUI-AI-STREAM-001',
              err instanceof Error ? err.message : 'Failed to parse SSE event frame.',
              { cause: err },
            );
        consecutiveErrors += 1;
        onError?.(streamErr);
        if (consecutiveErrors >= MAX_CONSECUTIVE_FRAME_ERRORS) {
          fatalError = streamErr;
        }
      }
    },
    onError(parseError) {
      if (fatalError) {
        return;
      }
      if (parseError.type === 'max-buffer-size-exceeded') {
        const overflowErr = new HopeUIError(
          'HUI-AI-STREAM-003',
          `SSE frame buffer exceeded maxBufferSize (${maxBufferSize} bytes).`,
          { maxBufferSize },
        );
        onError?.(overflowErr);
        fatalError = overflowErr;
        return;
      }
      const frameErr = new HopeUIError('HUI-AI-STREAM-001', parseError.message, {
        field: parseError.field,
      });
      consecutiveErrors += 1;
      onError?.(frameErr);
      if (consecutiveErrors >= MAX_CONSECUTIVE_FRAME_ERRORS) {
        fatalError = frameErr;
      }
    },
  });

  const handleAbort = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', handleAbort, { once: true });

  try {
    while (true) {
      if (signal.aborted) {
        throw createAbortError(signal);
      }

      const { done, value } = await reader.read();

      if (signal.aborted) {
        throw createAbortError(signal);
      }

      if (done) {
        const trailing = decoder.decode();
        if (trailing.length > 0 && !fatalError) {
          try {
            parser.feed(trailing);
          } catch {
            // Parser already terminated via onError(max-buffer-size-exceeded).
          }
        }
        parser.reset();
        while (queue.length > 0) {
          const next = queue.shift();
          if (next) {
            yield next;
          }
        }
        if (fatalError) {
          throw fatalError;
        }
        return;
      }

      const chunk = decoder.decode(value, { stream: true });
      if (chunk.length > 0 && !fatalError) {
        try {
          parser.feed(chunk);
        } catch (err) {
          if (!fatalError) {
            fatalError = new HopeUIError(
              'HUI-AI-STREAM-003',
              err instanceof Error ? err.message : 'SSE parser terminated due to buffer overflow.',
              { maxBufferSize },
            );
          }
        }
      }

      while (queue.length > 0) {
        if (signal.aborted) {
          throw createAbortError(signal);
        }
        const next = queue.shift();
        if (next) {
          yield next;
        }
      }

      if (fatalError) {
        throw fatalError;
      }
    }
  } finally {
    signal.removeEventListener('abort', handleAbort);
    try {
      reader.releaseLock();
    } catch {
      // Lock may already be released after cancellation.
    }
  }
}

/** Resolves a static or contextual reconnect URL. */
export function resolveReconnectUrl(
  target: string | ((ctx: AiReconnectContext) => string),
  ctx: AiReconnectContext,
): string {
  return typeof target === 'function' ? target(ctx) : target;
}

/** Fetches a JSON thread snapshot from the configured snapshot endpoint. */
export async function fetchHttpSnapshot(options: {
  snapshotUrl: string | ((threadId: string) => string);
  threadId: string;
  signal: AbortSignal;
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  credentials?: RequestCredentials;
  fetchImpl: typeof globalThis.fetch;
}): Promise<AiSnapshotResult> {
  const url =
    typeof options.snapshotUrl === 'function'
      ? options.snapshotUrl(options.threadId)
      : options.snapshotUrl;
  const headers = await resolveRequestHeaders(options.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  const response = await options.fetchImpl(url, {
    method: 'GET',
    headers,
    credentials: options.credentials ?? 'same-origin',
    signal: options.signal,
  });
  if (!response.ok) {
    throw new HopeUIError(
      'HUI-AI-STREAM-002',
      `Snapshot request failed with HTTP ${response.status}.`,
      { status: response.status, statusText: response.statusText },
    );
  }
  return (await response.json()) as AiSnapshotResult;
}
