// SPDX-License-Identifier: MIT

import { EventType, type Message } from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAiThreadStore, useAiThread } from '../runtime/index.js';
import {
  withResilience,
  type AgUiEvent,
  type AiRunInput,
  type AiTransport,
} from '../transport/index.js';

function createMockTransport(
  eventsOrHandler:
    AgUiEvent[] | ((input: AiRunInput, signal: AbortSignal) => AsyncIterable<AgUiEvent>),
  extras?: Partial<Pick<AiTransport, 'reconnect' | 'fetchSnapshot'>>,
): AiTransport {
  return {
    protocol: 'ag-ui',
    async *run(input, signal) {
      if (typeof eventsOrHandler === 'function') {
        yield* eventsOrHandler(input, signal);
        return;
      }
      for (const ev of eventsOrHandler) {
        if (signal.aborted) {
          return;
        }
        yield ev;
      }
    },
    ...extras,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createAiThreadStore — event reduction & lifecycle', () => {
  it('reduces full AG-UI event sequences including text, reasoning, incremental tool args, state, usage, and ring buffer', async () => {
    let clock = 1000;
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      threadId: 'th-1',
      now: () => {
        clock += 1000;
        return clock;
      },
    });

    store.dispatch({ type: EventType.RUN_STARTED, threadId: 'th-1', runId: 'run-42' });
    store.dispatch({ type: EventType.REASONING_START, messageId: 'a1' });
    store.dispatch({ type: EventType.REASONING_MESSAGE_START, messageId: 'a1', role: 'reasoning' });
    store.dispatch({
      type: EventType.REASONING_MESSAGE_CONTENT,
      messageId: 'a1',
      delta: 'Step 1. ',
    });
    store.dispatch({ type: EventType.REASONING_MESSAGE_CHUNK, delta: 'Step 2.' });
    store.dispatch({ type: EventType.REASONING_MESSAGE_END, messageId: 'a1' });
    store.dispatch({ type: EventType.REASONING_END, messageId: 'a1' });

    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-1',
      toolCallName: 'search_docs',
      parentMessageId: 'a1',
    });
    store.dispatch({
      type: EventType.TOOL_CALL_ARGS,
      toolCallId: 'tc-1',
      delta: '{"query":"hopeui',
    });
    // Force flush via RUN_STARTED-like check using fake raf
    store.dispatch({
      type: EventType.TOOL_CALL_CHUNK,
      delta: ' tokens","limit":5}',
    });
    store.dispatch({ type: EventType.TOOL_CALL_END, toolCallId: 'tc-1' });
    store.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      messageId: 'tm-1',
      toolCallId: 'tc-1',
      content: 'found 5 docs',
    });

    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'a1' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'Hello ' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CHUNK, delta: 'world!' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_END, messageId: 'a1' });

    store.dispatch({ type: EventType.STATE_SNAPSHOT, snapshot: { count: 1 } });
    store.dispatch({
      type: EventType.STATE_DELTA,
      delta: [{ op: 'replace', path: '/count', value: 2 }],
    });

    for (let i = 0; i < 210; i += 1) {
      store.dispatch({ type: EventType.CUSTOM, name: 'metric', value: i });
    }

    store.dispatch({
      type: EventType.RUN_FINISHED,
      threadId: 'th-1',
      runId: 'run-42',
      usage: [
        { provider: 'hope', model: 'm1', inputTokens: 10, outputTokens: 20, totalTokens: 30 },
      ],
    });

    const state = store.getState();
    expect(state.status).toBe('idle');
    expect(state.runId).toBe('run-42');
    expect(state.messages).toHaveLength(1);
    expect(state.messages[0]).toMatchObject({
      id: 'a1',
      role: 'assistant',
      content: 'Hello world!',
      streaming: false,
    });
    expect(state.reasoning.a1.text).toBe('Step 1. Step 2.');
    expect(state.reasoning.a1.endedAt).toBeGreaterThan(state.reasoning.a1.startedAt);
    expect(state.toolCalls['tc-1']).toMatchObject({
      name: 'search_docs',
      args: { query: 'hopeui tokens', limit: 5 },
      status: 'done',
      result: 'found 5 docs',
    });
    expect(state.state).toEqual({ count: 2 });
    expect(state.events).toHaveLength(200);
    expect((state.events[0] as { value?: number }).value).toBe(10);
    expect(state.usage).toHaveLength(1);
    expect(state.usage[0].totalTokens).toBe(30);
  });

  it('repairs truncated JSON tool arguments incrementally via untruncate-json', () => {
    vi.useFakeTimers();
    const store = createAiThreadStore({ transport: createMockTransport([]) });
    store.dispatch({ type: EventType.TOOL_CALL_START, toolCallId: 'tc-p', toolCallName: 'calc' });
    store.dispatch({
      type: EventType.TOOL_CALL_ARGS,
      toolCallId: 'tc-p',
      delta: '{"expr":"2+2","tags":["math',
    });
    vi.advanceTimersByTime(32);

    expect(store.getState().toolCalls['tc-p'].args).toEqual({
      expr: '2+2',
      tags: ['math'],
    });
  });

  it('handles invalid STATE_DELTA by emitting HUI-AI-PATCH-001, keeping old state, and reconciling via fetchSnapshot', async () => {
    vi.useFakeTimers();
    const errors: HopeUIError[] = [];
    const fetchSnapshot = vi.fn(async () => ({
      messages: [{ id: 'snap-1', role: 'assistant' as const, content: 'reconciled' }],
      state: { safe: true },
      finished: true,
    }));

    const store = createAiThreadStore({
      transport: createMockTransport([], { fetchSnapshot }),
      initialState: { count: 1 },
      onError: (e) => errors.push(e),
    });

    store.dispatch({
      type: EventType.STATE_DELTA,
      delta: [{ op: 'replace', path: '/nonexistent/nested', value: 99 }],
    });

    expect(errors).toHaveLength(1);
    expect(isHopeUIError(errors[0], 'HUI-AI-PATCH-001')).toBe(true);
    expect(store.getState().state).toEqual({ count: 1 });

    await vi.runAllTimersAsync();
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(store.getState().state).toEqual({ safe: true });
    expect(store.getState().messages[0].content).toBe('reconciled');
  });

  it('handles HITL RUN_FINISHED interrupt and sends ResumeEntry on same threadId via resolveInterrupt', async () => {
    const receivedInputs: AiRunInput[] = [];
    let callIdx = 0;

    const transport = createMockTransport(async function* (input) {
      receivedInputs.push(input);
      callIdx += 1;
      if (callIdx === 1) {
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        yield {
          type: EventType.TOOL_CALL_START,
          toolCallId: 'tc-del',
          toolCallName: 'delete_record',
        };
        yield { type: EventType.TOOL_CALL_END, toolCallId: 'tc-del' };
        yield {
          type: EventType.RUN_FINISHED,
          threadId: input.threadId,
          runId: input.runId,
          outcome: {
            type: 'interrupt',
            interrupts: [
              {
                id: 'intr-1',
                reason: 'tool-approval',
                message: 'Approve delete_record?',
                toolCallId: 'tc-del',
              },
            ],
          },
        };
        return;
      }
      yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
      yield { type: EventType.TEXT_MESSAGE_START, messageId: 'a2' };
      yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a2', delta: 'Deleted.' };
      yield { type: EventType.TEXT_MESSAGE_END, messageId: 'a2' };
      yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
    });

    const store = createAiThreadStore({ transport, threadId: 'thread-hitl' });
    await store.send('Delete old item');

    expect(store.getState().status).toBe('awaiting-approval');
    expect(store.getState().interrupts).toHaveLength(1);
    expect(store.getState().toolCalls['tc-del'].status).toBe('awaiting-approval');

    await store.resolveInterrupt('intr-1', { approved: true, payload: { confirm: true } });

    expect(receivedInputs).toHaveLength(2);
    expect(receivedInputs[1].threadId).toBe('thread-hitl');
    expect(receivedInputs[1].resume).toEqual([
      { interruptId: 'intr-1', status: 'resolved', payload: { confirm: true } },
    ]);
    expect(store.getState().status).toBe('idle');
    expect(store.getState().messages.at(-1)?.content).toBe('Deleted.');
  });

  it('enforces maxMessages (preserving system messages) and maxMessageBytes (truncating + HUI-AI-STREAM-003)', async () => {
    const errors: HopeUIError[] = [];
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      initialMessages: [{ id: 'sys', role: 'system', content: 'Be helpful.' }],
      maxMessages: 3,
      maxMessageBytes: 10,
      onError: (e) => errors.push(e),
    });

    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'm1', role: 'user' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'm1', delta: 'one' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'm2', role: 'assistant' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'm2', delta: 'two' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'm3', role: 'user' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'm3', delta: 'three' });

    // Oversize delta triggers immediate flush + HUI-AI-STREAM-003
    store.dispatch({
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: 'm3',
      delta: '0123456789012345',
    });

    const state = store.getState();
    expect(state.messages).toHaveLength(3);
    expect(state.messages[0].role).toBe('system');
    expect(state.messages.find((m) => m.id === 'm1')).toBeUndefined();
    const m3 = state.messages.find((m) => m.id === 'm3');
    expect(m3?.truncated).toBe(true);
    expect(new TextEncoder().encode(m3?.content ?? '').byteLength).toBeLessThanOrEqual(10);
    expect(state.status).toBe('error');
    expect(state.error?.code).toBe('HUI-AI-STREAM-003');
    expect(errors.some((e) => e.code === 'HUI-AI-STREAM-003')).toBe(true);
  });

  it('coalesces 100 rapid deltas under rAF into <= 2 subscriber notifications and supports Node timeout fallback', () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);

    const store = createAiThreadStore({ transport: createMockTransport([]) });
    let notifyCount = 0;
    store.subscribe(() => {
      notifyCount += 1;
    });

    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'a1' });
    for (let i = 0; i < 100; i += 1) {
      store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'x' });
    }
    expect(notifyCount).toBe(0);
    expect(rafCallbacks).toHaveLength(1);
    rafCallbacks[0](16);

    expect(notifyCount).toBeLessThanOrEqual(2);
    expect(store.getState().messages[0].content).toHaveLength(100);

    // Fallback when requestAnimationFrame is unavailable (Node SSR/headless)
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', undefined);
    try {
      const nodeStore = createAiThreadStore({ transport: createMockTransport([]) });
      let nodeNotifies = 0;
      nodeStore.subscribe(() => {
        nodeNotifies += 1;
      });
      nodeStore.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'n1' });
      nodeStore.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'n1', delta: 'hi' });
      vi.advanceTimersByTime(16);
      expect(nodeNotifies).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supports stop, regenerate, RUN_ERROR, MESSAGES_SNAPSHOT, reset, and mirrors withResilience connectionStatus', async () => {
    let runCount = 0;
    const rawTransport: AiTransport = {
      protocol: 'ag-ui',
      async *run(input, signal) {
        runCount += 1;
        if (runCount === 1) {
          yield { type: EventType.TEXT_MESSAGE_START, messageId: 'a1' };
          yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'first' };
          yield { type: EventType.RUN_ERROR, message: 'rate limited', code: 'E_RATE' };
          return;
        }
        if (runCount === 2) {
          yield { type: EventType.TEXT_MESSAGE_START, messageId: 'a2' };
          yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a2', delta: 'second' };
          yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
          return;
        }
        // Run 3: wait until aborted
        await new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve(), { once: true });
        });
      },
    };

    const resilient = withResilience(rawTransport);
    const store = createAiThreadStore({ transport: resilient });

    await store.send('Question');
    expect(store.getState().status).toBe('error');
    expect(store.getState().error).toEqual({ message: 'rate limited', code: 'E_RATE' });

    await store.regenerate();
    expect(store.getState().status).toBe('idle');
    expect(store.getState().messages.map((m) => m.content)).toEqual(['Question', 'second']);

    // Snapshot with mixed roles
    store.dispatch({
      type: EventType.MESSAGES_SNAPSHOT,
      messages: [
        { id: 'd1', role: 'developer', content: 'Dev note' },
        { id: 'u1', role: 'user', content: [{ type: 'text', text: 'Part text' }] },
        { id: 't1', role: 'tool', content: 'tool out', toolCallId: 'tc-1' },
        { id: 'r1', role: 'reasoning', content: 'thought' },
        { id: 'act1', role: 'activity', activityType: 'step', content: {} },
      ],
    });
    store.dispatch({
      type: EventType.RUN_FINISHED,
      threadId: 't',
      runId: 'r',
      outcome: { type: 'cancelled' },
    });
    expect(store.getState().status).toBe('cancelled');
    expect(store.getState().messages).toHaveLength(3);
    expect(store.getState().reasoning.r1.text).toBe('thought');

    // Start run 3 and stop mid-flight
    const run3 = store.send('Slow request');
    store.stop();
    await run3;
    expect(store.getState().status).toBe('cancelled');

    store.reset();
    expect(store.getState().messages).toHaveLength(0);
    expect(store.getState().status).toBe('idle');
  });

  it('connects to React via useAiThread', async () => {
    const store = createAiThreadStore({
      transport: createMockTransport([
        { type: EventType.TEXT_MESSAGE_START, messageId: 'a1' },
        { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'Hi from hook' },
        { type: EventType.TEXT_MESSAGE_END, messageId: 'a1' },
        { type: EventType.RUN_FINISHED, threadId: 'th', runId: 'r1' },
      ]),
    });

    const { result } = renderHook(() => useAiThread(store));
    expect(result.current.state.messages).toHaveLength(0);

    await act(async () => {
      await result.current.send('Hello');
    });

    expect(result.current.state.messages).toHaveLength(2);
    expect(result.current.state.messages[1].content).toBe('Hi from hook');
  });

  it('covers transport failure handling, reject interrupt, surrogate truncation, and system-only message eviction', async () => {
    const errors: HopeUIError[] = [];
    const seenInputs: AiRunInput[] = [];
    let attempt = 0;

    const transport = createMockTransport(async function* (input) {
      seenInputs.push(input);
      attempt += 1;
      if (attempt === 1) {
        throw new Error('transport boom');
      }
      yield { type: EventType.TEXT_MESSAGE_CHUNK, delta: 'Fresh' };
      yield {
        type: EventType.TOOL_CALL_RESULT,
        messageId: 'tr',
        toolCallId: 'tc-orphan',
        content: 'ok',
      };
      yield {
        type: EventType.RUN_ERROR,
        message: 'failed with usage',
        usage: [{ provider: 'hope', model: 'm1', inputTokens: 2, outputTokens: 3, totalTokens: 5 }],
      };
    });

    const store = createAiThreadStore({
      transport,
      initialMessages: [
        { id: 's1', role: 'system', content: 'Sys', name: 'sys' },
        { id: 'd1', role: 'developer', content: 'Dev', name: 'dev' },
        { id: 't1', role: 'tool', content: 'ToolRes', toolCallId: 'tc-0' },
        { id: 'a0', role: 'assistant', content: 'Prev', name: 'bot' },
      ],
      maxMessageBytes: 6,
      onError: (e) => errors.push(e),
    });

    await store.send('First', {
      tools: [{ name: 't', description: 'desc' }],
      context: [{ description: 'ctx', value: 'v' }],
      forwardedProps: { trace: 1 },
      state: { init: true },
    });
    expect(store.getState().status).toBe('error');
    expect(store.getState().error?.code).toBe('HUI-AI-STREAM-002');
    expect(errors.length).toBeGreaterThanOrEqual(1);

    // Reject interrupt path
    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-rej',
      toolCallName: 'risky',
    });
    store.dispatch({
      type: EventType.RUN_FINISHED,
      threadId: 'th',
      runId: 'r',
      outcome: {
        type: 'interrupt',
        interrupts: [{ id: 'intr-r', reason: 'risk', toolCallId: 'tc-rej' }],
      },
    });
    await store.resolveInterrupt('intr-r', { approved: false, metadata: { why: 'no' } });
    expect(seenInputs.at(-1)?.resume).toEqual([
      { interruptId: 'intr-r', status: 'cancelled', metadata: { why: 'no' } },
    ]);
    expect(store.getState().toolCalls['tc-rej'].status).toBe('error');
    expect(store.getState().toolCalls['tc-orphan'].status).toBe('done');

    // Surrogate-pair UTF-8 truncation boundary (4-byte emoji across byte ceiling)
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'emoji' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'emoji', delta: '' });
    store.dispatch({
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: 'emoji',
      delta: 'abc\u{1f600}xyz',
    });
    const emojiMsg = store.getState().messages.find((m) => m.id === 'emoji');
    expect(emojiMsg?.truncated).toBe(true);
    expect(new TextEncoder().encode(emojiMsg?.content ?? '').byteLength).toBeLessThanOrEqual(6);

    // Invalid non-array STATE_DELTA + all-system eviction
    const sysStore = createAiThreadStore({
      transport: createMockTransport([]),
      maxMessages: 2,
      initialMessages: [
        { id: 'sys-1', role: 'system', content: 'A' },
        { id: 'sys-2', role: 'system', content: 'B' },
      ],
      onError: (e) => errors.push(e),
    });
    sysStore.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'sys-3', role: 'system' });
    sysStore.dispatch({ type: EventType.STATE_DELTA, delta: 'not-an-array' as unknown as [] });
    sysStore.dispatch({ type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' });
    expect(sysStore.getState().messages).toHaveLength(2);
    expect(errors.some((e) => e.code === 'HUI-AI-PATCH-001')).toBe(true);

    // Orphan/no-id edge events + concurrent send aborting prior run + failing snapshot reconcile
    const failingReconcileStore = createAiThreadStore({
      transport: createMockTransport(
        async function* (input, signal) {
          yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
          await new Promise<void>((resolve) => {
            signal.addEventListener('abort', () => resolve(), { once: true });
          });
        },
        {
          fetchSnapshot: async () => {
            throw new Error('snapshot unavailable');
          },
        },
      ),
    });
    failingReconcileStore.dispatch({
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: '',
      delta: 'x',
    });
    failingReconcileStore.dispatch({ type: EventType.TOOL_CALL_ARGS, toolCallId: '', delta: '{}' });
    failingReconcileStore.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      messageId: 'm',
      toolCallId: '',
      content: 'x',
    });
    failingReconcileStore.dispatch({
      type: EventType.TEXT_MESSAGE_START,
      messageId: 'dup',
      role: 'assistant',
      name: 'bot',
    });
    failingReconcileStore.dispatch({
      type: EventType.TEXT_MESSAGE_START,
      messageId: 'dup',
      role: 'assistant',
      name: 'bot2',
    });
    failingReconcileStore.dispatch({
      type: EventType.STATE_DELTA,
      delta: [{ op: 'remove', path: '/missing' }],
    });

    const firstRun = failingReconcileStore.send('Run A');
    const secondRun = failingReconcileStore.send('Run B');
    failingReconcileStore.stop();
    await Promise.all([firstRun, secondRun]);
    expect(failingReconcileStore.getState().status).toBe('cancelled');
  });

  it('supports idempotent dispose(), aborts in-flight run and reconcile, and prevents stale snapshot overwrites', async () => {
    vi.useFakeTimers();
    let activeSignalAborted = false;
    let reconcileSignalAborted = false;
    const snapshotDeferred: {
      resolve?: (value: { messages: []; state: unknown; finished: boolean }) => void;
    } = {};

    const baseTransport: AiTransport = {
      protocol: 'ag-ui',
      async *run(input, signal) {
        if (signal.aborted) {
          activeSignalAborted = true;
          return;
        }
        signal.addEventListener(
          'abort',
          () => {
            activeSignalAborted = true;
          },
          { once: true },
        );
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        await new Promise<void>((resolve) => {
          if (signal.aborted) {
            resolve();
            return;
          }
          signal.addEventListener('abort', () => resolve(), { once: true });
        });
      },
      async fetchSnapshot(_threadId, signal) {
        signal.addEventListener(
          'abort',
          () => {
            reconcileSignalAborted = true;
          },
          { once: true },
        );
        return await new Promise((resolve) => {
          snapshotDeferred.resolve = resolve;
        });
      },
    };

    const resilient = withResilience(baseTransport);
    const store = createAiThreadStore({
      transport: resilient,
      initialState: { version: 1 },
    });

    let listenerCalls = 0;
    store.subscribe(() => {
      listenerCalls += 1;
    });

    // Trigger a slow snapshot reconciliation via invalid STATE_DELTA, then reset before it resolves.
    store.dispatch({
      type: EventType.STATE_DELTA,
      delta: [{ op: 'replace', path: '/missing/key', value: 42 }],
    });
    expect(snapshotDeferred.resolve).toBeDefined();

    store.reset([{ id: 'fresh-u1', role: 'user', content: 'Fresh thread' }]);
    expect(reconcileSignalAborted).toBe(true);

    snapshotDeferred.resolve?.({
      messages: [],
      state: { stale: true },
      finished: true,
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(store.getState().state).toEqual({ version: 1 });
    expect(store.getState().messages.map((m) => m.id)).toEqual(['fresh-u1']);

    // Start an active run, queue a pending delta flush, and dispose idempotently.
    const runPromise = store.send('Long running');
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'a-live' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a-live', delta: 'hi' });

    const callsBeforeDispose = listenerCalls;
    store.dispose();
    store.dispose(); // Idempotent second call must not throw.

    await runPromise;
    await vi.runAllTimersAsync();

    expect(activeSignalAborted).toBe(true);
    expect(listenerCalls).toBe(callsBeforeDispose);

    // Post-dispose calls are safe no-ops.
    const unsubAfter = store.subscribe(() => {
      listenerCalls += 1;
    });
    unsubAfter();
    await store.send('Ignored after dispose');
    await store.regenerate();
    await store.resolveInterrupt('i1', { approved: true });
    store.reset();
    expect(listenerCalls).toBe(callsBeforeDispose);
  });

  it('bounds reasoning and toolCalls on message eviction, caps orphan maps, and truncates oversized reasoning and tool args', () => {
    const errors: HopeUIError[] = [];
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      maxMessages: 2,
      maxMessageBytes: 12,
      onError: (e) => errors.push(e),
    });

    // Message m1 with coupled reasoning and toolCall
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'm1', role: 'assistant' });
    store.dispatch({ type: EventType.REASONING_MESSAGE_CONTENT, messageId: 'm1', delta: 'ok' });
    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-m1',
      toolCallName: 'lookup',
      parentMessageId: 'm1',
    });
    // m2 and m3 force m1 to be evicted
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'm2', role: 'assistant' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'm3', role: 'assistant' });

    // Orphan reasoning and toolCalls exceed maxMessages (2) -> bounded FIFO
    store.dispatch({ type: EventType.REASONING_MESSAGE_CONTENT, messageId: 'r1', delta: 'a' });
    store.dispatch({ type: EventType.REASONING_MESSAGE_CONTENT, messageId: 'r2', delta: 'b' });
    store.dispatch({ type: EventType.REASONING_MESSAGE_CONTENT, messageId: 'r3', delta: 'c' });

    store.dispatch({ type: EventType.TOOL_CALL_START, toolCallId: 'tc-o1', toolCallName: 't1' });
    store.dispatch({ type: EventType.TOOL_CALL_START, toolCallId: 'tc-o2', toolCallName: 't2' });
    store.dispatch({ type: EventType.TOOL_CALL_START, toolCallId: 'tc-o3', toolCallName: 't3' });

    // Oversize reasoning trace (> 12 bytes)
    store.dispatch({
      type: EventType.REASONING_MESSAGE_CONTENT,
      messageId: 'r3',
      delta: '0123456789abcdef',
    });
    // Extra delta after truncation is ignored
    store.dispatch({
      type: EventType.REASONING_MESSAGE_CONTENT,
      messageId: 'r3',
      delta: 'more',
    });

    // Oversize tool call argsText (> 12 bytes)
    store.dispatch({
      type: EventType.TOOL_CALL_ARGS,
      toolCallId: 'tc-o3',
      delta: '{"payload":"0123456789abcdef"}',
    });
    store.dispatch({
      type: EventType.TOOL_CALL_ARGS,
      toolCallId: 'tc-o3',
      delta: 'extra',
    });

    const state = store.getState();
    expect(state.messages.map((m) => m.id)).toEqual(['m2', 'm3']);
    expect(state.reasoning.m1).toBeUndefined();
    expect(state.toolCalls['tc-m1']).toBeUndefined();

    expect(Object.keys(state.reasoning)).toHaveLength(2);
    expect(state.reasoning.r1).toBeUndefined();
    expect(state.reasoning.r3.truncated).toBe(true);
    expect(new TextEncoder().encode(state.reasoning.r3.text).byteLength).toBeLessThanOrEqual(12);

    expect(Object.keys(state.toolCalls)).toHaveLength(2);
    expect(state.toolCalls['tc-o1']).toBeUndefined();
    expect(state.toolCalls['tc-o3'].truncated).toBe(true);
    expect(
      new TextEncoder().encode(state.toolCalls['tc-o3'].argsText).byteLength,
    ).toBeLessThanOrEqual(12);

    expect(errors.filter((e) => e.code === 'HUI-AI-STREAM-003').length).toBeGreaterThanOrEqual(2);
  });

  it('serializes assistant toolCalls in toProtocolMessages and guards regenerate() on empty/no-user and trailing tool turns', async () => {
    const receivedInputs: AiRunInput[] = [];
    const transport = createMockTransport(async function* (input) {
      receivedInputs.push(input);
      yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
      yield { type: EventType.TEXT_MESSAGE_START, messageId: `a-${receivedInputs.length}` };
      yield {
        type: EventType.TEXT_MESSAGE_CONTENT,
        messageId: `a-${receivedInputs.length}`,
        delta: 'Fresh answer',
      };
      yield { type: EventType.TEXT_MESSAGE_END, messageId: `a-${receivedInputs.length}` };
      yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
    });

    // Safe no-op when empty or system-only (no user turn)
    const emptyStore = createAiThreadStore({
      transport,
      initialMessages: [{ id: 'sys-0', role: 'system', content: 'Rules' }],
    });
    await emptyStore.regenerate();
    expect(receivedInputs).toHaveLength(0);

    // Hydrate history with assistant toolCalls via MESSAGES_SNAPSHOT and verify protocol serialization
    const store = createAiThreadStore({ transport });
    store.dispatch({
      type: EventType.MESSAGES_SNAPSHOT,
      messages: [
        { id: 'u1', role: 'user', content: 'Check weather' },
        {
          id: 'a1',
          role: 'assistant',
          content: 'Calling weather tool.',
          toolCalls: [
            {
              id: 'tc-weather',
              type: 'function',
              function: { name: 'get_weather', arguments: '{"city":"Paris"}' },
            },
          ],
        },
        { id: 'tm1', role: 'tool', content: '{"temp":22}', toolCallId: 'tc-weather' },
      ],
    });
    store.dispatch({
      type: EventType.REASONING_MESSAGE_CONTENT,
      messageId: 'a1',
      delta: 'Checking forecast.',
    });
    store.dispatch({ type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' });

    expect(store.getState().toolCalls['tc-weather']).toMatchObject({
      id: 'tc-weather',
      name: 'get_weather',
      parentMessageId: 'a1',
      args: { city: 'Paris' },
    });

    // Sending turn 2 includes historical assistant toolCalls on a1
    await store.send('And tomorrow?');
    expect(receivedInputs).toHaveLength(1);
    const assistantHistory = receivedInputs[0].messages.find((m) => m.id === 'a1');
    expect(assistantHistory).toMatchObject({
      id: 'a1',
      role: 'assistant',
      toolCalls: [
        {
          id: 'tc-weather',
          type: 'function',
          function: { name: 'get_weather', arguments: '{"city":"Paris"}' },
        },
      ],
    });

    // Append a tool message after the last assistant reply and regenerate -> strips assistant + tool back to last user turn
    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-next',
      toolCallName: 'forecast_next',
      parentMessageId: 'a-1',
    });
    store.dispatch({
      type: EventType.REASONING_MESSAGE_CONTENT,
      messageId: 'a-1',
      delta: 'Tomorrow reasoning',
    });
    store.dispatch({
      type: EventType.TEXT_MESSAGE_START,
      messageId: 'tm-2',
      role: 'tool',
    });
    store.dispatch({
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: 'tm-2',
      delta: '{"rain":false}',
    });
    store.dispatch({ type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' });

    await store.regenerate();
    expect(receivedInputs).toHaveLength(2);
    expect(receivedInputs[1].messages.map((m) => m.id)).toEqual([
      'u1',
      'a1',
      'tm1',
      receivedInputs[0].messages[3].id,
    ]);
    expect(store.getState().reasoning['a-1']).toBeUndefined();
    expect(store.getState().toolCalls['tc-next']).toBeUndefined();
  });

  it('enforces maxMessageBytes on TOOL_CALL_RESULT (string and object) and clears independent turn reasoning on regenerate()', async () => {
    const errors: HopeUIError[] = [];
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      maxMessageBytes: 16,
      onError: (e) => errors.push(e),
    });

    // Oversized string TOOL_CALL_RESULT
    store.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      toolCallId: 'tc-str',
      content: '0123456789abcdefghij',
    });
    expect(store.getState().toolCalls['tc-str']).toMatchObject({
      id: 'tc-str',
      status: 'done',
      truncated: true,
    });
    expect(
      new TextEncoder().encode(String(store.getState().toolCalls['tc-str'].result)).byteLength,
    ).toBeLessThanOrEqual(16);

    // Oversized object TOOL_CALL_RESULT
    store.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      toolCallId: 'tc-obj',
      content: { payload: '0123456789abcdefghij' },
    });
    expect(store.getState().toolCalls['tc-obj']).toMatchObject({
      id: 'tc-obj',
      status: 'done',
      truncated: true,
    });
    expect(
      new TextEncoder().encode(String(store.getState().toolCalls['tc-obj'].result)).byteLength,
    ).toBeLessThanOrEqual(16);
    expect(errors.filter((e) => e.code === 'HUI-AI-STREAM-003')).toHaveLength(2);

    // regenerate() clears independent rsn_* reasoning entries belonging to the regenerated turn
    let runCount = 0;
    const regenStore = createAiThreadStore({
      transport: createMockTransport(async function* (input) {
        runCount += 1;
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        yield {
          type: EventType.REASONING_MESSAGE_CONTENT,
          messageId: `rsn_turn_${runCount}`,
          delta: `Reasoning run ${runCount}`,
        };
        yield { type: EventType.TEXT_MESSAGE_START, messageId: `a_${runCount}`, role: 'assistant' };
        yield {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: `a_${runCount}`,
          delta: `Answer ${runCount}`,
        };
        yield { type: EventType.TEXT_MESSAGE_END, messageId: `a_${runCount}` };
        yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
      }),
    });

    await regenStore.send('First turn');
    expect(regenStore.getState().reasoning.rsn_turn_1?.text).toBe('Reasoning run 1');

    await regenStore.regenerate();
    expect(regenStore.getState().reasoning.rsn_turn_1).toBeUndefined();
    expect(regenStore.getState().reasoning.rsn_turn_2?.text).toBe('Reasoning run 2');
  });

  it('guards concurrent executeRun epoch, truncates MESSAGES_SNAPSHOT payloads, prevents prototype collisions, and clears orphan toolCalls on regenerate', async () => {
    // 1. Aborted Run #1 late rejection must not clobber active Run #2
    let runIndex = 0;
    let releaseRun2!: () => void;
    const epochStore = createAiThreadStore({
      transport: createMockTransport(async function* (input, signal) {
        runIndex += 1;
        const current = runIndex;
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        if (current === 1) {
          await new Promise<void>((_resolve, reject) => {
            signal.addEventListener(
              'abort',
              () => {
                // Reject asynchronously after Run #2 has already started
                queueMicrotask(() => {
                  const err = new Error('Aborted');
                  err.name = 'AbortError';
                  reject(err);
                });
              },
              { once: true },
            );
          });
          return;
        }
        await new Promise<void>((resolve) => {
          releaseRun2 = resolve;
        });
        yield { type: EventType.TEXT_MESSAGE_START, messageId: 'a-run2' };
        yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a-run2', delta: 'Run 2 ok' };
        yield { type: EventType.TEXT_MESSAGE_END, messageId: 'a-run2' };
        yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
      }),
    });

    const p1 = epochStore.send('First');
    const p2 = epochStore.send('Second');
    await p1;
    // Run #1 aborted, yet Run #2 must still be running (not overwritten to 'cancelled')
    expect(epochStore.getState().status).toBe('running');
    releaseRun2();
    await p2;
    expect(epochStore.getState().status).toBe('idle');
    expect(epochStore.getState().messages.at(-1)?.content).toBe('Run 2 ok');

    // 2. MESSAGES_SNAPSHOT enforces maxMessageBytes across roles & tool call arguments
    const snapErrors: HopeUIError[] = [];
    const snapStore = createAiThreadStore({
      transport: createMockTransport([]),
      maxMessageBytes: 10,
      onError: (e) => snapErrors.push(e),
    });
    snapStore.dispatch({
      type: EventType.MESSAGES_SNAPSHOT,
      messages: [
        { id: 'u-big', role: 'user', content: '0123456789abcdef' },
        {
          id: 'a-big',
          role: 'assistant',
          content: '0123456789abcdef',
          toolCalls: [
            {
              id: 'tc-big',
              type: 'function',
              function: { name: 'big_tool', arguments: '{"data":"0123456789abcdef"}' },
            },
          ],
        },
        { id: 'r-big', role: 'reasoning', content: '0123456789abcdef' },
      ],
    });
    expect(snapStore.getState().messages[0]?.truncated).toBe(true);
    expect(snapStore.getState().messages[1]?.truncated).toBe(true);
    expect(snapStore.getState().toolCalls['tc-big']?.truncated).toBe(true);
    expect(snapStore.getState().reasoning['r-big']?.truncated).toBe(true);
    expect(snapErrors.some((e) => e.code === 'HUI-AI-STREAM-003')).toBe(true);

    // 3. Prototype-safe null-proto records ignore Object.prototype keys like __proto__ / toString
    const protoStore = createAiThreadStore({ transport: createMockTransport([]) });
    protoStore.dispatch({
      type: EventType.REASONING_MESSAGE_CONTENT,
      messageId: 'toString',
      delta: 'safe',
    });
    protoStore.dispatch({
      type: EventType.REASONING_MESSAGE_END,
      messageId: 'toString',
    });
    protoStore.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: '__proto__',
      toolCallName: 'proto_tool',
    });
    protoStore.dispatch({
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: 'constructor',
      activityType: 'step',
      content: { ok: true },
    });
    protoStore.dispatch({
      type: EventType.SUBAGENT_STARTED,
      subagentRunId: 'valueOf',
      name: 'Sub',
    });
    protoStore.dispatch({ type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' });
    const protoState = protoStore.getState();
    expect(Object.getPrototypeOf(protoState.reasoning)).toBeNull();
    expect(Object.getPrototypeOf(protoState.toolCalls)).toBeNull();
    expect(Object.getPrototypeOf(protoState.activities)).toBeNull();
    expect(Object.getPrototypeOf(protoState.subagents)).toBeNull();
    expect(protoState.reasoning['toString']?.text).toBe('safe');
    expect(protoState.toolCalls['__proto__']?.name).toBe('proto_tool');
    expect(({} as Record<string, unknown>).name).toBeUndefined();

    // 4. regenerate() removes orphan toolCalls created in the regenerated turn
    let orphanRun = 0;
    const orphanStore = createAiThreadStore({
      transport: createMockTransport(async function* (input) {
        orphanRun += 1;
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        if (orphanRun === 1) {
          yield {
            type: EventType.TOOL_CALL_START,
            toolCallId: 'tc-orphan-turn1',
            toolCallName: 'lookup',
          };
          yield { type: EventType.TOOL_CALL_END, toolCallId: 'tc-orphan-turn1' };
        }
        yield { type: EventType.TEXT_MESSAGE_START, messageId: `a-${orphanRun}` };
        yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: `a-${orphanRun}`, delta: 'ok' };
        yield { type: EventType.TEXT_MESSAGE_END, messageId: `a-${orphanRun}` };
        yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
      }),
    });
    await orphanStore.send('Run with orphan tool');
    expect(orphanStore.getState().toolCalls['tc-orphan-turn1']).toBeDefined();
    await orphanStore.regenerate();
    expect(orphanStore.getState().toolCalls['tc-orphan-turn1']).toBeUndefined();

    // 5. fromProtocolMessages() clamps oversized encryptedValue on both messages and toolCalls at maxMessageBytes
    const encErrors: HopeUIError[] = [];
    const encStore = createAiThreadStore({
      transport: createMockTransport([]),
      maxMessageBytes: 12,
      onError: (e) => encErrors.push(e),
    });
    encStore.dispatch({
      type: EventType.MESSAGES_SNAPSHOT,
      messages: [
        {
          id: 'enc-rsn',
          role: 'reasoning',
          content: 'short',
          encryptedValue: 'E'.repeat(40),
        } as unknown as Message,
        {
          id: 'enc-asst',
          role: 'assistant',
          content: 'ok',
          encryptedValue: 'M'.repeat(40),
          toolCalls: [
            {
              id: 'enc-tc',
              type: 'function',
              function: { name: 'run', arguments: '{}' },
              encryptedValue: 'T'.repeat(40),
            },
          ],
        } as unknown as Message,
      ],
    });
    const encState = encStore.getState();
    expect(encState.reasoning['enc-rsn']?.encryptedValue).toHaveLength(12);
    expect(encState.reasoning['enc-rsn']?.truncated).toBe(true);
    expect(encState.messages.find((m) => m.id === 'enc-asst')?.encryptedValue).toHaveLength(12);
    expect(encState.messages.find((m) => m.id === 'enc-asst')?.truncated).toBe(true);
    expect(encState.toolCalls['enc-tc']?.encryptedValue).toHaveLength(12);
    expect(encState.toolCalls['enc-tc']?.truncated).toBe(true);
    expect(encState.error?.code).toBe('HUI-AI-STREAM-003');
    expect(encErrors.filter((e) => e.code === 'HUI-AI-STREAM-003')).toHaveLength(1);
  });
});
