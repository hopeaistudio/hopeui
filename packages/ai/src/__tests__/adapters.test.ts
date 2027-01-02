// SPDX-License-Identifier: MIT

import { EventType } from '@ag-ui/core';
import { isHopeUIError } from '@hopeui/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromAgUiAgent, loadAgUiClient } from '../entries/ag-ui-client.js';
import { createOpenAiResponsesTransport } from '../entries/adapters/openai.js';
import { createVercelAiStreamTransport } from '../entries/adapters/vercel.js';
import { withResilience } from '../transport/resilience.js';
import type { AgUiEvent, AiRunInput } from '../transport/types.js';

afterEach(() => {
  vi.useRealTimers();
});

function createRunInput(overrides?: Partial<AiRunInput>): AiRunInput {
  return {
    threadId: 'thread-1',
    runId: 'run-1',
    messages: [{ id: 'u1', role: 'user', content: 'Hello' }],
    tools: [],
    context: [],
    ...overrides,
  };
}

function makeTextStreamResponse(
  chunks: string[],
  headers: Record<string, string> = { 'content-type': 'text/event-stream' },
  status = 200,
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, { status, headers });
}

async function collect(iterable: AsyncIterable<AgUiEvent>): Promise<AgUiEvent[]> {
  const out: AgUiEvent[] = [];
  for await (const ev of iterable) {
    out.push(ev);
  }
  return out;
}

