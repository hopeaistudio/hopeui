// SPDX-License-Identifier: MIT

import { EventType } from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createAgUiHttpTransport,
  createPostSseTransport,
  createWebSocketTransport,
  withResilience,
  type AgUiEvent,
  type AiRunInput,
  type AiTransport,
  type ResilienceStatus,
  type WebSocketLike,
} from '../transport/index.js';

const BASE_INPUT: AiRunInput = {
  threadId: 'thread-1',
  runId: 'run-1',
  messages: [{ id: 'u1', role: 'user', content: 'Hello' }],
  tools: [],
  context: [],
};

function makeChunkedSseResponse(payload: string, chunkSize = 7, status = 200): Response {
  const bytes = new TextEncoder().encode(payload);
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + chunkSize));
      offset += chunkSize;
    },
  });
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

async function collectEvents(iterable: AsyncIterable<AgUiEvent>): Promise<AgUiEvent[]> {
  const out: AgUiEvent[] = [];
  for await (const ev of iterable) {
    out.push(ev);
  }
  return out;
}

function failingStream(error: Error): AsyncIterable<AgUiEvent> {
  return {
    [Symbol.asyncIterator]() {
      return {
        next() {
          return Promise.reject(error);
        },
      };
    },
  };
}

class MockWebSocket implements WebSocketLike {
  readyState = 0;
  sent: unknown[] = [];
  closedWith: { code?: number; reason?: string } | null = null;
  private openListeners = new Set<() => void>();
  private messageListeners = new Set<(event: { data: unknown }) => void>();
  private errorListeners = new Set<(event: unknown) => void>();
  private closeListeners = new Set<
    (event: { code?: number; reason?: string; wasClean?: boolean }) => void
  >();

  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.readyState = 3;
    this.closedWith = { code, reason };
  }

  addEventListener(type: 'open', listener: () => void): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  addEventListener(type: 'error', listener: (event: unknown) => void): void;
  addEventListener(
    type: 'close',
    listener: (event: { code?: number; reason?: string; wasClean?: boolean }) => void,
  ): void;
  addEventListener(type: 'open' | 'message' | 'error' | 'close', listener: unknown): void {
    if (type === 'open') {
      this.openListeners.add(listener as () => void);
    } else if (type === 'message') {
      this.messageListeners.add(listener as (event: { data: unknown }) => void);
    } else if (type === 'error') {
      this.errorListeners.add(listener as (event: unknown) => void);
    } else {
      this.closeListeners.add(
        listener as (event: { code?: number; reason?: string; wasClean?: boolean }) => void,
      );
    }
  }

  removeEventListener(type: 'open', listener: () => void): void;
  removeEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  removeEventListener(type: 'error', listener: (event: unknown) => void): void;
  removeEventListener(
    type: 'close',
    listener: (event: { code?: number; reason?: string; wasClean?: boolean }) => void,
  ): void;
  removeEventListener(type: 'open' | 'message' | 'error' | 'close', listener: unknown): void {
    if (type === 'open') {
      this.openListeners.delete(listener as () => void);
    } else if (type === 'message') {
      this.messageListeners.delete(listener as (event: { data: unknown }) => void);
    } else if (type === 'error') {
      this.errorListeners.delete(listener as (event: unknown) => void);
    } else {
      this.closeListeners.delete(
        listener as (event: { code?: number; reason?: string; wasClean?: boolean }) => void,
      );
    }
  }

  emitOpen(): void {
    this.readyState = 1;
    for (const fn of [...this.openListeners]) {
      fn();
    }
  }

  emitMessage(data: unknown): void {
    for (const fn of [...this.messageListeners]) {
      fn({ data });
    }
  }

  emitError(): void {
    for (const fn of [...this.errorListeners]) {
      fn(new Error('socket error'));
    }
  }

  emitClose(code = 1000, reason = '', wasClean = true): void {
    this.readyState = 3;
    for (const fn of [...this.closeListeners]) {
      fn({ code, reason, wasClean });
    }
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createAgUiHttpTransport', () => {
  it('parses 7-byte chunked SSE frames with CRLF, multi-line data, UTF-8, and event ids', async () => {
    const utf8Text = 'Caf\u00e9 \u2014 \u2603';
    const rawSse = [
      'id: evt-1\r\n',
      `data: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' })}\r\n\r\n`,
      'id: evt-2\r\n',
      'data: {\r\n',
      `data:   "type": "TEXT_MESSAGE_CONTENT",\r\n`,
      `data:   "messageId": "m1",\r\n`,
      `data:   "delta": ${JSON.stringify(utf8Text)}\r\n`,
      'data: }\r\n\r\n',
      'id: evt-3\r\n',
      `data: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' })}\r\n\r\n`,
    ].join('');

    let capturedInit: RequestInit | undefined;
    const fetchMock: typeof fetch = vi.fn(async (_url, init) => {
      capturedInit = init;
      return makeChunkedSseResponse(rawSse, 7);
    });

    const transport = createAgUiHttpTransport({
      url: 'https://api.example.test/agent',
      headers: async () => ({ 'X-Custom': 'yes' }),
      fetch: fetchMock,
    });

    expect(transport.protocol).toBe('ag-ui');
    expect(transport.reconnect).toBeUndefined();
    expect(transport.fetchSnapshot).toBeUndefined();

    const events = await collectEvents(transport.run(BASE_INPUT, new AbortController().signal));
    expect(events).toHaveLength(3);
    expect(events[0].type).toBe(EventType.RUN_STARTED);
    expect(events[1]).toMatchObject({
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: 'm1',
      delta: utf8Text,
    });
    expect(events[2].type).toBe(EventType.RUN_FINISHED);
    expect(capturedInit?.credentials).toBe('same-origin');
    const hdrs = new Headers(capturedInit?.headers);
    expect(hdrs.get('Accept')).toBe('text/event-stream');
    expect(hdrs.get('Content-Type')).toBe('application/json');
    expect(hdrs.get('X-Custom')).toBe('yes');
  });

  it('supports reconnectUrl (POST & GET with Last-Event-ID) and snapshotUrl', async () => {
    const seenRequests: Array<{ url: string; method?: string; lastEventId: string | null }> = [];
    const fetchMock: typeof fetch = vi.fn(async (url, init) => {
      const headers = new Headers(init?.headers);
      seenRequests.push({
        url: String(url),
        method: init?.method,
        lastEventId: headers.get('Last-Event-ID'),
      });
      if (String(url).includes('/snapshot')) {
        return new Response(
          JSON.stringify({
            messages: [{ id: 'a1', role: 'assistant', content: 'Snapshot reply' }],
            state: { count: 1 },
            finished: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return makeChunkedSseResponse(
        `id: ev-9\ndata: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' })}\n\n`,
      );
    });

    const postReconnect = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      reconnectUrl: (ctx) => `https://api.example.test/reconnect/${ctx.runId}`,
      snapshotUrl: (threadId) => `https://api.example.test/snapshot/${threadId}`,
      fetch: fetchMock,
    });

    const recEvents = await collectEvents(
      postReconnect.reconnect!(
        { threadId: 'thread-1', runId: 'run-1', lastEventId: 'ev-4' },
        new AbortController().signal,
      ),
    );
    expect(recEvents).toHaveLength(1);

    const snap = await postReconnect.fetchSnapshot!('thread-1', new AbortController().signal);
    expect(snap.finished).toBe(true);
    expect(snap.state).toEqual({ count: 1 });

    const getReconnect = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      reconnectUrl: 'https://api.example.test/reconnect',
      reconnectMethod: 'GET',
      fetch: fetchMock,
    });
    await collectEvents(
      getReconnect.reconnect!(
        { threadId: 'thread-1', runId: 'run-1', lastEventId: 'ev-5' },
        new AbortController().signal,
      ),
    );

    expect(seenRequests[0]).toEqual({
      url: 'https://api.example.test/reconnect/run-1',
      method: 'POST',
      lastEventId: 'ev-4',
    });
    expect(seenRequests[2]).toEqual({
      url: 'https://api.example.test/reconnect',
      method: 'GET',
      lastEventId: 'ev-5',
    });
  });

  it('throws HUI-AI-STREAM-002 on non-OK HTTP or missing body, and supports validate: false', async () => {
    const errTransport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      fetch: vi.fn(async () => new Response('unauthorized', { status: 401 })),
      snapshotUrl: 'https://api.example.test/snap',
    });

    await expect(
      collectEvents(errTransport.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));

    await expect(
      errTransport.fetchSnapshot!('thread-1', new AbortController().signal),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));

    const emptyBodyTransport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    });
    await expect(
      collectEvents(emptyBodyTransport.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));

    const unvalidated = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      validate: false,
      fetch: vi.fn(async () =>
        makeChunkedSseResponse('data: {"type":"CUSTOM_VENDOR","extra":1}\n\n'),
      ),
    });
    const evs = await collectEvents(unvalidated.run(BASE_INPUT, new AbortController().signal));
    expect(evs).toEqual([{ type: 'CUSTOM_VENDOR', extra: 1 }]);
  });

  it('discards <5 malformed frames, resets counter on valid frame, and terminates on 5 consecutive errors', async () => {
    const reported: HopeUIError[] = [];
    const mixedSse = [
      'data: not-json\n\n',
      'data: {"type":"UNKNOWN_TYPE"}\n\n',
      `data: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId: 't1', runId: 'r1' })}\n\n`,
      'data: {broken\n\n',
      `data: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 't1', runId: 'r1' })}\n\n`,
    ].join('');

    const okTransport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      fetch: vi.fn(async () => makeChunkedSseResponse(mixedSse, 13)),
      onError: (e) => reported.push(e),
    });
    const events = await collectEvents(okTransport.run(BASE_INPUT, new AbortController().signal));
    expect(events).toHaveLength(2);
    expect(reported).toHaveLength(3);
    expect(reported.every((e) => e.code === 'HUI-AI-STREAM-001')).toBe(true);

    const fatalSse = Array.from({ length: 5 }, () => 'data: {bad-json\n\n').join('');
    const fatalTransport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      fetch: vi.fn(async () => makeChunkedSseResponse(fatalSse, 11)),
    });
    await expect(
      collectEvents(fatalTransport.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-001'));
  });

  it('aborts immediately with HUI-AI-STREAM-003 when SSE frame exceeds maxBufferSize', async () => {
    const errors: HopeUIError[] = [];
    const hugeLine = `data: ${'a'.repeat(512)}\n\n`;
    const transport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      maxBufferSize: 128,
      fetch: vi.fn(async () => makeChunkedSseResponse(hugeLine, 32)),
      onError: (e) => errors.push(e),
    });

    await expect(
      collectEvents(transport.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-003'));
    expect(errors.some((e) => e.code === 'HUI-AI-STREAM-003')).toBe(true);
  });

  it('respects caller headers, supports mid-stream abort, and passes recorded SSE id to withResilience reconnect', async () => {
    // Caller-supplied Accept/Content-Type and mid-stream abort
    const ac = new AbortController();
    const slowBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            `id: evt-mid\ndata: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId: 't', runId: 'r' })}\n\n`,
          ),
        );
      },
    });
    const abortTransport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
      fetch: vi.fn(async () => new Response(slowBody, { status: 200 })),
    });
    await expect(
      (async () => {
        for await (const _ev of abortTransport.run(BASE_INPUT, ac.signal)) {
          void _ev;
          ac.abort();
        }
      })(),
    ).rejects.toMatchObject({ name: 'AbortError' });

    // withResilience forwards recorded SSE id: to reconnect Last-Event-ID
    vi.useFakeTimers();
    let call = 0;
    let reconnectLastId: string | null = null;
    let pullStep = 0;
    const dropBody = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pullStep === 0) {
          pullStep += 1;
          controller.enqueue(
            new TextEncoder().encode(
              `id: evt-77\ndata: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' })}\n\n`,
            ),
          );
          return;
        }
        controller.error(new Error('tcp reset'));
      },
    });
    const sseWithReconnect = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      reconnectUrl: 'https://api.example.test/reconnect',
      fetch: vi.fn(async (_u, init) => {
        call += 1;
        if (call === 1) {
          return new Response(dropBody, { status: 200 });
        }
        reconnectLastId = new Headers(init?.headers).get('Last-Event-ID');
        return makeChunkedSseResponse(
          `data: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' })}\n\n`,
        );
      }),
    });
    const resilient = withResilience(sseWithReconnect, { initialDelayMs: 50, jitter: 0 });
    const promise = collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    await vi.advanceTimersByTimeAsync(100);
    const evs = await promise;
    expect(evs.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(reconnectLastId).toBe('evt-77');
  });
});

