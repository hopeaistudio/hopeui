// SPDX-License-Identifier: MIT

import { EventType } from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAiThreadStore } from '../runtime/index.js';
import type { AgUiEvent, AiRunInput, AiTransport } from '../transport/index.js';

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

describe('AiThreadStore — complete 31 AG-UI event coverage', () => {
  it('reduces RUN_STARTED parentRunId, RUN_FINISHED runResult & pendingToolCallIds, CUSTOM onCustomEvent, and RAW', () => {
    vi.useFakeTimers();
    const customEvents: AgUiEvent[] = [];
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      onCustomEvent: (ev) => customEvents.push(ev),
    });

    store.dispatch({
      type: EventType.RUN_STARTED,
      threadId: 'th-parent',
      runId: 'run-2',
      parentRunId: 'run-1',
    });
    store.dispatch({ type: EventType.CUSTOM, name: 'hopeui.citation', value: { id: 'c1' } });
    store.dispatch({ type: EventType.RAW, event: { vendor: 'raw-frame' }, source: 'upstream' });
    store.dispatch({
      type: EventType.RUN_FINISHED,
      threadId: 'th-parent',
      runId: 'run-2',
      result: { summary: 'done' },
      outcome: { type: 'success', pendingToolCallIds: ['tc-client-1'] },
    });

    const state = store.getState();
    expect(state.parentRunId).toBe('run-1');
    expect(state.runResult).toEqual({ summary: 'done' });
    expect(state.pendingToolCallIds).toEqual(['tc-client-1']);
    expect(customEvents).toHaveLength(1);
    expect(state.events).toHaveLength(2);
    expect(state.events[1].type).toBe(EventType.RAW);
  });

  it('handles REASONING_ENCRYPTED_VALUE for message & tool-call with 2 MiB guard, protocol round-trip, and zero Web Storage writes', async () => {
    vi.useFakeTimers();
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const receivedInputs: AiRunInput[] = [];
    const errors: HopeUIError[] = [];

    const transport = createMockTransport(async function* (input) {
      receivedInputs.push(input);
      yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
    });

    const store = createAiThreadStore({
      transport,
      maxMessageBytes: 32,
      onError: (e) => errors.push(e),
    });

    store.dispatch({ type: EventType.TEXT_MESSAGE_START, messageId: 'a1', role: 'assistant' });
    store.dispatch({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'Hi' });
    store.dispatch({
      type: EventType.REASONING_ENCRYPTED_VALUE,
      subtype: 'message',
      entityId: 'a1',
      encryptedValue: 'enc-msg-token',
      subagentRunId: 'sub-1',
    });
    store.dispatch({
      type: EventType.REASONING_ENCRYPTED_VALUE,
      subtype: 'message',
      entityId: 'rsn-standalone',
      encryptedValue: 'enc-rsn-token',
    });
    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-1',
      toolCallName: 'lookup',
      parentMessageId: 'a1',
    });
    store.dispatch({
      type: EventType.REASONING_ENCRYPTED_VALUE,
      subtype: 'tool-call',
      entityId: 'tc-1',
      encryptedValue: 'enc-tc-token',
    });
    vi.advanceTimersByTime(32);

    expect(store.getState().reasoning.a1.encryptedValue).toBe('enc-msg-token');
    expect(store.getState().toolCalls['tc-1'].encryptedValue).toBe('enc-tc-token');
    expect(setItemSpy).not.toHaveBeenCalled();

    await store.send('Follow-up');
    expect(receivedInputs).toHaveLength(1);
    const assistantMsg = receivedInputs[0].messages.find((m) => m.id === 'a1') as
      (Record<string, unknown> & { toolCalls?: Array<Record<string, unknown>> }) | undefined;
    expect(assistantMsg?.encryptedValue).toBe('enc-msg-token');
    expect(assistantMsg?.toolCalls?.[0]?.encryptedValue).toBe('enc-tc-token');
    const standaloneRsn = receivedInputs[0].messages.find((m) => m.id === 'rsn-standalone') as
      Record<string, unknown> | undefined;
    expect(standaloneRsn?.role).toBe('reasoning');
    expect(standaloneRsn?.encryptedValue).toBe('enc-rsn-token');

    // Oversized encryptedValue triggers truncation and HUI-AI-STREAM-003
    store.dispatch({
      type: EventType.REASONING_ENCRYPTED_VALUE,
      subtype: 'tool-call',
      entityId: 'tc-huge',
      encryptedValue: 'x'.repeat(64),
    });
    expect(store.getState().toolCalls['tc-huge'].truncated).toBe(true);
    expect(errors.some((e) => isHopeUIError(e, 'HUI-AI-STREAM-003'))).toBe(true);
  });

  it('tracks STEP_STARTED and STEP_FINISHED and evicts oldest completed steps past maxSteps', () => {
    vi.useFakeTimers();
    let tick = 100;
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      maxSteps: 3,
      now: () => {
        tick += 10;
        return tick;
      },
    });

    store.dispatch({ type: EventType.STEP_STARTED, stepName: 'fetch', subagentRunId: 'sub-a' });
    store.dispatch({ type: EventType.STEP_FINISHED, stepName: 'fetch', subagentRunId: 'sub-a' });
    store.dispatch({ type: EventType.STEP_STARTED, stepName: 'analyze' });
    store.dispatch({ type: EventType.STEP_STARTED, stepName: 'draft' });
    store.dispatch({ type: EventType.STEP_STARTED, stepName: 'review' });
    vi.advanceTimersByTime(32);

    const steps = store.getState().steps;
    expect(steps).toHaveLength(3);
    // Completed 'fetch' step was evicted before running steps
    expect(steps.map((s) => s.name)).toEqual(['analyze', 'draft', 'review']);

    store.dispatch({ type: EventType.STEP_FINISHED, stepName: 'analyze' });
    vi.advanceTimersByTime(32);
    const analyze = store.getState().steps.find((s) => s.name === 'analyze');
    expect(analyze?.status).toBe('completed');
    expect(analyze?.endedAt).toBeGreaterThan(analyze?.startedAt ?? 0);
  });

  it('reduces ACTIVITY_SNAPSHOT (replace false merge & 2 MiB guard), ACTIVITY_DELTA (valid & HUI-AI-PATCH-001 reconcile), and MESSAGES_SNAPSHOT activity hydration', async () => {
    vi.useFakeTimers();
    let tick = 100;
    const errors: HopeUIError[] = [];
    const fetchSnapshot = vi.fn(async () => ({
      messages: [
        {
          id: 'act-reconciled',
          role: 'activity' as const,
          activityType: 'plan',
          content: { progress: 100 },
        },
      ],
      finished: true,
    }));

    const store = createAiThreadStore({
      transport: createMockTransport([], { fetchSnapshot }),
      maxActivities: 2,
      maxMessageBytes: 64,
      onError: (e) => errors.push(e),
      now: () => {
        tick += 5;
        return tick;
      },
    });

    store.dispatch({
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: 'act-1',
      activityType: 'plan',
      content: { a: 1, b: 2 },
    });
    store.dispatch({
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: 'act-1',
      activityType: 'plan',
      content: { b: 20, c: 30 },
      replace: false,
    });
    store.dispatch({
      type: EventType.ACTIVITY_DELTA,
      messageId: 'act-1',
      activityType: 'plan',
      patch: [{ op: 'replace', path: '/a', value: 10 }],
    });
    vi.advanceTimersByTime(32);
    expect(store.getState().activities['act-1'].content).toEqual({ a: 10, b: 20, c: 30 });

    // Invalid ACTIVITY_DELTA reports HUI-AI-PATCH-001, preserves old content, and triggers fetchSnapshot
    store.dispatch({
      type: EventType.ACTIVITY_DELTA,
      messageId: 'act-1',
      activityType: 'plan',
      patch: [{ op: 'replace', path: '/missing/nested', value: 1 }],
    });
    expect(errors.some((e) => isHopeUIError(e, 'HUI-AI-PATCH-001'))).toBe(true);
    expect(store.getState().activities['act-1'].content).toEqual({ a: 10, b: 20, c: 30 });

    await vi.runAllTimersAsync();
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(store.getState().activities['act-reconciled']?.content).toEqual({ progress: 100 });

    // MESSAGES_SNAPSHOT hydrates role==='activity' into state.activities without adding to state.messages
    store.dispatch({
      type: EventType.MESSAGES_SNAPSHOT,
      messages: [
        { id: 'u1', role: 'user', content: 'Hi' },
        { id: 'act-snap', role: 'activity', activityType: 'search', content: { hits: 3 } },
      ],
    });
    vi.advanceTimersByTime(32);
    expect(store.getState().messages.map((m) => m.id)).toEqual(['u1']);
    expect(store.getState().activities['act-snap']?.activityType).toBe('search');
    // maxActivities=2 bound enforced
    expect(Object.keys(store.getState().activities).length).toBeLessThanOrEqual(2);

    // Oversized ACTIVITY_SNAPSHOT triggers HUI-AI-STREAM-003 and truncated=true
    store.dispatch({
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: 'act-big',
      activityType: 'blob',
      content: { huge: 'z'.repeat(120) },
    });
    expect(store.getState().activities['act-big']?.truncated).toBe(true);
    expect(errors.some((e) => isHopeUIError(e, 'HUI-AI-STREAM-003'))).toBe(true);
  });

  it('tracks SUBAGENT_STARTED/FINISHED/ERROR while preserving parent root run isolation on SUBAGENT_ERROR', async () => {
    vi.useFakeTimers();
    const errors: HopeUIError[] = [];
    const store = createAiThreadStore({
      transport: createMockTransport([
        { type: EventType.RUN_STARTED, threadId: 'th-sub', runId: 'root-run' },
        {
          type: EventType.SUBAGENT_STARTED,
          subagentRunId: 'sub-ok',
          name: 'researcher',
          description: 'Searches docs',
        },
        {
          type: EventType.SUBAGENT_FINISHED,
          subagentRunId: 'sub-ok',
          result: { docs: 4 },
          outcome: { type: 'success' },
        },
        {
          type: EventType.SUBAGENT_STARTED,
          subagentRunId: 'sub-susp',
          name: 'approver',
        },
        {
          type: EventType.SUBAGENT_FINISHED,
          subagentRunId: 'sub-susp',
          outcome: { type: 'suspended', interruptIds: ['intr-sub-1'] },
        },
        {
          type: EventType.SUBAGENT_STARTED,
          subagentRunId: 'sub-fail',
          name: 'flaky-worker',
          parentSubagentRunId: 'sub-ok',
        },
        {
          type: EventType.SUBAGENT_ERROR,
          subagentRunId: 'sub-fail',
          message: 'Upstream 503',
          code: 'E_SUB_503',
        },
        { type: EventType.TEXT_MESSAGE_START, messageId: 'a-root' },
        {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId: 'a-root',
          delta: 'Recovered despite subagent error.',
        },
        { type: EventType.TEXT_MESSAGE_END, messageId: 'a-root' },
        { type: EventType.RUN_FINISHED, threadId: 'th-sub', runId: 'root-run' },
      ]),
      maxSubagents: 3,
      maxMessageBytes: 40,
      onError: (e) => errors.push(e),
    });

    await store.send('Run multi-agent task');

    const state = store.getState();
    // Critical invariant: parent run succeeded cleanly despite SUBAGENT_ERROR
    expect(state.status).toBe('idle');
    expect(state.error).toBeUndefined();
    expect(state.messages.at(-1)?.content).toBe('Recovered despite subagent error.');

    expect(state.subagents['sub-ok']).toMatchObject({
      status: 'completed',
      result: { docs: 4 },
    });
    expect(state.subagents['sub-susp']).toMatchObject({
      status: 'suspended',
      interruptIds: ['intr-sub-1'],
    });
    expect(state.subagents['sub-fail']).toMatchObject({
      status: 'error',
      parentSubagentRunId: 'sub-ok',
      error: { message: 'Upstream 503', code: 'E_SUB_503' },
    });

    // Oversized SUBAGENT_FINISHED result is truncated with HUI-AI-STREAM-003
    store.dispatch({
      type: EventType.SUBAGENT_FINISHED,
      subagentRunId: 'sub-huge',
      result: 'R'.repeat(100),
    });
    vi.advanceTimersByTime(32);
    expect(store.getState().subagents['sub-huge']?.truncated).toBe(true);
    expect(Object.keys(store.getState().subagents).length).toBeLessThanOrEqual(3);
    expect(errors.some((e) => isHopeUIError(e, 'HUI-AI-STREAM-003'))).toBe(true);

    // reset() and dispose() clear steps, activities, subagents
    store.dispatch({ type: EventType.STEP_STARTED, stepName: 's1' });
    store.dispatch({
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: 'a1',
      activityType: 'x',
      content: { ok: true },
    });
    vi.advanceTimersByTime(32);
    store.reset();
    expect(store.getState().steps).toHaveLength(0);
    expect(Object.keys(store.getState().activities)).toHaveLength(0);
    expect(Object.keys(store.getState().subagents)).toHaveLength(0);

    store.dispatch({ type: EventType.STEP_STARTED, stepName: 's2' });
    store.dispatch({ type: EventType.SUBAGENT_STARTED, subagentRunId: 's-disp', name: 'd' });
    store.dispose();
    expect(store.getState().steps).toHaveLength(0);
    expect(Object.keys(store.getState().subagents)).toHaveLength(0);
  });

  it('supports TOOL_CALL_RESULT with ContentPart[] and isError flag plus startedAt/endedAt timings', () => {
    vi.useFakeTimers();
    let clock = 500;
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      now: () => {
        clock += 250;
        return clock;
      },
    });

    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-parts',
      toolCallName: 'fetch_media',
    });
    store.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      messageId: 'tm-parts',
      toolCallId: 'tc-parts',
      content: [
        { type: 'text', text: 'Caption one. ' },
        { type: 'text', text: 'Caption two.' },
      ],
    });
    store.dispatch({
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-err',
      toolCallName: 'broken_tool',
    });
    store.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      messageId: 'tm-err',
      toolCallId: 'tc-err',
      content: 'Permission denied',
      isError: true,
    });
    vi.advanceTimersByTime(32);

    const tcParts = store.getState().toolCalls['tc-parts'];
    expect(tcParts.status).toBe('done');
    expect(tcParts.resultText).toBe('Caption one. Caption two.');
    expect(Array.isArray(tcParts.result)).toBe(true);
    expect(tcParts.startedAt).toBeDefined();
    expect(tcParts.endedAt).toBeGreaterThan(tcParts.startedAt ?? 0);

    const tcErr = store.getState().toolCalls['tc-err'];
    expect(tcErr.status).toBe('error');
    expect(tcErr.isError).toBe(true);
    expect(tcErr.result).toBe('Permission denied');
  });

  it('handles ACTIVITY_DELTA errors, explicit stepId updates, all-running step/subagent eviction, and oversized ContentPart[]/snapshot activities', () => {
    vi.useFakeTimers();
    const errors: HopeUIError[] = [];
    const store = createAiThreadStore({
      transport: createMockTransport([]),
      maxSteps: 2,
      maxSubagents: 2,
      maxMessageBytes: 24,
      onError: (e) => errors.push(e),
    });

    // ACTIVITY_DELTA unknown id & non-array patch & non-object patch result
    store.dispatch({
      type: EventType.ACTIVITY_DELTA,
      messageId: 'unknown',
      activityType: 'x',
      patch: [],
    });
    store.dispatch({
      type: EventType.ACTIVITY_SNAPSHOT,
      messageId: 'a1',
      activityType: 'x',
      content: { k: 1 },
    });
    store.dispatch({
      type: EventType.ACTIVITY_DELTA,
      messageId: 'a1',
      activityType: 'x',
      patch: 'bad' as unknown as [],
    });
    store.dispatch({
      type: EventType.ACTIVITY_DELTA,
      messageId: 'a1',
      activityType: 'x',
      patch: [{ op: 'replace', path: '/k', value: 'v'.repeat(60) }],
    });
    expect(
      errors.filter((e) => isHopeUIError(e, 'HUI-AI-PATCH-001')).length,
    ).toBeGreaterThanOrEqual(2);
    expect(errors.some((e) => isHopeUIError(e, 'HUI-AI-STREAM-003'))).toBe(true);

    // Explicit stepId update, out-of-order STEP_FINISHED, all-running eviction
    store.dispatch({ type: EventType.STEP_STARTED, stepId: 'st-1', stepName: 'One' });
    store.dispatch({ type: EventType.STEP_STARTED, stepId: 'st-1', stepName: 'OneUpdated' });
    store.dispatch({ type: EventType.STEP_STARTED, stepId: 'st-2', stepName: 'Two' });
    store.dispatch({ type: EventType.STEP_STARTED, stepId: 'st-3', stepName: 'Three' });
    store.dispatch({ type: EventType.STEP_FINISHED, stepId: 'st-2', stepName: 'Two' });
    store.dispatch({ type: EventType.STEP_FINISHED, stepName: 'OutOfOrder' });
    vi.advanceTimersByTime(32);
    expect(store.getState().steps).toHaveLength(2);

    // All-running subagents eviction + unknown SUBAGENT_FINISHED / SUBAGENT_ERROR stubs
    store.dispatch({ type: EventType.SUBAGENT_STARTED, subagentRunId: 's1', name: 'S1' });
    store.dispatch({ type: EventType.SUBAGENT_STARTED, subagentRunId: 's2', name: 'S2' });
    store.dispatch({ type: EventType.SUBAGENT_STARTED, subagentRunId: 's3', name: 'S3' });
    store.dispatch({ type: EventType.SUBAGENT_ERROR, subagentRunId: 's-orphan', message: 'Err' });
    vi.advanceTimersByTime(32);
    expect(Object.keys(store.getState().subagents)).toHaveLength(2);

    // Oversized ContentPart[] on TOOL_CALL_RESULT and oversized MESSAGES_SNAPSHOT activity
    store.dispatch({
      type: EventType.TOOL_CALL_RESULT,
      messageId: 'tm-big',
      toolCallId: 'tc-big-parts',
      content: [{ type: 'text', text: 'A'.repeat(60) }],
    });
    expect(store.getState().toolCalls['tc-big-parts'].truncated).toBe(true);

    store.dispatch({
      type: EventType.MESSAGES_SNAPSHOT,
      messages: [
        {
          id: 'act-huge-snap',
          role: 'activity',
          activityType: 'plan',
          content: { blob: 'B'.repeat(60) },
        },
      ],
    });
    expect(store.getState().activities['act-huge-snap']?.truncated).toBe(true);
  });
});
