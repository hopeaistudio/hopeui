// SPDX-License-Identifier: MIT

import { EventType } from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import {
  getTransportLastEventId,
  getTransportRetryMs,
  setTransportLastEventIdGetter,
  setTransportRetryMsGetter,
  setTransportStatusSubscriber,
} from './internal.js';
import { createAbortError, isAbortFailure } from './sse-shared.js';
import type {
  AgUiEvent,
  AiRunInput,
  AiTransport,
  ResilienceOptions,
  ResilienceStatus,
} from './types.js';

const DEFAULT_INITIAL_DELAY_MS = 1_000;
const DEFAULT_MAX_DELAY_MS = 30_000;
const DEFAULT_JITTER = 0.2;
const DEFAULT_MAX_ATTEMPTS = 8;
const DEFAULT_SNAPSHOT_INTERVAL_MS = 5_000;
const DEFAULT_SNAPSHOT_MAX_DURATION_MS = 120_000;

function isUnauthorizedError(error: unknown): boolean {
  if (isHopeUIError(error) && error.details?.status === 401) {
    return true;
  }
  if (typeof error === 'object' && error !== null && 'status' in error) {
    return (error as { status?: unknown }).status === 401;
  }
  return false;
}

function readHttpStatus(error: unknown): number | undefined {
  if (isHopeUIError(error) && typeof error.details?.status === 'number') {
    return error.details.status;
  }
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') {
      return status;
    }
  }
  return undefined;
}

function isFatalNonRetryableError(error: unknown): boolean {
  if (
    isHopeUIError(error, 'HUI-AI-STREAM-001') ||
    isHopeUIError(error, 'HUI-AI-STREAM-003') ||
    isHopeUIError(error, 'HUI-AI-ADAPTER-001')
  ) {
    return true;
  }
  const status = readHttpStatus(error);
  if (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 401 &&
    status !== 408 &&
    status !== 429
  ) {
    return true;
  }
  return false;
}

function computeBackoffDelay(
  attemptIndex: number,
  initialDelayMs: number,
  maxDelayMs: number,
  jitter: number,
  random: () => number,
): number {
  const base = Math.min(maxDelayMs, initialDelayMs * 2 ** attemptIndex);
  if (jitter <= 0) {
    return base;
  }
  const factor = 1 + (random() * 2 - 1) * jitter;
  return Math.max(0, Math.round(base * factor));
}

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(createAbortError(signal));
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(createAbortError(signal));
    };
    const timer = globalThis.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Wraps an {@link AiTransport} with an 8-state resilience controller (`idle`, `connecting`,
 * `streaming`, `refreshing`, `reconnecting`, `polling`, `cancelled`, `error`) supporting:
 * single-flight HTTP 401 refresh (`onUnauthorized`), initial-connect vs mid-stream reconnect
 * channel selection, jittered exponential backoff with SSE `retry:` floor support, premature
 * EOF recovery, and bounded snapshot polling fallback (`fetchSnapshot`).
 */