describe('createPostSseTransport', () => {
  it('maps custom SSE frames into single, array, or skipped events and supports reconnect/snapshot', async () => {
    const sse = [
      'event: ping\ndata: keepalive\n\n',
      'event: chunk\nid: c1\ndata: {"text":"hi"}\n\n',
      'event: batch\ndata: done\n\n',
    ].join('');

    const fetchMock: typeof fetch = vi.fn(async (url) => {
      if (String(url).includes('/snap')) {
        return new Response(JSON.stringify({ messages: [], finished: true }), { status: 200 });
      }
      return makeChunkedSseResponse(sse, 9);
    });

    const transport = createPostSseTransport({
      url: 'https://api.example.test/custom',
      reconnectUrl: 'https://api.example.test/custom/reconnect',
      snapshotUrl: 'https://api.example.test/snap',
      encodeBody: (input) => JSON.stringify({ prompt: input.messages[0]?.content }),
      fetch: fetchMock,
      mapEvent(frame) {
        if (frame.event === 'ping') {
          return null;
        }
        if (frame.event === 'chunk') {
          const parsed = JSON.parse(frame.data) as { text: string };
          return {
            type: EventType.TEXT_MESSAGE_CHUNK,
            messageId: 'm1',
            delta: parsed.text,
          };
        }
        return [
          { type: EventType.TEXT_MESSAGE_END, messageId: 'm1' },
          { type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' },
        ];
      },
    });

    expect(transport.protocol).toBe('post-sse');
    const events = await collectEvents(transport.run(BASE_INPUT, new AbortController().signal));
    expect(events.map((e) => e.type)).toEqual([
      EventType.TEXT_MESSAGE_CHUNK,
      EventType.TEXT_MESSAGE_END,
      EventType.RUN_FINISHED,
    ]);

    const recEvents = await collectEvents(
      transport.reconnect!(
        { threadId: 'thread-1', runId: 'run-1', lastEventId: 'c1' },
        new AbortController().signal,
      ),
    );
    expect(recEvents).toHaveLength(3);

    const snap = await transport.fetchSnapshot!('thread-1', new AbortController().signal);
    expect(snap.finished).toBe(true);
  });

  it('handles unvalidated coerce errors, throwing mapEvent, and GET reconnect without lastEventId', async () => {
    const sseBad = [
      'data: "bad"\n\n',
      'data: {}\n\n',
      'data: {"type":""}\n\n',
      'data: throw\n\n',
      'data: 123\n\n',
    ].join('');

    const badPostSse = createPostSseTransport({
      url: 'https://api.example.test/custom',
      validate: false,
      reconnectUrl: 'https://api.example.test/custom/rec',
      reconnectMethod: 'GET',
      fetch: vi.fn(async () => makeChunkedSseResponse(sseBad, 10)),
      mapEvent(frame) {
        if (frame.data === 'throw') {
          throw new Error('mapper exploded');
        }
        return JSON.parse(frame.data) as AgUiEvent;
      },
    });
    await expect(
      collectEvents(badPostSse.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-001'));

    const getPostSse = createPostSseTransport({
      url: 'https://api.example.test/custom',
      reconnectUrl: 'https://api.example.test/custom/rec',
      reconnectMethod: 'GET',
      fetch: vi.fn(async () =>
        makeChunkedSseResponse(
          `data: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' })}\n\n`,
        ),
      ),
      mapEvent: (frame) => JSON.parse(frame.data) as AgUiEvent,
    });
    const rec = await collectEvents(
      getPostSse.reconnect!({ threadId: 't', runId: 'r' }, new AbortController().signal),
    );
    expect(rec).toHaveLength(1);
  });
});

describe('createWebSocketTransport', () => {
  it('encodes input on open, streams decoded events, and finishes cleanly on RUN_FINISHED', async () => {
    const socket = new MockWebSocket();
    const transport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      protocols: 'ag-ui.v1',
      webSocketFactory: () => socket,
    });

    expect(transport.protocol).toBe('websocket');
    const iter = transport.run(BASE_INPUT, new AbortController().signal);
    const pending = collectEvents(iter);

    socket.emitOpen();
    expect(socket.sent).toHaveLength(1);
    expect(JSON.parse(String(socket.sent[0]))).toMatchObject({ threadId: 'thread-1' });

    socket.emitMessage(
      JSON.stringify({ type: EventType.TEXT_MESSAGE_START, messageId: 'm1', role: 'assistant' }),
    );
    socket.emitMessage(
      JSON.stringify({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'm1', delta: 'ok' }),
    );
    socket.emitMessage(
      JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' }),
    );

    const events = await pending;
    expect(events).toHaveLength(3);
  });

  it('enforces maxBufferSize (HUI-AI-STREAM-003), 5 invalid frames (HUI-AI-STREAM-001), errors, and abort', async () => {
    const oversizeSocket = new MockWebSocket();
    const oversizeTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      maxBufferSize: 16,
      webSocketFactory: () => oversizeSocket,
    });
    const oversizePromise = collectEvents(
      oversizeTransport.run(BASE_INPUT, new AbortController().signal),
    );
    oversizeSocket.emitOpen();
    oversizeSocket.emitMessage(new Uint8Array(32));
    await expect(oversizePromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-003'),
    );

    const badFramesSocket = new MockWebSocket();
    const badTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      webSocketFactory: () => badFramesSocket,
    });
    const badPromise = collectEvents(badTransport.run(BASE_INPUT, new AbortController().signal));
    badFramesSocket.emitOpen();
    for (let i = 0; i < 5; i += 1) {
      badFramesSocket.emitMessage('{invalid');
    }
    await expect(badPromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-001'),
    );

    const dropSocket = new MockWebSocket();
    const dropTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      webSocketFactory: () => dropSocket,
    });
    const dropPromise = collectEvents(dropTransport.run(BASE_INPUT, new AbortController().signal));
    dropSocket.emitOpen();
    dropSocket.emitClose(1006, 'abnormal', false);
    await expect(dropPromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-002'),
    );

    const abortController = new AbortController();
    abortController.abort();
    await expect(
      collectEvents(dropTransport.run(BASE_INPUT, abortController.signal)),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('handles already-open WebSockets, array/null decode, error events, and clean 1000 close', async () => {
    const openSocket = new MockWebSocket();
    openSocket.readyState = 1;
    const customTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      validate: false,
      decode(data) {
        if (data === 'skip') {
          return null;
        }
        return [
          { type: EventType.CUSTOM, name: 'one', value: 1 },
          { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'm', delta: 'ok' },
        ];
      },
      webSocketFactory: () => openSocket,
      reconnect: async function* () {
        yield { type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' };
      },
      fetchSnapshot: async () => ({ messages: [], finished: true }),
    });

    expect(customTransport.reconnect).toBeDefined();
    expect(customTransport.fetchSnapshot).toBeDefined();

    const pending = collectEvents(customTransport.run(BASE_INPUT, new AbortController().signal));
    expect(openSocket.sent).toHaveLength(1);
    openSocket.emitMessage('skip');
    openSocket.emitMessage('emit');
    openSocket.emitClose(1000, 'normal', true);
    const events = await pending;
    expect(events).toHaveLength(2);

    // Socket error event
    const errSocket = new MockWebSocket();
    const errTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      webSocketFactory: () => errSocket,
    });
    const errPromise = collectEvents(errTransport.run(BASE_INPUT, new AbortController().signal));
    errSocket.emitError();
    await expect(errPromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-002'),
    );

    // Non-string frame with default decoder + ArrayBuffer oversize
    const binSocket = new MockWebSocket();
    const binTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      maxBufferSize: 8,
      webSocketFactory: () => binSocket,
    });
    const binPromise = collectEvents(binTransport.run(BASE_INPUT, new AbortController().signal));
    binSocket.emitMessage(new ArrayBuffer(16));
    await expect(binPromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-003'),
    );

    // Blob oversize, send() failure on open, non-string default decode, and mid-stream abort
    const blobSocket = new MockWebSocket();
    const blobTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      maxBufferSize: 4,
      webSocketFactory: () => blobSocket,
    });
    const blobPromise = collectEvents(blobTransport.run(BASE_INPUT, new AbortController().signal));
    blobSocket.emitMessage(new Blob(['0123456789']));
    await expect(blobPromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-003'),
    );

    const sendFailSocket = new MockWebSocket();
    sendFailSocket.send = () => {
      throw new Error('send failed');
    };
    const sendFailTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      webSocketFactory: () => sendFailSocket,
    });
    const sendFailPromise = collectEvents(
      sendFailTransport.run(BASE_INPUT, new AbortController().signal),
    );
    sendFailSocket.emitOpen();
    await expect(sendFailPromise).rejects.toSatisfy((e: unknown) =>
      isHopeUIError(e, 'HUI-AI-STREAM-002'),
    );

    const midAbortSocket = new MockWebSocket();
    const midAbortController = new AbortController();
    const midAbortTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      webSocketFactory: () => midAbortSocket,
    });
    const midAbortPromise = collectEvents(
      midAbortTransport.run(BASE_INPUT, midAbortController.signal),
    );
    midAbortSocket.emitOpen();
    midAbortSocket.emitMessage(12345); // non-string default decode -> HUI-AI-STREAM-001 (1st error)
    midAbortController.abort();
    await expect(midAbortPromise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('sends periodic heartbeats, ignores server pong frames, fails with HUI-AI-STREAM-002 on liveness timeout, and clears timers on finish', async () => {
    vi.useFakeTimers();

    // 1. Healthy heartbeat with server pong keeping the connection alive until RUN_FINISHED
    const liveSocket = new MockWebSocket();
    const liveTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      heartbeatIntervalMs: 1000,
      heartbeatTimeoutMs: 400,
      webSocketFactory: () => liveSocket,
    });
    const livePending = collectEvents(liveTransport.run(BASE_INPUT, new AbortController().signal));
    liveSocket.emitOpen();
    expect(liveSocket.sent).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(liveSocket.sent).toHaveLength(2);
    expect(liveSocket.sent[1]).toBe('{"type":"ping"}');

    // Server replies with pong before 400ms timeout -> ignored by defaultDecode and clears timeout
    await vi.advanceTimersByTimeAsync(200);
    liveSocket.emitMessage('{"type":"pong"}');
    await vi.advanceTimersByTimeAsync(500);
    expect(liveSocket.closedWith).toBeNull();

    // Finish stream cleanly and ensure no further heartbeats are sent after close
    liveSocket.emitMessage(
      JSON.stringify({ type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' }),
    );
    const liveEvents = await livePending;
    expect(liveEvents).toHaveLength(1);
    const sentAtFinish = liveSocket.sent.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(liveSocket.sent.length).toBe(sentAtFinish);

    // 2. Missed pong triggers HUI-AI-STREAM-002 and closes socket with code 1001
    const staleSocket = new MockWebSocket();
    const staleTransport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      heartbeatIntervalMs: 1000,
      heartbeatTimeoutMs: 500,
      heartbeatPayload: () => '{"type":"custom-ping"}',
      webSocketFactory: () => staleSocket,
    });
    const staleAssertion = expect(
      collectEvents(staleTransport.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));
    staleSocket.emitOpen();
    await vi.advanceTimersByTimeAsync(1000);
    expect(staleSocket.sent[1]).toBe('{"type":"custom-ping"}');
    await vi.advanceTimersByTimeAsync(500);
    await staleAssertion;
    expect(staleSocket.closedWith?.code).toBe(1001);
  });
});

