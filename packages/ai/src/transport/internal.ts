// SPDX-License-Identifier: MIT

import type { AiTransport, ResilienceStatus } from './types.js';

const LAST_EVENT_ID_GETTER = Symbol.for('hopeui.ai.transport.lastEventIdGetter');
const RETRY_MS_GETTER = Symbol.for('hopeui.ai.transport.retryMsGetter');
const STATUS_SUBSCRIBER = Symbol.for('hopeui.ai.transport.statusSubscriber');

type LastEventIdGetter = (threadId?: string, runId?: string) => string | undefined;
type RetryMsGetter = (threadId?: string, runId?: string) => number | undefined;
type StatusListener = (status: ResilienceStatus) => void;
type StatusSubscriber = (listener: StatusListener) => () => void;

type AnnotatedTransport = AiTransport & {
  [LAST_EVENT_ID_GETTER]?: LastEventIdGetter;
  [RETRY_MS_GETTER]?: RetryMsGetter;
  [STATUS_SUBSCRIBER]?: StatusSubscriber;
};

/** Attaches an internal per-run last-event-id getter to an {@link AiTransport} instance. */
export function setTransportLastEventIdGetter(
  transport: AiTransport,
  getter: LastEventIdGetter,
): void {
  Object.defineProperty(transport, LAST_EVENT_ID_GETTER, {
    value: getter,
    enumerable: false,
    configurable: true,
  });
}

/** Reads the most recent SSE `id:` recorded by an {@link AiTransport} for a run, if any. */
export function getTransportLastEventId(
  transport: AiTransport,
  threadId?: string,
  runId?: string,
): string | undefined {
  const getter = (transport as AnnotatedTransport)[LAST_EVENT_ID_GETTER];
  return typeof getter === 'function' ? getter(threadId, runId) : undefined;
}

/** Attaches an internal per-run SSE `retry:` interval getter to an {@link AiTransport} instance. */
export function setTransportRetryMsGetter(transport: AiTransport, getter: RetryMsGetter): void {
  Object.defineProperty(transport, RETRY_MS_GETTER, {
    value: getter,
    enumerable: false,
    configurable: true,
  });
}

/** Reads the most recent SSE `retry:` delay (ms) recorded by an {@link AiTransport} for a run. */
export function getTransportRetryMs(
  transport: AiTransport,
  threadId?: string,
  runId?: string,
): number | undefined {
  const getter = (transport as AnnotatedTransport)[RETRY_MS_GETTER];
  return typeof getter === 'function' ? getter(threadId, runId) : undefined;
}

/** Attaches an internal resilience connection status subscriber to an {@link AiTransport}. */
export function setTransportStatusSubscriber(
  transport: AiTransport,
  subscriber: StatusSubscriber,
): void {
  Object.defineProperty(transport, STATUS_SUBSCRIBER, {
    value: subscriber,
    enumerable: false,
    configurable: true,
  });
}

/** Subscribes to resilience connection status transitions on an {@link AiTransport}, when supported. */
export function subscribeTransportStatus(
  transport: AiTransport,
  listener: StatusListener,
): (() => void) | undefined {
  const subscriber = (transport as AnnotatedTransport)[STATUS_SUBSCRIBER];
  return typeof subscriber === 'function' ? subscriber(listener) : undefined;
}