export function withResilience(
  transport: AiTransport,
  options: ResilienceOptions = {},
): AiTransport {
  const initialDelayMs = options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  const jitter = options.jitter ?? DEFAULT_JITTER;
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const snapshotIntervalMs = options.snapshotIntervalMs ?? DEFAULT_SNAPSHOT_INTERVAL_MS;
  const snapshotMaxDurationMs = options.snapshotMaxDurationMs ?? DEFAULT_SNAPSHOT_MAX_DURATION_MS;
  const random = options.random ?? Math.random;

  const statusListeners = new Set<(status: ResilienceStatus) => void>();
  let currentStatus: ResilienceStatus = 'idle';
  let inFlightRefresh: Promise<boolean> | null = null;

  const runSingleFlightRefresh = (): Promise<boolean> => {
    if (!options.onUnauthorized) {
      return Promise.resolve(false);
    }
    if (!inFlightRefresh) {
      const refreshFn = options.onUnauthorized;
      inFlightRefresh = Promise.resolve()
        .then(() => refreshFn())
        .then((ok) => Boolean(ok))
        .catch(() => false)
        .finally(() => {
          inFlightRefresh = null;
        });
    }
    return inFlightRefresh;
  };

  const awaitRefresh = (signal: AbortSignal): Promise<boolean> => {
    const refreshPromise = runSingleFlightRefresh();
    if (signal.aborted) {
      return Promise.reject(createAbortError(signal));
    }
    return new Promise<boolean>((resolve, reject) => {
      const onAbort = () => {
        reject(createAbortError(signal));
      };
      signal.addEventListener('abort', onAbort, { once: true });
      refreshPromise.then(
        (ok) => {
          signal.removeEventListener('abort', onAbort);
          resolve(ok);
        },
        (err: unknown) => {
          signal.removeEventListener('abort', onAbort);
          reject(err);
        },
      );
    });
  };

  const setStatus = (next: ResilienceStatus) => {
    if (currentStatus === next) {
      return;
    }
    currentStatus = next;
    options.onStatusChange?.(next);
    for (const listener of statusListeners) {
      listener(next);
    }
  };

  async function* pollUntilFinished(
    threadId: string,
    signal: AbortSignal,
  ): AsyncGenerator<AgUiEvent> {
    if (!transport.fetchSnapshot) {
      setStatus('error');
      throw new HopeUIError(
        'HUI-AI-STREAM-002',
        'Snapshot polling requested without fetchSnapshot support.',
      );
    }
    setStatus('polling');
    const startedAt = Date.now();

    while (true) {
      if (signal.aborted) {
        setStatus('cancelled');
        return;
      }

      try {
        const snapshot = await transport.fetchSnapshot(threadId, signal);
        if (signal.aborted) {
          setStatus('cancelled');
          return;
        }
        yield {
          type: EventType.MESSAGES_SNAPSHOT,
          messages: snapshot.messages,
        } as AgUiEvent;
        if (snapshot.state !== undefined) {
          yield {
            type: EventType.STATE_SNAPSHOT,
            snapshot: snapshot.state,
          } as AgUiEvent;
        }
        if (snapshot.finished) {
          setStatus('idle');
          return;
        }
      } catch (err) {
        if (isAbortFailure(err, signal)) {
          setStatus('cancelled');
          return;
        }
        if (Date.now() - startedAt >= snapshotMaxDurationMs) {
          setStatus('error');
          throw new HopeUIError(
            'HUI-AI-STREAM-002',
            `Snapshot polling failed and exceeded ${snapshotMaxDurationMs}ms limit.`,
            { snapshotMaxDurationMs, cause: err },
          );
        }
      }

      const elapsed = Date.now() - startedAt;
      if (elapsed >= snapshotMaxDurationMs) {
        setStatus('error');
        throw new HopeUIError(
          'HUI-AI-STREAM-002',
          `Snapshot polling exceeded ${snapshotMaxDurationMs}ms limit.`,
          { snapshotMaxDurationMs },
        );
      }

      const waitMs = Math.min(snapshotIntervalMs, snapshotMaxDurationMs - elapsed);
      try {
        await abortableSleep(waitMs, signal);
      } catch (err) {
        if (isAbortFailure(err, signal)) {
          setStatus('cancelled');
          return;
        }
        throw err;
      }

      if (Date.now() - startedAt >= snapshotMaxDurationMs) {
        setStatus('error');
        throw new HopeUIError(
          'HUI-AI-STREAM-002',
          `Snapshot polling exceeded ${snapshotMaxDurationMs}ms limit.`,
          { snapshotMaxDurationMs },
        );
      }
    }
  }

  const wrapped: AiTransport = {
    protocol: transport.protocol,
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      if (signal.aborted) {
        setStatus('cancelled');
        return;
      }

      let attempt = 0;
      let hasRefreshed = false;
      let streamEstablished = false;

      setStatus('connecting');

      while (true) {
        if (signal.aborted) {
          setStatus('cancelled');
          return;
        }

        try {
          const stream =
            streamEstablished && transport.reconnect
              ? transport.reconnect(
                  {
                    threadId: input.threadId,
                    runId: input.runId,
                    lastEventId: getTransportLastEventId(transport, input.threadId, input.runId),
                  },
                  signal,
                )
              : transport.run(input, signal);

          for await (const event of stream) {
            if (signal.aborted) {
              setStatus('cancelled');
              return;
            }
            streamEstablished = true;
            attempt = 0;
            hasRefreshed = false;
            setStatus('streaming');
            yield event;
            if (event.type === EventType.RUN_FINISHED || event.type === EventType.RUN_ERROR) {
              setStatus('idle');
              return;
            }
          }

          if (signal.aborted) {
            setStatus('cancelled');
            return;
          }
          throw new HopeUIError('HUI-AI-STREAM-002', 'Stream ended before RUN_FINISHED.');
        } catch (err) {
          if (isAbortFailure(err, signal)) {
            setStatus('cancelled');
            return;
          }

          if (isFatalNonRetryableError(err)) {
            setStatus('error');
            throw err;
          }

          if (isUnauthorizedError(err)) {
            if (!options.onUnauthorized || hasRefreshed) {
              setStatus('error');
              throw new HopeUIError(
                'HUI-AI-STREAM-002',
                'Stream request was rejected with HTTP 401 and could not be refreshed.',
                { status: 401 },
              );
            }
            hasRefreshed = true;
            setStatus('refreshing');
            let refreshed: boolean;
            try {
              refreshed = await awaitRefresh(signal);
            } catch (refreshErr) {
              if (isAbortFailure(refreshErr, signal)) {
                setStatus('cancelled');
                return;
              }
              refreshed = false;
            }
            if (signal.aborted) {
              setStatus('cancelled');
              return;
            }
            if (!refreshed) {
              setStatus('error');
              throw new HopeUIError(
                'HUI-AI-STREAM-002',
                'Token refresh declined after HTTP 401 response.',
                { status: 401 },
              );
            }
            setStatus('connecting');
            continue;
          }

          // Stream disconnected abnormally or ended prematurely before RUN_FINISHED.
          if (transport.reconnect) {
            if (attempt >= maxAttempts) {
              if (transport.fetchSnapshot) {
                yield* pollUntilFinished(input.threadId, signal);
                return;
              }
              setStatus('error');
              throw new HopeUIError(
                'HUI-AI-STREAM-002',
                `Stream reconnect exhausted ${maxAttempts} attempts.`,
                { attempts: maxAttempts, cause: err },
              );
            }
            setStatus('reconnecting');
            const backoffDelayMs = computeBackoffDelay(
              attempt,
              initialDelayMs,
              maxDelayMs,
              jitter,
              random,
            );
            const serverRetryMs = getTransportRetryMs(transport, input.threadId, input.runId);
            const retryFloorCeiling = Math.max(maxDelayMs, 60_000);
            const delayMs =
              serverRetryMs !== undefined &&
              Number.isFinite(serverRetryMs) &&
              serverRetryMs > backoffDelayMs
                ? Math.min(serverRetryMs, retryFloorCeiling)
                : backoffDelayMs;
            attempt += 1;
            try {
              await abortableSleep(delayMs, signal);
            } catch (sleepErr) {
              if (isAbortFailure(sleepErr, signal)) {
                setStatus('cancelled');
                return;
              }
              throw sleepErr;
            }
            continue;
          }

          if (transport.fetchSnapshot) {
            yield* pollUntilFinished(input.threadId, signal);
            return;
          }

          setStatus('error');
          throw isHopeUIError(err, 'HUI-AI-STREAM-002')
            ? err
            : new HopeUIError(
                'HUI-AI-STREAM-002',
                err instanceof Error ? err.message : 'Stream disconnected unexpectedly.',
                { cause: err },
              );
        }
      }
    },
  };

  if (transport.reconnect) {
    wrapped.reconnect = transport.reconnect.bind(transport);
  }
  if (transport.fetchSnapshot) {
    wrapped.fetchSnapshot = transport.fetchSnapshot.bind(transport);
  }

  setTransportLastEventIdGetter(wrapped, (threadId, runId) =>
    getTransportLastEventId(transport, threadId, runId),
  );
  setTransportRetryMsGetter(wrapped, (threadId, runId) =>
    getTransportRetryMs(transport, threadId, runId),
  );
  setTransportStatusSubscriber(wrapped, (listener) => {
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  });

  return wrapped;
}