describe('createOpenAiResponsesTransport', () => {
  it('maps OpenAI Responses SSE frames (text, reasoning, tool calls, citations, usage) to AG-UI events', async () => {
    const sse = [
      `event: response.created\ndata: ${JSON.stringify({ type: 'response.created', response: { id: 'resp_1', model: 'gpt-5' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_item.added', item: { id: 'rsn_1', type: 'reasoning' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.reasoning_summary_text.delta', item_id: 'rsn_1', delta: 'Thinking...' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.reasoning_summary_text.done', item_id: 'rsn_1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_item.added', item: { id: 'msg_1', type: 'message', role: 'assistant' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_text.delta', item_id: 'msg_1', delta: 'Answer' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_text.annotation.added', item_id: 'msg_1', content_index: 0, annotation_index: 0, annotation: { type: 'url_citation', url: 'https://example.com' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_text.done', item_id: 'msg_1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_item.added', item: { id: 'fc_1', call_id: 'call_1', type: 'function_call', name: 'search' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.function_call_arguments.delta', item_id: 'fc_1', delta: '{"q":"ai"}' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.function_call_arguments.done', item_id: 'fc_1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.completed', response: { id: 'resp_1', model: 'gpt-5', usage: { input_tokens: 12, output_tokens: 8, total_tokens: 20, input_tokens_details: { cached_tokens: 4 }, output_tokens_details: { reasoning_tokens: 3 } } } })}\n\n`,
      `data: [DONE]\n\n`,
    ];

    const fetchMock = vi.fn(async () => makeTextStreamResponse(sse));
    const transport = createOpenAiResponsesTransport({
      url: 'https://api.example.com/v1/responses',
      model: 'gpt-5',
      fetch: fetchMock,
    });

    expect(transport.protocol).toBe('openai');
    const events = await collect(transport.run(createRunInput(), new AbortController().signal));
    const types = events.map((e) => e.type);

    expect(types).toEqual([
      EventType.RUN_STARTED,
      EventType.REASONING_START,
      EventType.REASONING_MESSAGE_START,
      EventType.REASONING_MESSAGE_CONTENT,
      EventType.REASONING_MESSAGE_END,
      EventType.REASONING_END,
      EventType.TEXT_MESSAGE_START,
      EventType.TEXT_MESSAGE_CONTENT,
      EventType.CUSTOM,
      EventType.TEXT_MESSAGE_END,
      EventType.TOOL_CALL_START,
      EventType.TOOL_CALL_ARGS,
      EventType.TOOL_CALL_END,
      EventType.RUN_FINISHED,
    ]);

    const citation = events.find((e) => e.type === EventType.CUSTOM) as Record<string, unknown>;
    expect(citation.name).toBe('hopeui.citation');
    const finished = events.at(-1) as Record<string, unknown>;
    expect(finished.usage).toEqual([
      {
        provider: 'openai',
        model: 'gpt-5',
        inputTokens: 12,
        outputTokens: 8,
        totalTokens: 20,
        cachedInputTokens: 4,
        reasoningTokens: 3,
      },
    ]);
  });

  it('maps response.failed to RUN_ERROR and throws HUI-AI-ADAPTER-001 on malformed OpenAI payloads', async () => {
    const failedTransport = createOpenAiResponsesTransport({
      url: 'https://api.example.com/v1/responses',
      fetch: vi.fn(async () =>
        makeTextStreamResponse([
          `data: ${JSON.stringify({ type: 'response.failed', response: { error: { message: 'Quota exceeded', code: 'rate_limit' } } })}\n\n`,
        ]),
      ),
    });

    const failedEvents = await collect(
      failedTransport.run(createRunInput(), new AbortController().signal),
    );
    expect(failedEvents).toEqual([
      { type: EventType.RUN_ERROR, message: 'Quota exceeded', code: 'rate_limit' },
    ]);

    const malformedTransport = createOpenAiResponsesTransport({
      url: 'https://api.example.com/v1/responses',
      fetch: vi.fn(async () => makeTextStreamResponse([`data: {broken-json\n\n`])),
    });
    await expect(
      collect(malformedTransport.run(createRunInput(), new AbortController().signal)),
    ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-ADAPTER-001'));

    // Non-object JSON, missing type, missing item, invalid deltas, incomplete, reconnect, snapshotUrl
    for (const badPayload of [
      `data: []\n\n`,
      `data: ${JSON.stringify({ noType: true })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_item.added', item: 'bad' })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_item.added', item: { id: 'x' } })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.output_text.delta', delta: 123 })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.reasoning_text.delta', delta: 123 })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.function_call_arguments.delta', delta: 123 })}\n\n`,
      `data: ${JSON.stringify({ type: 'response.function_call_arguments.delta', delta: '{}' })}\n\n`,
    ]) {
      const bad = createOpenAiResponsesTransport({
        url: 'https://api.example.com/v1/responses',
        fetch: vi.fn(async () => makeTextStreamResponse([badPayload])),
      });
      await expect(
        collect(bad.run(createRunInput(), new AbortController().signal)),
      ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-ADAPTER-001'));
    }

    const extraFetch = vi.fn(async (inputUrl: RequestInfo | URL) => {
      if (String(inputUrl).includes('/snap')) {
        return new Response(JSON.stringify({ messages: [], finished: true }), { status: 200 });
      }
      return makeTextStreamResponse([
        `data: ${JSON.stringify({ type: 'response.output_item.added', item: { id: 'other', type: 'unknown' } })}\n\n`,
        `data: ${JSON.stringify({ type: 'response.reasoning_text.delta', delta: 'r-delta' })}\n\n`,
        `data: ${JSON.stringify({ type: 'response.reasoning_text.done' })}\n\n`,
        `data: ${JSON.stringify({ type: 'response.output_text.done' })}\n\n`,
        `data: ${JSON.stringify({ type: 'response.function_call_arguments.done' })}\n\n`,
        `data: ${JSON.stringify({ type: 'response.incomplete', response: { incomplete_details: { reason: 'max_tokens' } } })}\n\n`,
        `data: ${JSON.stringify({ type: 'unhandled.event' })}\n\n`,
      ]);
    });
    const fullTransport = createOpenAiResponsesTransport({
      url: 'https://api.example.com/v1/responses',
      reconnectUrl: 'https://api.example.com/v1/responses/reconnect',
      snapshotUrl: 'https://api.example.com/v1/responses/snap',
      fetch: extraFetch as unknown as typeof globalThis.fetch,
    });
    const extraEvents = await collect(
      fullTransport.run(createRunInput(), new AbortController().signal),
    );
    expect(extraEvents.some((e) => e.type === EventType.RUN_ERROR)).toBe(true);
    const reconEvents = await collect(
      fullTransport.reconnect!(
        { threadId: 'thread-1', runId: 'run-1' },
        new AbortController().signal,
      ),
    );
    expect(reconEvents.some((e) => e.type === EventType.RUN_ERROR)).toBe(true);
    const snap = await fullTransport.fetchSnapshot!('thread-1', new AbortController().signal);
    expect(snap.finished).toBe(true);
  });

  it('forwards recorded SSE Last-Event-ID and retry: floor through withResilience reconnect', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    let call = 0;
    let reconnectLastEventId: string | null = null;
    let reconnectAt = 0;

    const dropBody = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            `retry: 1500\nid: oai-evt-9\ndata: ${JSON.stringify({ type: 'response.created', response: { id: 'resp_9', model: 'gpt-5' } })}\n\n`,
          ),
        );
      },
      pull(controller) {
        controller.error(new Error('network drop'));
      },
    });

    const transport = createOpenAiResponsesTransport({
      url: 'https://api.example.com/v1/responses',
      reconnectUrl: 'https://api.example.com/v1/responses/reconnect',
      fetch: vi.fn(async (_url, init) => {
        call += 1;
        if (call === 1) {
          return new Response(dropBody, {
            status: 200,
            headers: { 'content-type': 'text/event-stream' },
          });
        }
        reconnectLastEventId = new Headers(init?.headers).get('Last-Event-ID');
        reconnectAt = Date.now();
        return makeTextStreamResponse([
          `data: ${JSON.stringify({ type: 'response.completed', response: { id: 'resp_9', model: 'gpt-5' } })}\n\n`,
          `data: [DONE]\n\n`,
        ]);
      }),
    });

    const resilient = withResilience(transport, { initialDelayMs: 100, jitter: 0 });
    const pending = collect(resilient.run(createRunInput(), new AbortController().signal));
    await vi.advanceTimersByTimeAsync(2000);
    const events = await pending;

    expect(events.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(reconnectLastEventId).toBe('oai-evt-9');
    expect(reconnectAt).toBeGreaterThanOrEqual(1500);
  });
});