describe('withResilience', () => {
  it('handles HTTP 401 with a single onUnauthorized refresh and retries immediately', async () => {
    let calls = 0;
    const statuses: ResilienceStatus[] = [];
    const base: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        calls += 1;
        if (calls === 1) {
          throw new HopeUIError('HUI-AI-STREAM-002', 'Unauthorized', { status: 401 });
        }
        yield { type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' };
        yield { type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' };
      },
    };

    const onUnauthorized = vi.fn(async () => true);
    const resilient = withResilience(base, {
      onUnauthorized,
      onStatusChange: (s) => statuses.push(s),
    });

    const events = await collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    expect(events).toHaveLength(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual(['connecting', 'refreshing', 'connecting', 'streaming', 'idle']);
  });

  it('fails with HUI-AI-STREAM-002 when 401 refresh returns false or repeats without progress', async () => {
    const base: AiTransport = {
      protocol: 'ag-ui',
      run: () =>
        failingStream(new HopeUIError('HUI-AI-STREAM-002', 'Unauthorized', { status: 401 })),
    };

    const denied = withResilience(base, { onUnauthorized: vi.fn(async () => false) });
    await expect(
      collectEvents(denied.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));

    const onUnauthorized = vi.fn(async () => true);
    const repeated401 = withResilience(base, { onUnauthorized });
    await expect(
      collectEvents(repeated401.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('applies 1s/2s/4s exponential reconnect backoff and passes reconnect context', async () => {
    vi.useFakeTimers();
    const reconnectTimes: number[] = [];
    const seenContexts: Array<{ threadId: string; runId: string; lastEventId?: string }> = [];
    let reconnectAttempt = 0;

    const base: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        yield { type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' };
        throw new Error('network dropped');
      },
      async *reconnect(ctx) {
        reconnectTimes.push(Date.now());
        seenContexts.push(ctx);
        reconnectAttempt += 1;
        if (reconnectAttempt < 3) {
          throw new Error(`reconnect failed #${reconnectAttempt}`);
        }
        yield { type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' };
      },
    };

    vi.setSystemTime(0);
    const resilient = withResilience(base, {
      initialDelayMs: 1000,
      maxDelayMs: 30000,
      jitter: 0,
      maxAttempts: 5,
    });

    const promise = collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000);
    const events = await promise;

    expect(events.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(reconnectTimes).toEqual([1000, 3000, 7000]);
    expect(seenContexts[0]).toEqual({
      threadId: 'thread-1',
      runId: 'run-1',
      lastEventId: undefined,
    });
  });

  it('throws HUI-AI-STREAM-002 when reconnect exceeds maxAttempts', async () => {
    vi.useFakeTimers();
    const base: AiTransport = {
      protocol: 'ag-ui',
      run: () => failingStream(new Error('offline')),
      reconnect: () => failingStream(new Error('still offline')),
    };

    const resilient = withResilience(base, {
      initialDelayMs: 100,
      jitter: 0.2,
      random: () => 0.5,
      maxAttempts: 2,
    });

    const assertion = expect(
      collectEvents(resilient.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });

  it('falls back to snapshot polling, synthesizes snapshot events, and errors after snapshotMaxDurationMs', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    let pollCount = 0;
    const pollingBase: AiTransport = {
      protocol: 'ag-ui',
      run: () => failingStream(new Error('stream closed')),
      async fetchSnapshot() {
        pollCount += 1;
        if (pollCount === 1) {
          return {
            messages: [{ id: 'a1', role: 'assistant', content: 'working' }],
            state: { step: 1 },
            finished: false,
          };
        }
        return {
          messages: [{ id: 'a1', role: 'assistant', content: 'done' }],
          state: { step: 2 },
          finished: true,
        };
      },
    };

    const statuses: ResilienceStatus[] = [];
    const resilient = withResilience(pollingBase, {
      snapshotIntervalMs: 5000,
      snapshotMaxDurationMs: 120000,
      onStatusChange: (s) => statuses.push(s),
    });

    const promise = collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    await vi.advanceTimersByTimeAsync(5000);
    const events = await promise;
    expect(events.map((e) => e.type)).toEqual([
      EventType.MESSAGES_SNAPSHOT,
      EventType.STATE_SNAPSHOT,
      EventType.MESSAGES_SNAPSHOT,
      EventType.STATE_SNAPSHOT,
    ]);
    expect(statuses).toContain('polling');
    expect(statuses[statuses.length - 1]).toBe('idle');

    // Timeout after snapshotMaxDurationMs (120s)
    const neverFinishBase: AiTransport = {
      protocol: 'ag-ui',
      run: () => failingStream(new Error('dropped')),
      async fetchSnapshot() {
        return { messages: [], finished: false };
      },
    };
    const timedOut = withResilience(neverFinishBase, {
      snapshotIntervalMs: 5000,
      snapshotMaxDurationMs: 15000,
    });
    const timeoutAssertion = expect(
      collectEvents(timedOut.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));
    await vi.advanceTimersByTimeAsync(20000);
    await timeoutAssertion;
  });

  it('transitions directly to error when neither reconnect nor fetchSnapshot is configured, and never retries fatal errors', async () => {
    const statuses: ResilienceStatus[] = [];
    const bareTransport: AiTransport = {
      protocol: 'ag-ui',
      run: () => failingStream(new Error('socket reset')),
    };
    const resilient = withResilience(bareTransport, {
      onStatusChange: (s) => statuses.push(s),
    });
    await expect(
      collectEvents(resilient.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));
    expect(statuses).toEqual(['connecting', 'error']);

    const reconnectSpy = vi.fn();
    const fatalTransport: AiTransport = {
      protocol: 'ag-ui',
      run: () => failingStream(new HopeUIError('HUI-AI-STREAM-003', 'frame too large')),
      reconnect: reconnectSpy,
    };
    await expect(
      collectEvents(withResilience(fatalTransport).run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-003'));
    expect(reconnectSpy).not.toHaveBeenCalled();
  });

  it('transitions to cancelled cleanly when AbortSignal fires during backoff sleep', async () => {
    vi.useFakeTimers();
    const statuses: ResilienceStatus[] = [];
    const base: AiTransport = {
      protocol: 'ag-ui',
      run: () => failingStream(new Error('dropped')),
      async *reconnect() {
        yield { type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' };
      },
    };
    const controller = new AbortController();
    const resilient = withResilience(base, {
      initialDelayMs: 5000,
      jitter: 0,
      onStatusChange: (s) => statuses.push(s),
    });

    const promise = collectEvents(resilient.run(BASE_INPUT, controller.signal));
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    const events = await promise;
    expect(events).toEqual([]);
    expect(statuses).toContain('reconnecting');
    expect(statuses[statuses.length - 1]).toBe('cancelled');
  });

  it('handles pre-aborted signals, polling abort, transient snapshot errors, and throwing onUnauthorized', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    // Pre-aborted signal
    const preAborted = new AbortController();
    preAborted.abort();
    const simpleBase: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        yield { type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' };
      },
      async *reconnect() {
        yield { type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' };
      },
      async fetchSnapshot() {
        return { messages: [], finished: true };
      },
    };
    const wrapped = withResilience(simpleBase);
    expect(wrapped.reconnect).toBeDefined();
    expect(wrapped.fetchSnapshot).toBeDefined();
    expect(await collectEvents(wrapped.run(BASE_INPUT, preAborted.signal))).toEqual([]);

    // Plain { status: 401 } error + throwing onUnauthorized
    const throwingRefresh = withResilience(
      {
        protocol: 'ag-ui',
        run: () => failingStream(Object.assign(new Error('401'), { status: 401 })),
      },
      {
        onUnauthorized: async () => {
          throw new Error('refresh crashed');
        },
      },
    );
    await expect(
      collectEvents(throwingRefresh.run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002'));

    // Transient snapshot failure followed by success + polling abort
    let snapTry = 0;
    const transientSnap = withResilience(
      {
        protocol: 'ag-ui',
        run: () => failingStream(new Error('dropped')),
        async fetchSnapshot() {
          snapTry += 1;
          if (snapTry === 1) {
            throw new Error('temporary 503');
          }
          return { messages: [], finished: true };
        },
      },
      { snapshotIntervalMs: 1000, snapshotMaxDurationMs: 10000 },
    );
    const recoveredPromise = collectEvents(
      transientSnap.run(BASE_INPUT, new AbortController().signal),
    );
    await vi.advanceTimersByTimeAsync(1000);
    const recovered = await recoveredPromise;
    expect(recovered).toHaveLength(1);

    const pollAbort = new AbortController();
    const abortingPoll = withResilience(
      {
        protocol: 'ag-ui',
        run: () => failingStream(new Error('dropped')),
        async fetchSnapshot() {
          return { messages: [], finished: false };
        },
      },
      { snapshotIntervalMs: 5000, snapshotMaxDurationMs: 60000 },
    );
    const abortPollPromise = collectEvents(abortingPoll.run(BASE_INPUT, pollAbort.signal));
    await vi.advanceTimersByTimeAsync(100);
    pollAbort.abort();
    const partial = await abortPollPromise;
    expect(partial).toHaveLength(1);
  });

  it('transitions from exhausted reconnect attempts to snapshot polling when both reconnect and fetchSnapshot exist', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const statuses: ResilienceStatus[] = [];
    let reconnectCalls = 0;
    let snapshotCalls = 0;

    const base: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        yield { type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' };
        throw new Error('mid-stream reset');
      },
      reconnect() {
        reconnectCalls += 1;
        return failingStream(new Error(`reconnect fail #${reconnectCalls}`));
      },
      async fetchSnapshot() {
        snapshotCalls += 1;
        return {
          messages: [{ id: 'a1', role: 'assistant', content: 'Recovered via snapshot' }],
          state: { recovered: true },
          finished: true,
        };
      },
    };

    const resilient = withResilience(base, {
      initialDelayMs: 100,
      jitter: 0,
      maxAttempts: 2,
      snapshotIntervalMs: 1000,
      snapshotMaxDurationMs: 10000,
      onStatusChange: (s) => statuses.push(s),
    });

    const promise = collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    await vi.advanceTimersByTimeAsync(500);
    const events = await promise;

    expect(reconnectCalls).toBe(2);
    expect(snapshotCalls).toBe(1);
    expect(events.map((e) => e.type)).toEqual([
      EventType.RUN_STARTED,
      EventType.MESSAGES_SNAPSHOT,
      EventType.STATE_SNAPSHOT,
    ]);
    expect(statuses).toContain('reconnecting');
    expect(statuses).toContain('polling');
    expect(statuses[statuses.length - 1]).toBe('idle');
  });

  it('retries transport.run before stream is established and switches to transport.reconnect only after first event', async () => {
    vi.useFakeTimers();
    let runCalls = 0;
    let reconnectCalls = 0;

    const base: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        runCalls += 1;
        if (runCalls === 1) {
          throw new Error('initial connect failed');
        }
        yield { type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' };
        throw new Error('dropped after start');
      },
      async *reconnect() {
        reconnectCalls += 1;
        yield { type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' };
      },
    };

    const resilient = withResilience(base, {
      initialDelayMs: 50,
      jitter: 0,
      maxAttempts: 4,
    });

    const promise = collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    await vi.advanceTimersByTimeAsync(200);
    const events = await promise;

    expect(runCalls).toBe(2);
    expect(reconnectCalls).toBe(1);
    expect(events.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
  });

  it('treats premature clean EOF without RUN_FINISHED as disconnect and recovers or throws HUI-AI-STREAM-002', async () => {
    vi.useFakeTimers();

    // Without reconnect or fetchSnapshot -> surfaces HUI-AI-STREAM-002
    const barePremature: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        yield { type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' };
      },
    };
    await expect(
      collectEvents(withResilience(barePremature).run(BASE_INPUT, new AbortController().signal)),
    ).rejects.toSatisfy(
      (e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-002') && e.message.includes('RUN_FINISHED'),
    );

    // With reconnect configured -> recovers via reconnect
    let reconnectCalls = 0;
    const recoverablePremature: AiTransport = {
      protocol: 'ag-ui',
      async *run() {
        yield { type: EventType.RUN_STARTED, threadId: 'thread-1', runId: 'run-1' };
      },
      async *reconnect() {
        reconnectCalls += 1;
        yield { type: EventType.RUN_FINISHED, threadId: 'thread-1', runId: 'run-1' };
      },
    };
    const resilient = withResilience(recoverablePremature, { initialDelayMs: 50, jitter: 0 });
    const promise = collectEvents(resilient.run(BASE_INPUT, new AbortController().signal));
    await vi.advanceTimersByTimeAsync(100);
    const events = await promise;

    expect(reconnectCalls).toBe(1);
    expect(events.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
  });

  it('coalesces concurrent 401 refreshes across parallel runs via single-flight promise', async () => {
    let tokenRefreshed = false;
    const refreshDeferred: { resolve?: (value: boolean) => void } = {};
    const onUnauthorized = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          refreshDeferred.resolve = (ok) => {
            tokenRefreshed = ok;
            resolve(ok);
          };
        }),
    );

    const base: AiTransport = {
      protocol: 'ag-ui',
      async *run(input) {
        if (!tokenRefreshed) {
          throw new HopeUIError('HUI-AI-STREAM-002', 'Unauthorized', { status: 401 });
        }
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
      },
    };

    const resilient = withResilience(base, { onUnauthorized });
    const acA = new AbortController();
    const acB = new AbortController();
    const acAborted = new AbortController();

    const runA = collectEvents(resilient.run({ ...BASE_INPUT, runId: 'run-a' }, acA.signal));
    const runB = collectEvents(resilient.run({ ...BASE_INPUT, runId: 'run-b' }, acB.signal));
    const runAborted = collectEvents(
      resilient.run({ ...BASE_INPUT, runId: 'run-c' }, acAborted.signal),
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    // Abort one waiter mid-refresh; remaining runs still succeed once refresh resolves.
    acAborted.abort();
    expect(await runAborted).toEqual([]);

    refreshDeferred.resolve?.(true);
    const [eventsA, eventsB] = await Promise.all([runA, runB]);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(eventsA.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(eventsB.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
  });

  it('throws AbortError when AbortSignal fires while blocked in SSE reader.read()', async () => {
    const ac = new AbortController();
    const hangingBody = new ReadableStream<Uint8Array>({
      pull() {
        // Never enqueue; reader.cancel() resolves reader.read() with { done: true }
        return new Promise<void>(() => undefined);
      },
    });

    const transport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      fetch: vi.fn(async () => new Response(hangingBody, { status: 200 })),
    });

    const pending = collectEvents(transport.run(BASE_INPUT, ac.signal));
    await Promise.resolve();
    await Promise.resolve();
    ac.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('isolates per-run Last-Event-ID across concurrent SSE runs and honors server retry: floor', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    const reconnectHeadersByRun = new Map<string, string | null>();
    let reconnectAtMs = 0;

    const makeDroppingBody = (sseText: string) => {
      let step = 0;
      return new ReadableStream<Uint8Array>({
        pull(controller) {
          if (step === 0) {
            step += 1;
            controller.enqueue(new TextEncoder().encode(sseText));
            return;
          }
          controller.error(new Error('tcp drop'));
        },
      });
    };

    const transport = createAgUiHttpTransport({
      url: 'https://api.example.test/run',
      reconnectUrl: 'https://api.example.test/reconnect',
      fetch: vi.fn(async (url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { runId: string; threadId: string };
        if (String(url).includes('/reconnect')) {
          reconnectHeadersByRun.set(body.runId, new Headers(init?.headers).get('Last-Event-ID'));
          if (body.runId === 'run-a') {
            reconnectAtMs = Date.now();
          }
          return makeChunkedSseResponse(
            `data: ${JSON.stringify({ type: EventType.RUN_FINISHED, threadId: body.threadId, runId: body.runId })}\n\n`,
          );
        }
        if (body.runId === 'run-a') {
          return new Response(
            makeDroppingBody(
              `retry: 2500\nid: evt-a-1\ndata: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId: body.threadId, runId: body.runId })}\n\n`,
            ),
            { status: 200 },
          );
        }
        return new Response(
          makeDroppingBody(
            `id: evt-b-9\ndata: ${JSON.stringify({ type: EventType.RUN_STARTED, threadId: body.threadId, runId: body.runId })}\n\n`,
          ),
          { status: 200 },
        );
      }),
    });

    const resilient = withResilience(transport, { initialDelayMs: 100, jitter: 0 });
    const runA = collectEvents(
      resilient.run({ ...BASE_INPUT, runId: 'run-a' }, new AbortController().signal),
    );
    const runB = collectEvents(
      resilient.run({ ...BASE_INPUT, runId: 'run-b' }, new AbortController().signal),
    );

    await vi.advanceTimersByTimeAsync(3000);
    const [eventsA, eventsB] = await Promise.all([runA, runB]);

    expect(eventsA.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(eventsB.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(reconnectHeadersByRun.get('run-a')).toBe('evt-a-1');
    expect(reconnectHeadersByRun.get('run-b')).toBe('evt-b-9');
    expect(reconnectAtMs).toBeGreaterThanOrEqual(2500);
  });

  it('measures WebSocket string frame limits in UTF-8 bytes rather than UTF-16 code units', async () => {
    const socket = new MockWebSocket();
    const transport = createWebSocketTransport({
      url: 'wss://api.example.test/ws',
      maxBufferSize: 8,
      webSocketFactory: () => socket,
    });

    const pending = collectEvents(transport.run(BASE_INPUT, new AbortController().signal));
    socket.emitOpen();
    // 3 emoji characters: UTF-16 length is 6 (<= 8), but UTF-8 byteLength is 12 (> 8)
    socket.emitMessage('\u{1f600}\u{1f600}\u{1f600}');

    await expect(pending).rejects.toSatisfy((e: unknown) => isHopeUIError(e, 'HUI-AI-STREAM-003'));
  });

  it('treats HUI-AI-ADAPTER-001 and non-retryable HTTP 4xx (400/403/404) as fatal without retry', async () => {
    for (const fatalErr of [
      new HopeUIError('HUI-AI-ADAPTER-001', 'Invalid adapter payload'),
      new HopeUIError('HUI-AI-STREAM-002', 'Bad Request', { status: 400 }),
      new HopeUIError('HUI-AI-STREAM-002', 'Forbidden', { status: 403 }),
      new HopeUIError('HUI-AI-STREAM-002', 'Not Found', { status: 404 }),
    ]) {
      let calls = 0;
      const base: AiTransport = {
        protocol: 'ag-ui',
        run() {
          calls += 1;
          return failingStream(fatalErr);
        },
      };
      const resilient = withResilience(base, {
        maxAttempts: 5,
        initialDelayMs: 10,
        jitter: 0,
      });
      await expect(
        collectEvents(resilient.run(BASE_INPUT, new AbortController().signal)),
      ).rejects.toBe(fatalErr);
      expect(calls).toBe(1);
    }
  });
});