describe('createVercelAiStreamTransport', () => {
  it('auto-detects UI Message Stream v1 SSE and maps steps, text, reasoning, tools, approval, sources, and usage', async () => {
    const sse = [
      `data: ${JSON.stringify({ type: 'start', messageId: 'v-msg-1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'start-step', stepName: 'plan' })}\n\n`,
      `data: ${JSON.stringify({ type: 'reasoning-start', id: 'r1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'reasoning-delta', id: 'r1', delta: 'Check docs' })}\n\n`,
      `data: ${JSON.stringify({ type: 'reasoning-end', id: 'r1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'text-start', id: 't1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'text-delta', id: 't1', delta: 'Hello Vercel' })}\n\n`,
      `data: ${JSON.stringify({ type: 'text-end', id: 't1' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-start', toolCallId: 'tc1', toolName: 'query' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-delta', toolCallId: 'tc1', inputTextDelta: '{"k":1}' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-available', toolCallId: 'tc1', toolName: 'query' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-available', toolCallId: 'tc-auto', toolName: 'auto_tool', input: { a: 2 } })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-output-available', toolCallId: 'tc1', output: { ok: true } })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-output-error', toolCallId: 'tc-auto', errorText: 'Boom' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-approval-request', approvalId: 'ap-1', toolCallId: 'tc2', message: 'Allow write?' })}\n\n`,
      `data: ${JSON.stringify({ type: 'source-url', sourceId: 's1', url: 'https://example.com', title: 'Docs' })}\n\n`,
      `data: ${JSON.stringify({ type: 'data-progress', data: { step: 1 } })}\n\n`,
      `data: ${JSON.stringify({ type: 'ignored-chunk' })}\n\n`,
      `data: ${JSON.stringify({ type: 'finish-step', stepName: 'plan' })}\n\n`,
      `data: ${JSON.stringify({ type: 'finish', usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 } })}\n\n`,
      `data: [DONE]\n\n`,
    ];

    const transport = createVercelAiStreamTransport({
      url: 'https://api.example.com/chat',
      fetch: vi.fn(async () =>
        makeTextStreamResponse(sse, {
          'content-type': 'text/event-stream',
          'x-vercel-ai-ui-message-stream': 'v1',
        }),
      ),
    });

    expect(transport.protocol).toBe('vercel');
    const events = await collect(transport.run(createRunInput(), new AbortController().signal));
    expect(events.some((e) => e.type === EventType.STEP_STARTED)).toBe(true);
    expect(events.some((e) => e.type === EventType.TEXT_MESSAGE_CONTENT)).toBe(true);
    expect(events.some((e) => e.type === EventType.REASONING_MESSAGE_CONTENT)).toBe(true);
    expect(
      events.some(
        (e) =>
          e.type === EventType.TOOL_CALL_RESULT && (e as Record<string, unknown>).isError === true,
      ),
    ).toBe(true);
    expect(
      events.some(
        (e) =>
          e.type === EventType.CUSTOM && (e as Record<string, unknown>).name === 'data-progress',
      ),
    ).toBe(true);

    const finished = events.at(-1) as Record<string, unknown>;
    expect(finished.type).toBe(EventType.RUN_FINISHED);
    expect(finished.outcome).toEqual({
      type: 'interrupt',
      interrupts: [
        { id: 'ap-1', reason: 'tool-approval', message: 'Allow write?', toolCallId: 'tc2' },
      ],
    });

    // Abort, error, HTTP error, snapshotUrl, and malformed UI Message Stream chunks
    const abortAndErrTransport = createVercelAiStreamTransport({
      url: 'https://api.example.com/chat',
      snapshotUrl: 'https://api.example.com/snap',
      fetch: vi.fn(async (reqUrl: RequestInfo | URL) => {
        if (String(reqUrl).includes('/snap')) {
          return new Response(JSON.stringify({ messages: [], finished: true }), { status: 200 });
        }
        return makeTextStreamResponse(
          [
            `data: ${JSON.stringify({ type: 'text-delta', delta: 'implicit-start' })}\n\n`,
            `data: ${JSON.stringify({ type: 'reasoning-delta', delta: 'implicit-rsn' })}\n\n`,
            `data: ${JSON.stringify({ type: 'abort' })}\n\n`,
            `data: ${JSON.stringify({ type: 'error', errorText: 'Stream broke' })}\n\n`,
          ],
          { 'content-type': 'text/event-stream' },
        );
      }) as unknown as typeof globalThis.fetch,
    });
    const abortEvents = await collect(
      abortAndErrTransport.run(createRunInput(), new AbortController().signal),
    );
    expect(abortEvents.some((e) => e.type === EventType.RUN_ERROR)).toBe(true);
    expect(
      (await abortAndErrTransport.fetchSnapshot!('t1', new AbortController().signal)).finished,
    ).toBe(true);

    const httpFailTransport = createVercelAiStreamTransport({
      url: 'https://api.example.com/chat',
      fetch: vi.fn(async () => new Response('Server error', { status: 500 })),
    });
    await expect(
      collect(httpFailTransport.run(createRunInput(), new AbortController().signal)),
    ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-STREAM-002'));

    for (const badSse of [
      `data: {bad\n\n`,
      `data: []\n\n`,
      `data: ${JSON.stringify({ missingType: true })}\n\n`,
      `data: ${JSON.stringify({ type: 'text-delta', delta: 5 })}\n\n`,
      `data: ${JSON.stringify({ type: 'reasoning-delta', delta: 5 })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-start' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-delta' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-input-available' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-approval-request' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-output-available' })}\n\n`,
      `data: ${JSON.stringify({ type: 'tool-output-error' })}\n\n`,
    ]) {
      const badUi = createVercelAiStreamTransport({
        url: 'https://api.example.com/chat',
        format: 'ui-message-stream',
        fetch: vi.fn(async () => makeTextStreamResponse([badSse])),
      });
      await expect(
        collect(badUi.run(createRunInput(), new AbortController().signal)),
      ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-ADAPTER-001'));
    }
  });

  it('supports legacy line-prefixed Data Stream (0:/g:/9:/a:/e:/d:/3:) and throws HUI-AI-ADAPTER-001 on bad frames', async () => {
    const lines = [
      `g:"Thinking step"\n`,
      `0:"Hello legacy"\n`,
      `9:{"toolCallId":"tc9","toolName":"calc","args":{"x":1}}\n`,
      `a:{"toolCallId":"tc9","result":"2"}\n`,
      `e:{"finishReason":"tool-calls"}\n`,
      `d:{"finishReason":"stop","usage":{"promptTokens":6,"completionTokens":4}}\n`,
      `3:"Legacy error"`,
    ];

    const transport = createVercelAiStreamTransport({
      url: 'https://api.example.com/legacy',
      format: 'auto',
      fetch: vi.fn(async () =>
        makeTextStreamResponse(lines, {
          'content-type': 'text/plain; charset=utf-8',
          'x-vercel-ai-data-stream': 'v1',
        }),
      ),
    });

    const events = await collect(transport.run(createRunInput(), new AbortController().signal));
    expect(events.map((e) => e.type)).toEqual([
      EventType.RUN_STARTED,
      EventType.REASONING_START,
      EventType.REASONING_MESSAGE_START,
      EventType.REASONING_MESSAGE_CONTENT,
      EventType.TEXT_MESSAGE_START,
      EventType.TEXT_MESSAGE_CONTENT,
      EventType.TOOL_CALL_START,
      EventType.TOOL_CALL_ARGS,
      EventType.TOOL_CALL_END,
      EventType.TOOL_CALL_RESULT,
      EventType.REASONING_MESSAGE_END,
      EventType.REASONING_END,
      EventType.STEP_FINISHED,
      EventType.TEXT_MESSAGE_END,
      EventType.RUN_FINISHED,
      EventType.RUN_ERROR,
    ]);

    for (const badLine of [
      `z:{"unknown":true}\n`,
      `no-colon-line\n`,
      `0:{invalid-json\n`,
      `0:123\n`,
      `g:123\n`,
      `9:"not-obj"\n`,
      `9:{"toolCallId":"x"}\n`,
      `a:"not-obj"\n`,
      `a:{}\n`,
    ]) {
      const badDataStream = createVercelAiStreamTransport({
        url: 'https://api.example.com/legacy',
        format: 'data-stream',
        fetch: vi.fn(async () =>
          makeTextStreamResponse([badLine], { 'content-type': 'text/plain' }),
        ),
      });
      await expect(
        collect(badDataStream.run(createRunInput(), new AbortController().signal)),
      ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-ADAPTER-001'));
    }

    const overflowTransport = createVercelAiStreamTransport({
      url: 'https://api.example.com/legacy',
      format: 'data-stream',
      maxBufferSize: 16,
      fetch: vi.fn(async () =>
        makeTextStreamResponse([`0:"${'a'.repeat(40)}"`], { 'content-type': 'text/plain' }),
      ),
    });
    await expect(
      collect(overflowTransport.run(createRunInput(), new AbortController().signal)),
    ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-STREAM-003'));

    // Multi-line chunk whose aggregate bytes exceed maxBufferSize succeeds when each line fits
    const multiLineChunk = [
      '0:"hi"\n',
      '0:"ok"\n',
      '0:"go"\n',
      '0:"ye"\n',
      'd:{"finishReason":"stop"}\n',
    ].join('');
    const multiLineTransport = createVercelAiStreamTransport({
      url: 'https://api.example.com/legacy-multiline',
      format: 'data-stream',
      maxBufferSize: 32,
      fetch: vi.fn(async () =>
        makeTextStreamResponse([multiLineChunk], { 'content-type': 'text/plain' }),
      ),
    });
    const multiLineEvents = await collect(
      multiLineTransport.run(createRunInput(), new AbortController().signal),
    );
    expect(multiLineEvents.some((e) => e.type === EventType.RUN_FINISHED)).toBe(true);

    // Official v4 legacy Data Stream prefixes (f:, 2:, 8:, b:, c:, h:, i:, j:, k:)
    const v4Lines = [
      `f:{"messageId":"v4-msg-1"}\n`,
      `2:[{"stage":"init"}]\n`,
      `8:[{"note":"meta"}]\n`,
      `b:{"toolCallId":"tc-s","toolName":"stream_tool"}\n`,
      `c:{"toolCallId":"tc-s","argsTextDelta":"{\\"k\\":1}"}\n`,
      `h:{"sourceType":"url","id":"src-1","url":"https://example.com"}\n`,
      `i:{"data":"redacted"}\n`,
      `j:{"signature":"sig"}\n`,
      `k:{"data":"img","mimeType":"image/png"}\n`,
      `d:{"finishReason":"stop"}\n`,
    ];
    const v4Transport = createVercelAiStreamTransport({
      url: 'https://api.example.com/legacy-v4',
      format: 'data-stream',
      fetch: vi.fn(async () => makeTextStreamResponse(v4Lines, { 'content-type': 'text/plain' })),
    });
    const v4Events = await collect(v4Transport.run(createRunInput(), new AbortController().signal));
    expect(v4Events.some((e) => e.type === EventType.TOOL_CALL_START)).toBe(true);
    expect(v4Events.some((e) => e.type === EventType.TOOL_CALL_ARGS)).toBe(true);
    expect(
      v4Events.some(
        (e) =>
          e.type === EventType.CUSTOM && (e as Record<string, unknown>).name === 'hopeui.citation',
      ),
    ).toBe(true);
    expect(v4Events.some((e) => e.type === EventType.RUN_FINISHED)).toBe(true);
  });
});

describe('loadAgUiClient & fromAgUiAgent', () => {
  it('loads optional @ag-ui/client peer dynamically and bridges Observable and AsyncIterable agents including error and abort', async () => {
    const clientMod = await loadAgUiClient();
    expect(typeof clientMod.AbstractAgent).toBe('function');
    // Cached second call returns same object
    expect(await loadAgUiClient()).toBe(clientMod);

    const unsubscribeSpy = vi.fn();
    const observableAgent = {
      run: () => ({
        subscribe(observer: { next?: (e: AgUiEvent) => void; complete?: () => void }) {
          queueMicrotask(() => {
            observer.next?.({ type: EventType.RUN_STARTED, threadId: 't1', runId: 'r1' });
            observer.next?.({ type: EventType.RUN_FINISHED, threadId: 't1', runId: 'r1' });
            observer.complete?.();
          });
          return { unsubscribe: unsubscribeSpy };
        },
      }),
    };

    const transport = fromAgUiAgent(observableAgent);
    const events = await collect(transport.run(createRunInput(), new AbortController().signal));
    expect(events.map((e) => e.type)).toEqual([EventType.RUN_STARTED, EventType.RUN_FINISHED]);
    expect(unsubscribeSpy).toHaveBeenCalled();

    // Observable error propagation + teardown function
    const fnUnsub = vi.fn();
    const errAgent = {
      run: () => ({
        subscribe(observer: { error?: (err: unknown) => void }) {
          queueMicrotask(() => observer.error?.(new Error('observable failed')));
          return fnUnsub;
        },
      }),
    };
    await expect(
      collect(fromAgUiAgent(errAgent).run(createRunInput(), new AbortController().signal)),
    ).rejects.toThrowError('observable failed');
    expect(fnUnsub).toHaveBeenCalled();

    // AbortSignal unsubscribes Observable and invokes abortRun()
    const abortRunSpy = vi.fn();
    const controller = new AbortController();
    const hangingAgent = {
      abortRun: abortRunSpy,
      run: () => ({
        subscribe() {
          queueMicrotask(() => controller.abort());
          return { unsubscribe: vi.fn() };
        },
      }),
    };
    await expect(
      collect(fromAgUiAgent(hangingAgent).run(createRunInput(), controller.signal)),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(abortRunSpy).toHaveBeenCalled();

    // Pre-aborted signal throws AbortError immediately
    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      collect(fromAgUiAgent(observableAgent).run(createRunInput(), preAborted.signal)),
    ).rejects.toMatchObject({ name: 'AbortError' });

    const asyncAgent = {
      async *run() {
        yield { type: EventType.CUSTOM, name: 'ping', value: 1 };
      },
    };
    const asyncEvents = await collect(
      fromAgUiAgent(asyncAgent).run(createRunInput(), new AbortController().signal),
    );
    expect(asyncEvents).toHaveLength(1);
  });

  it('throws HUI-AI-ADAPTER-001 on invalid agent or unsupported run() return value', async () => {
    expect(() => fromAgUiAgent(null as never)).toThrowError(/Invalid AG-UI agent/);
    try {
      fromAgUiAgent({} as never);
    } catch (err) {
      expect(isHopeUIError(err, 'HUI-AI-ADAPTER-001')).toBe(true);
    }

    const badReturnTransport = fromAgUiAgent({
      run: () => 42 as never,
    });
    await expect(
      collect(badReturnTransport.run(createRunInput(), new AbortController().signal)),
    ).rejects.toSatisfy((err: unknown) => isHopeUIError(err, 'HUI-AI-ADAPTER-001'));
  });
});
