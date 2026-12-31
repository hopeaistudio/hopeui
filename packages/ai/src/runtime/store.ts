// SPDX-License-Identifier: MIT

import {
  EventType,
  aggregateTokenUsage,
  contentToText,
  type Context,
  type Interrupt,
  type Message,
  type ResumeEntry,
  type TokenUsage,
  type Tool,
  type ToolCall,
} from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import * as fastJsonPatchModule from 'fast-json-patch';
import type { Operation } from 'fast-json-patch';
import * as untruncateJsonModule from 'untruncate-json';
import { subscribeTransportStatus } from '../transport/internal.js';
import type { AgUiEvent, AiRunInput, AiTransport, ResilienceStatus } from '../transport/types.js';

const DEFAULT_MAX_MESSAGES = 1_000;
const DEFAULT_MAX_MESSAGE_BYTES = 2 * 1024 * 1024;
const DEFAULT_MAX_EVENTS = 200;

const utf8Encoder = new TextEncoder();

type ApplyPatchFn = (
  document: unknown,
  patch: readonly Operation[],
  validateOperation?: boolean,
  mutateDocument?: boolean,
) => { newDocument: unknown };

function resolveApplyPatch(): ApplyPatchFn {
  const mod = fastJsonPatchModule as unknown as {
    applyPatch?: ApplyPatchFn;
    default?: { applyPatch?: ApplyPatchFn };
  };
  const fn = mod.applyPatch ?? mod.default?.applyPatch;
  if (typeof fn !== 'function') {
    throw new HopeUIError('HUI-AI-PATCH-001', 'fast-json-patch applyPatch is unavailable.');
  }
  return fn;
}

function resolveUntruncateJson(): (json: string) => string {
  const mod = untruncateJsonModule as unknown as {
    default?: ((json: string) => string) | { default?: (json: string) => string };
  };
  if (typeof mod.default === 'function') {
    return mod.default;
  }
  if (typeof mod.default?.default === 'function') {
    return mod.default.default;
  }
  return (input: string) => input;
}

const applyPatchSafe = resolveApplyPatch();
const untruncateJsonSafe = resolveUntruncateJson();

function parsePartialJson(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    try {
      return JSON.parse(untruncateJsonSafe(trimmed));
    } catch {
      return undefined;
    }
  }
}

function utf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).byteLength;
}

function truncateUtf8(value: string, maxBytes: number): string {
  if (utf8ByteLength(value) <= maxBytes) {
    return value;
  }
  let low = 0;
  let high = value.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = value.slice(0, mid);
    if (utf8ByteLength(candidate) <= maxBytes) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  // Avoid leaving an unpaired high surrogate at the boundary.
  if (low > 0) {
    const code = value.charCodeAt(low - 1);
    if (code >= 0xd800 && code <= 0xdbff) {
      low -= 1;
    }
  }
  return value.slice(0, low);
}

let fallbackCounter = 0;
function defaultCreateId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now()}_${fallbackCounter}`;
}

/** Lifecycle status of an AI conversation thread. */
export type AiThreadStatus = 'idle' | 'running' | 'awaiting-approval' | 'error' | 'cancelled';

/** Role of a message stored inside {@link AiThreadState}. */
export type AiMessageRole = 'developer' | 'system' | 'assistant' | 'user' | 'tool';

/** Conversation message tracked by {@link AiThreadStore}. */
export interface AiMessage {
  id: string;
  role: AiMessageRole;
  content: string;
  name?: string;
  streaming?: boolean;
  truncated?: boolean;
  toolCallId?: string;
  createdAt?: number;
}

/** Reasoning trace accumulated for a specific message id. */
export interface AiReasoningState {
  text: string;
  startedAt: number;
  endedAt?: number;
  truncated?: boolean;
}

/** Lifecycle status of an active or completed tool call. */
export type AiToolCallStatus = 'streaming' | 'pending' | 'awaiting-approval' | 'done' | 'error';

/** Structured state for a single agent tool call. */
export interface AiToolCallState {
  id: string;
  name: string;
  parentMessageId?: string;
  argsText: string;
  args: unknown;
  status: AiToolCallStatus;
  result?: unknown;
  truncated?: boolean;
}

/** Structured runtime or protocol error surfaced on {@link AiThreadState}. */
export interface AiThreadError {
  message: string;
  code?: string;
}

/** Immutable snapshot of an AI conversation thread consumed by React and headless callers. */
export interface AiThreadState {
  threadId: string;
  runId: string | null;
  status: AiThreadStatus;
  connectionStatus: ResilienceStatus;
  messages: readonly AiMessage[];
  reasoning: Readonly<Record<string, AiReasoningState>>;
  toolCalls: Readonly<Record<string, AiToolCallState>>;
  interrupts: readonly Interrupt[];
  events: readonly AgUiEvent[];
  state: unknown;
  usage: readonly TokenUsage[];
  error?: AiThreadError;
}

/** Human-in-the-loop approval or rejection decision passed to {@link AiThreadStore.resolveInterrupt}. */
export interface AiInterruptDecision {
  approved: boolean;
  payload?: unknown;
  metadata?: Record<string, unknown>;
}

/** Optional per-run overrides for {@link AiThreadStore.send} and {@link AiThreadStore.regenerate}. */
export interface AiSendOptions {
  tools?: Tool[];
  context?: Context[];
  forwardedProps?: unknown;
  state?: unknown;
}

/** Configuration options for {@link createAiThreadStore}. */
export interface AiThreadStoreOptions {
  transport: AiTransport;
  threadId?: string;
  initialMessages?: readonly AiMessage[];
  initialState?: unknown;
  tools?: Tool[];
  context?: Context[];
  maxMessages?: number;
  maxMessageBytes?: number;
  maxEvents?: number;
  onError?: (error: HopeUIError) => void;
  now?: () => number;
  createId?: (prefix: string) => string;
}

/** External store managing AG-UI conversation state, rAF batching, and run lifecycle. */
export interface AiThreadStore {
  getState(): AiThreadState;
  subscribe(listener: () => void): () => void;
  send(content: string, options?: AiSendOptions): Promise<void>;
  stop(): void;
  regenerate(options?: AiSendOptions): Promise<void>;
  resolveInterrupt(interruptId: string, decision: AiInterruptDecision): Promise<void>;
  dispatch(event: AgUiEvent): void;
  reset(initialMessages?: readonly AiMessage[]): void;
  dispose(): void;
}

interface MutableDraft {
  threadId: string;
  runId: string | null;
  status: AiThreadStatus;
  connectionStatus: ResilienceStatus;
  messages: AiMessage[];
  reasoning: Record<string, AiReasoningState>;
  toolCalls: Record<string, AiToolCallState>;
  interrupts: Interrupt[];
  events: AgUiEvent[];
  state: unknown;
  usage: TokenUsage[];
  error?: AiThreadError;
}

type PendingFlush =
  { kind: 'raf'; id: number } | { kind: 'timeout'; id: ReturnType<typeof globalThis.setTimeout> };

function toProtocolMessages(
  messages: readonly AiMessage[],
  toolCalls: Readonly<Record<string, AiToolCallState>>,
): Message[] {
  const allToolCalls = Object.values(toolCalls);
  return messages.map((msg): Message => {
    if (msg.role === 'tool') {
      return {
        id: msg.id,
        role: 'tool',
        content: msg.content,
        toolCallId: msg.toolCallId ?? '',
      };
    }
    if (msg.role === 'user') {
      return {
        id: msg.id,
        role: 'user',
        content: msg.content,
        ...(msg.name ? { name: msg.name } : {}),
      };
    }
    if (msg.role === 'system') {
      return {
        id: msg.id,
        role: 'system',
        content: msg.content,
        ...(msg.name ? { name: msg.name } : {}),
      };
    }
    if (msg.role === 'developer') {
      return {
        id: msg.id,
        role: 'developer',
        content: msg.content,
        ...(msg.name ? { name: msg.name } : {}),
      };
    }
    const associatedToolCalls: ToolCall[] = allToolCalls
      .filter((tc) => tc.parentMessageId === msg.id && tc.id.length > 0 && tc.name.length > 0)
      .map((tc) => ({
        id: tc.id,
        type: 'function' as const,
        function: {
          name: tc.name,
          arguments: tc.argsText,
        },
      }));
    return {
      id: msg.id,
      role: 'assistant',
      content: msg.content,
      ...(msg.name ? { name: msg.name } : {}),
      ...(associatedToolCalls.length > 0 ? { toolCalls: associatedToolCalls } : {}),
    };
  });
}

function fromProtocolMessages(
  messages: readonly Message[],
  reasoningMap: Record<string, AiReasoningState>,
  toolCallsMap: Record<string, AiToolCallState>,
  now: () => number,
): AiMessage[] {
  const result: AiMessage[] = [];
  for (const msg of messages) {
    if (msg.role === 'reasoning') {
      reasoningMap[msg.id] = {
        text: msg.content,
        startedAt: reasoningMap[msg.id]?.startedAt ?? now(),
        endedAt: reasoningMap[msg.id]?.endedAt ?? now(),
      };
      continue;
    }
    if (msg.role === 'activity') {
      continue;
    }
    if (msg.role === 'tool') {
      result.push({
        id: msg.id,
        role: 'tool',
        content: contentToText(msg.content),
        toolCallId: msg.toolCallId,
      });
      continue;
    }
    if (msg.role === 'user') {
      result.push({
        id: msg.id,
        role: 'user',
        content: contentToText(msg.content),
        ...(msg.name ? { name: msg.name } : {}),
      });
      continue;
    }
    if (msg.role === 'assistant') {
      if (Array.isArray(msg.toolCalls)) {
        for (const tc of msg.toolCalls) {
          const existing = toolCallsMap[tc.id];
          toolCallsMap[tc.id] = {
            id: tc.id,
            name: tc.function.name,
            parentMessageId: msg.id,
            argsText: tc.function.arguments,
            args: parsePartialJson(tc.function.arguments),
            status: existing?.status ?? 'done',
            ...(existing?.result !== undefined ? { result: existing.result } : {}),
          };
        }
      }
      result.push({
        id: msg.id,
        role: 'assistant',
        content: msg.content ?? '',
        ...(msg.name ? { name: msg.name } : {}),
      });
      continue;
    }
    result.push({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      ...(msg.name ? { name: msg.name } : {}),
    });
  }
  return result;
}

function readString(record: Record<string, unknown>, key: string): string | undefined {
  const val = record[key];
  return typeof val === 'string' ? val : undefined;
}

function readMessageRole(record: Record<string, unknown>): AiMessageRole {
  const role = record.role;
  if (
    role === 'developer' ||
    role === 'system' ||
    role === 'assistant' ||
    role === 'user' ||
    role === 'tool'
  ) {
    return role;
  }
  return 'assistant';
}

/**
 * Creates a framework-free AG-UI conversation store backed by an {@link AiTransport},
 * with bounded message/event buffers, incremental tool argument repair, RFC 6902 state patching,
 * HITL interrupt resolution, and requestAnimationFrame subscriber coalescing.
 */
export function createAiThreadStore(storeOptions: AiThreadStoreOptions): AiThreadStore {
  const { transport } = storeOptions;
  const maxMessages = storeOptions.maxMessages ?? DEFAULT_MAX_MESSAGES;
  const maxMessageBytes = storeOptions.maxMessageBytes ?? DEFAULT_MAX_MESSAGE_BYTES;
  const maxEvents = storeOptions.maxEvents ?? DEFAULT_MAX_EVENTS;
  const now = storeOptions.now ?? (() => Date.now());
  const createId = storeOptions.createId ?? defaultCreateId;

  const draft: MutableDraft = {
    threadId: storeOptions.threadId ?? createId('thread'),
    runId: null,
    status: 'idle',
    connectionStatus: 'idle',
    messages: storeOptions.initialMessages
      ? storeOptions.initialMessages.map((m) => ({ ...m }))
      : [],
    reasoning: {},
    toolCalls: {},
    interrupts: [],
    events: [],
    state: storeOptions.initialState,
    usage: [],
    error: undefined,
  };

  let lastStreamingMessageId: string | null = null;
  let lastReasoningMessageId: string | null = null;
  let lastToolCallId: string | null = null;
  let activeController: AbortController | null = null;
  let reconcileAbortController: AbortController | null = null;
  let pendingFlush: PendingFlush | null = null;
  let reconcileInFlight = false;
  let storeEpoch = 0;
  let disposed = false;

  const listeners = new Set<() => void>();

  const buildSnapshot = (): AiThreadState => ({
    threadId: draft.threadId,
    runId: draft.runId,
    status: draft.status,
    connectionStatus: draft.connectionStatus,
    messages: draft.messages.map((m) => ({ ...m })),
    reasoning: Object.fromEntries(Object.entries(draft.reasoning).map(([k, v]) => [k, { ...v }])),
    toolCalls: Object.fromEntries(Object.entries(draft.toolCalls).map(([k, v]) => [k, { ...v }])),
    interrupts: [...draft.interrupts],
    events: [...draft.events],
    state: draft.state,
    usage: [...draft.usage],
    ...(draft.error ? { error: { ...draft.error } } : {}),
  });

  let snapshot: AiThreadState = buildSnapshot();

  const cancelPendingFlush = () => {
    if (!pendingFlush) {
      return;
    }
    if (pendingFlush.kind === 'raf' && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(pendingFlush.id);
    } else if (pendingFlush.kind === 'timeout') {
      globalThis.clearTimeout(pendingFlush.id);
    }
    pendingFlush = null;
  };

  const flushNow = () => {
    cancelPendingFlush();
    if (disposed) {
      return;
    }
    snapshot = buildSnapshot();
    for (const listener of listeners) {
      listener();
    }
  };

  const scheduleFlush = () => {
    if (disposed || pendingFlush) {
      return;
    }
    if (typeof globalThis.requestAnimationFrame === 'function') {
      const id = globalThis.requestAnimationFrame(() => {
        pendingFlush = null;
        flushNow();
      });
      pendingFlush = { kind: 'raf', id };
      return;
    }
    const id = globalThis.setTimeout(() => {
      pendingFlush = null;
      flushNow();
    }, 16);
    pendingFlush = { kind: 'timeout', id };
  };

  const enforceRecordBound = <T>(record: Record<string, T>) => {
    const keys = Object.keys(record);
    if (keys.length <= maxMessages) {
      return;
    }
    const overflow = keys.length - maxMessages;
    for (let i = 0; i < overflow; i += 1) {
      delete record[keys[i]];
    }
  };

  const evictMessageArtifacts = (evictedId: string) => {
    delete draft.reasoning[evictedId];
    for (const [tcId, tc] of Object.entries(draft.toolCalls)) {
      if (tc.parentMessageId === evictedId) {
        delete draft.toolCalls[tcId];
      }
    }
  };

  const enforceMessageBound = () => {
    while (draft.messages.length > maxMessages) {
      const removableIdx = draft.messages.findIndex(
        (m) => m.role !== 'system' && m.role !== 'developer',
      );
      let evicted: AiMessage | undefined;
      if (removableIdx >= 0) {
        [evicted] = draft.messages.splice(removableIdx, 1);
      } else {
        evicted = draft.messages.shift();
      }
      if (evicted) {
        evictMessageArtifacts(evicted.id);
      }
    }
    enforceRecordBound(draft.reasoning);
    enforceRecordBound(draft.toolCalls);
  };

  const pushBoundedEvent = (event: AgUiEvent) => {
    draft.events.push(event);
    if (draft.events.length > maxEvents) {
      draft.events.splice(0, draft.events.length - maxEvents);
    }
  };

  const markAllStreamingEnded = () => {
    for (const msg of draft.messages) {
      if (msg.streaming) {
        msg.streaming = false;
      }
    }
    lastStreamingMessageId = null;
  };

  const abortForSizeLimit = (err: HopeUIError) => {
    draft.status = 'error';
    draft.error = { message: err.message, code: err.code };
    if (activeController) {
      const controller = activeController;
      activeController = null;
      controller.abort(err);
    }
    storeOptions.onError?.(err);
    flushNow();
  };

  const appendMessageDelta = (message: AiMessage, delta: string): boolean => {
    if (delta.length === 0 || message.truncated) {
      return false;
    }
    const nextContent = message.content + delta;
    if (utf8ByteLength(nextContent) > maxMessageBytes) {
      message.content = truncateUtf8(nextContent, maxMessageBytes);
      message.truncated = true;
      message.streaming = false;
      lastStreamingMessageId = null;
      const err = new HopeUIError(
        'HUI-AI-STREAM-003',
        `Message "${message.id}" exceeded ${maxMessageBytes} bytes limit and was truncated.`,
        { messageId: message.id, maxMessageBytes },
      );
      abortForSizeLimit(err);
      return true;
    }
    message.content = nextContent;
    return false;
  };

  const appendReasoningDelta = (messageId: string, delta: string): boolean => {
    const existing = draft.reasoning[messageId];
    const entry: AiReasoningState = existing ? { ...existing } : { text: '', startedAt: now() };
    if (entry.truncated || delta.length === 0) {
      draft.reasoning[messageId] = entry;
      enforceRecordBound(draft.reasoning);
      return false;
    }
    const nextText = entry.text + delta;
    if (utf8ByteLength(nextText) > maxMessageBytes) {
      entry.text = truncateUtf8(nextText, maxMessageBytes);
      entry.truncated = true;
      draft.reasoning[messageId] = entry;
      enforceRecordBound(draft.reasoning);
      const err = new HopeUIError(
        'HUI-AI-STREAM-003',
        `Reasoning trace "${messageId}" exceeded ${maxMessageBytes} bytes limit and was truncated.`,
        { messageId, maxMessageBytes },
      );
      abortForSizeLimit(err);
      return true;
    }
    entry.text = nextText;
    draft.reasoning[messageId] = entry;
    enforceRecordBound(draft.reasoning);
    return false;
  };

  const appendToolCallArgsDelta = (entry: AiToolCallState, delta: string): boolean => {
    if (entry.truncated || delta.length === 0) {
      return false;
    }
    const nextArgsText = entry.argsText + delta;
    if (utf8ByteLength(nextArgsText) > maxMessageBytes) {
      entry.argsText = truncateUtf8(nextArgsText, maxMessageBytes);
      entry.args = parsePartialJson(entry.argsText);
      entry.truncated = true;
      const err = new HopeUIError(
        'HUI-AI-STREAM-003',
        `Tool call "${entry.id}" arguments exceeded ${maxMessageBytes} bytes limit and were truncated.`,
        { toolCallId: entry.id, maxMessageBytes },
      );
      abortForSizeLimit(err);
      return true;
    }
    entry.argsText = nextArgsText;
    entry.args = parsePartialJson(entry.argsText);
    return false;
  };

  const assignToolCallResult = (entry: AiToolCallState, content: unknown): boolean => {
    if (content === undefined) {
      entry.result = undefined;
      return false;
    }
    if (typeof content === 'string') {
      if (utf8ByteLength(content) > maxMessageBytes) {
        entry.result = truncateUtf8(content, maxMessageBytes);
        entry.truncated = true;
        const err = new HopeUIError(
          'HUI-AI-STREAM-003',
          `Tool call "${entry.id}" result exceeded ${maxMessageBytes} bytes limit and was truncated.`,
          { toolCallId: entry.id, maxMessageBytes },
        );
        abortForSizeLimit(err);
        return true;
      }
      entry.result = content;
      return false;
    }
    let serialized: string;
    try {
      serialized = JSON.stringify(content) ?? String(content);
    } catch {
      serialized = String(content);
    }
    if (utf8ByteLength(serialized) > maxMessageBytes) {
      entry.result = truncateUtf8(serialized, maxMessageBytes);
      entry.truncated = true;
      const err = new HopeUIError(
        'HUI-AI-STREAM-003',
        `Tool call "${entry.id}" result exceeded ${maxMessageBytes} bytes limit and was truncated.`,
        { toolCallId: entry.id, maxMessageBytes },
      );
      abortForSizeLimit(err);
      return true;
    }
    entry.result = content;
    return false;
  };

  const findOrCreateMessage = (
    messageId: string,
    role: AiMessageRole = 'assistant',
    name?: string,
  ): AiMessage => {
    const existing = draft.messages.find((m) => m.id === messageId);
    if (existing) {
      return existing;
    }
    const created: AiMessage = {
      id: messageId,
      role,
      content: '',
      ...(name ? { name } : {}),
      streaming: true,
      createdAt: now(),
    };
    draft.messages.push(created);
    enforceMessageBound();
    return created;
  };

  const abortReconcile = () => {
    if (reconcileAbortController) {
      const controller = reconcileAbortController;
      reconcileAbortController = null;
      controller.abort();
    }
    reconcileInFlight = false;
  };

  const triggerSnapshotReconcile = () => {
    if (disposed || !transport.fetchSnapshot || reconcileInFlight) {
      return;
    }
    reconcileInFlight = true;
    const epoch = storeEpoch;
    const controller = new AbortController();
    reconcileAbortController = controller;
    void transport
      .fetchSnapshot(draft.threadId, controller.signal)
      .then((snap) => {
        if (disposed || controller.signal.aborted || epoch !== storeEpoch) {
          return;
        }
        draft.messages = fromProtocolMessages(snap.messages, draft.reasoning, draft.toolCalls, now);
        enforceMessageBound();
        if (snap.state !== undefined) {
          draft.state = snap.state;
        }
        flushNow();
      })
      .catch(() => {
        // Reconciliation is best-effort; HUI-AI-PATCH-001 was already reported.
      })
      .finally(() => {
        if (reconcileAbortController === controller) {
          reconcileAbortController = null;
          reconcileInFlight = false;
        }
      });
  };

  const dispatch = (event: AgUiEvent) => {
    const record = event as Record<string, unknown>;

    switch (event.type) {
      case EventType.RUN_STARTED: {
        const incomingThreadId = readString(record, 'threadId');
        const incomingRunId = readString(record, 'runId');
        if (incomingThreadId) {
          draft.threadId = incomingThreadId;
        }
        if (incomingRunId) {
          draft.runId = incomingRunId;
        }
        draft.status = 'running';
        draft.interrupts = [];
        draft.error = undefined;
        scheduleFlush();
        return;
      }

      case EventType.TEXT_MESSAGE_START: {
        const messageId = readString(record, 'messageId') ?? createId('msg');
        const role = readMessageRole(record);
        const name = readString(record, 'name');
        const msg = findOrCreateMessage(messageId, role, name);
        msg.role = role;
        msg.streaming = true;
        if (name) {
          msg.name = name;
        }
        lastStreamingMessageId = messageId;
        scheduleFlush();
        return;
      }

      case EventType.TEXT_MESSAGE_CONTENT: {
        const messageId = readString(record, 'messageId') ?? lastStreamingMessageId;
        if (!messageId) {
          return;
        }
        const delta = readString(record, 'delta') ?? '';
        const msg = findOrCreateMessage(messageId, 'assistant');
        msg.streaming = true;
        lastStreamingMessageId = messageId;
        const overflowed = appendMessageDelta(msg, delta);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.TEXT_MESSAGE_END: {
        const messageId = readString(record, 'messageId') ?? lastStreamingMessageId;
        if (messageId) {
          const msg = draft.messages.find((m) => m.id === messageId);
          if (msg) {
            msg.streaming = false;
          }
          if (lastStreamingMessageId === messageId) {
            lastStreamingMessageId = null;
          }
        }
        scheduleFlush();
        return;
      }

      case EventType.TEXT_MESSAGE_CHUNK: {
        const messageId =
          readString(record, 'messageId') ?? lastStreamingMessageId ?? createId('msg');
        const role = record.role !== undefined ? readMessageRole(record) : 'assistant';
        const name = readString(record, 'name');
        const msg = findOrCreateMessage(messageId, role, name);
        msg.streaming = true;
        lastStreamingMessageId = messageId;
        const delta = readString(record, 'delta') ?? '';
        const overflowed = appendMessageDelta(msg, delta);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.REASONING_START:
      case EventType.REASONING_MESSAGE_START: {
        const messageId = readString(record, 'messageId') ?? createId('rsn');
        const existing = draft.reasoning[messageId];
        draft.reasoning[messageId] = {
          text: existing?.text ?? '',
          startedAt: existing?.startedAt ?? now(),
          ...(existing?.endedAt !== undefined ? { endedAt: existing.endedAt } : {}),
          ...(existing?.truncated ? { truncated: true } : {}),
        };
        enforceRecordBound(draft.reasoning);
        lastReasoningMessageId = messageId;
        scheduleFlush();
        return;
      }

      case EventType.REASONING_MESSAGE_CONTENT:
      case EventType.REASONING_MESSAGE_CHUNK: {
        const messageId =
          readString(record, 'messageId') ?? lastReasoningMessageId ?? createId('rsn');
        const delta = readString(record, 'delta') ?? '';
        lastReasoningMessageId = messageId;
        const overflowed = appendReasoningDelta(messageId, delta);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.REASONING_MESSAGE_END:
      case EventType.REASONING_END: {
        const messageId = readString(record, 'messageId') ?? lastReasoningMessageId;
        if (messageId) {
          const existing = draft.reasoning[messageId];
          draft.reasoning[messageId] = {
            text: existing?.text ?? '',
            startedAt: existing?.startedAt ?? now(),
            endedAt: now(),
            ...(existing?.truncated ? { truncated: true } : {}),
          };
          enforceRecordBound(draft.reasoning);
          if (event.type === EventType.REASONING_END && lastReasoningMessageId === messageId) {
            lastReasoningMessageId = null;
          }
        }
        scheduleFlush();
        return;
      }

      case EventType.TOOL_CALL_START: {
        const toolCallId = readString(record, 'toolCallId') ?? createId('tc');
        const toolCallName = readString(record, 'toolCallName') ?? '';
        const parentMessageId = readString(record, 'parentMessageId');
        draft.toolCalls[toolCallId] = {
          id: toolCallId,
          name: toolCallName,
          ...(parentMessageId ? { parentMessageId } : {}),
          argsText: '',
          args: undefined,
          status: 'streaming',
        };
        enforceRecordBound(draft.toolCalls);
        lastToolCallId = toolCallId;
        scheduleFlush();
        return;
      }

      case EventType.TOOL_CALL_ARGS: {
        const toolCallId = readString(record, 'toolCallId') ?? lastToolCallId;
        if (!toolCallId) {
          return;
        }
        const delta = readString(record, 'delta') ?? '';
        const existing = draft.toolCalls[toolCallId] ?? {
          id: toolCallId,
          name: '',
          argsText: '',
          args: undefined,
          status: 'streaming' as const,
        };
        draft.toolCalls[toolCallId] = existing;
        enforceRecordBound(draft.toolCalls);
        lastToolCallId = toolCallId;
        const overflowed = appendToolCallArgsDelta(existing, delta);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.TOOL_CALL_CHUNK: {
        const toolCallId = readString(record, 'toolCallId') ?? lastToolCallId ?? createId('tc');
        const toolCallName = readString(record, 'toolCallName');
        const parentMessageId = readString(record, 'parentMessageId');
        const delta = readString(record, 'delta') ?? '';
        const existing = draft.toolCalls[toolCallId] ?? {
          id: toolCallId,
          name: toolCallName ?? '',
          ...(parentMessageId ? { parentMessageId } : {}),
          argsText: '',
          args: undefined,
          status: 'streaming' as const,
        };
        if (toolCallName) {
          existing.name = toolCallName;
        }
        if (parentMessageId) {
          existing.parentMessageId = parentMessageId;
        }
        draft.toolCalls[toolCallId] = existing;
        enforceRecordBound(draft.toolCalls);
        lastToolCallId = toolCallId;
        const overflowed = appendToolCallArgsDelta(existing, delta);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.TOOL_CALL_END: {
        const toolCallId = readString(record, 'toolCallId') ?? lastToolCallId;
        if (toolCallId && draft.toolCalls[toolCallId]) {
          const entry = draft.toolCalls[toolCallId];
          entry.status = 'pending';
          if (entry.argsText.length > 0) {
            entry.args = parsePartialJson(entry.argsText);
          }
          if (lastToolCallId === toolCallId) {
            lastToolCallId = null;
          }
        }
        scheduleFlush();
        return;
      }

      case EventType.TOOL_CALL_RESULT: {
        const toolCallId = readString(record, 'toolCallId');
        if (!toolCallId) {
          return;
        }
        const existing = draft.toolCalls[toolCallId] ?? {
          id: toolCallId,
          name: '',
          argsText: '',
          args: undefined,
          status: 'done' as const,
        };
        existing.status = 'done';
        draft.toolCalls[toolCallId] = existing;
        enforceRecordBound(draft.toolCalls);
        const overflowed = assignToolCallResult(existing, record.content);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.STATE_SNAPSHOT: {
        draft.state = record.snapshot;
        scheduleFlush();
        return;
      }

      case EventType.STATE_DELTA: {
        const deltaOps = record.delta;
        try {
          if (!Array.isArray(deltaOps)) {
            throw new Error('STATE_DELTA.delta must be an array of RFC 6902 operations.');
          }
          const patched = applyPatchSafe(draft.state, deltaOps as Operation[], true, false);
          draft.state = patched.newDocument;
          scheduleFlush();
        } catch (err) {
          const patchError = new HopeUIError(
            'HUI-AI-PATCH-001',
            err instanceof Error ? err.message : 'Failed to apply STATE_DELTA JSON Patch.',
            { cause: err },
          );
          storeOptions.onError?.(patchError);
          triggerSnapshotReconcile();
        }
        return;
      }

      case EventType.MESSAGES_SNAPSHOT: {
        const incoming = Array.isArray(record.messages) ? (record.messages as Message[]) : [];
        draft.messages = fromProtocolMessages(incoming, draft.reasoning, draft.toolCalls, now);
        enforceMessageBound();
        scheduleFlush();
        return;
      }

      case EventType.RUN_FINISHED: {
        markAllStreamingEnded();
        const incomingUsage = Array.isArray(record.usage)
          ? (record.usage as TokenUsage[])
          : undefined;
        if (incomingUsage && incomingUsage.length > 0) {
          draft.usage = aggregateTokenUsage([...draft.usage, ...incomingUsage]);
        }
        const outcome = record.outcome as
          | { type: 'success' }
          | { type: 'cancelled' }
          | { type: 'interrupt'; interrupts: Interrupt[] }
          | undefined;
        if (outcome?.type === 'interrupt') {
          draft.interrupts = Array.isArray(outcome.interrupts) ? [...outcome.interrupts] : [];
          for (const intr of draft.interrupts) {
            if (intr.toolCallId && draft.toolCalls[intr.toolCallId]) {
              draft.toolCalls[intr.toolCallId].status = 'awaiting-approval';
            }
          }
          draft.status = 'awaiting-approval';
        } else if (outcome?.type === 'cancelled') {
          draft.status = 'cancelled';
        } else {
          draft.status = 'idle';
        }
        flushNow();
        return;
      }

      case EventType.RUN_ERROR: {
        markAllStreamingEnded();
        const incomingUsage = Array.isArray(record.usage)
          ? (record.usage as TokenUsage[])
          : undefined;
        if (incomingUsage && incomingUsage.length > 0) {
          draft.usage = aggregateTokenUsage([...draft.usage, ...incomingUsage]);
        }
        draft.status = 'error';
        draft.error = {
          message: readString(record, 'message') ?? 'Agent run failed.',
          ...(readString(record, 'code') ? { code: readString(record, 'code') } : {}),
        };
        flushNow();
        return;
      }

      default: {
        pushBoundedEvent(event);
        scheduleFlush();
      }
    }
  };

  const executeRun = async (options?: AiSendOptions, resume?: ResumeEntry[]): Promise<void> => {
    if (disposed) {
      return;
    }
    if (activeController) {
      activeController.abort();
      activeController = null;
    }

    const runEpoch = storeEpoch;
    const controller = new AbortController();
    activeController = controller;
    const runId = createId('run');

    draft.runId = runId;
    draft.status = 'running';
    draft.error = undefined;
    draft.interrupts = [];
    flushNow();

    const stateForInput = options?.state !== undefined ? options.state : draft.state;
    const input: AiRunInput = {
      threadId: draft.threadId,
      runId,
      messages: toProtocolMessages(draft.messages, draft.toolCalls),
      tools: options?.tools ?? storeOptions.tools ?? [],
      context: options?.context ?? storeOptions.context ?? [],
      ...(stateForInput !== undefined ? { state: stateForInput } : {}),
      ...(options?.forwardedProps !== undefined ? { forwardedProps: options.forwardedProps } : {}),
      ...(resume && resume.length > 0 ? { resume } : {}),
    };

    const readStatus = (): AiThreadStatus => draft.status;

    try {
      for await (const event of transport.run(input, controller.signal)) {
        if (disposed || controller.signal.aborted || runEpoch !== storeEpoch) {
          break;
        }
        dispatch(event);
      }

      if (activeController === controller) {
        activeController = null;
      }
      if (disposed || runEpoch !== storeEpoch) {
        return;
      }
      if (controller.signal.aborted) {
        markAllStreamingEnded();
        if (readStatus() !== 'error') {
          draft.status = 'cancelled';
        }
        flushNow();
      } else if (readStatus() === 'running') {
        markAllStreamingEnded();
        draft.status = 'idle';
        flushNow();
      }
    } catch (err) {
      if (activeController === controller) {
        activeController = null;
      }
      if (disposed || runEpoch !== storeEpoch) {
        return;
      }
      markAllStreamingEnded();
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        if (readStatus() !== 'error') {
          draft.status = 'cancelled';
        }
        flushNow();
        return;
      }
      const hopeErr = isHopeUIError(err)
        ? err
        : new HopeUIError(
            'HUI-AI-STREAM-002',
            err instanceof Error ? err.message : 'AI transport failed unexpectedly.',
            { cause: err },
          );
      draft.status = 'error';
      draft.error = { message: hopeErr.message, code: hopeErr.code };
      flushNow();
      storeOptions.onError?.(hopeErr);
    }
  };

  let unsubscribeTransportStatus: (() => void) | undefined = subscribeTransportStatus(
    transport,
    (connStatus) => {
      if (disposed) {
        return;
      }
      draft.connectionStatus = connStatus;
      flushNow();
    },
  );

  const stop = () => {
    if (activeController) {
      const controller = activeController;
      activeController = null;
      controller.abort();
    }
    abortReconcile();
    markAllStreamingEnded();
    if (draft.status === 'running') {
      draft.status = 'cancelled';
    }
    flushNow();
  };

  const dispose = () => {
    if (disposed) {
      return;
    }
    disposed = true;
    storeEpoch += 1;
    if (unsubscribeTransportStatus) {
      const unsub = unsubscribeTransportStatus;
      unsubscribeTransportStatus = undefined;
      unsub();
    }
    if (activeController) {
      const controller = activeController;
      activeController = null;
      controller.abort();
    }
    abortReconcile();
    cancelPendingFlush();
    listeners.clear();
  };

  return {
    getState: () => snapshot,
    subscribe(listener) {
      if (disposed) {
        return () => undefined;
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async send(content: string, options?: AiSendOptions) {
      if (disposed) {
        return;
      }
      const userMessage: AiMessage = {
        id: createId('msg'),
        role: 'user',
        content,
        createdAt: now(),
      };
      draft.messages.push(userMessage);
      enforceMessageBound();
      await executeRun(options);
    },
    stop,
    async regenerate(options?: AiSendOptions) {
      if (disposed) {
        return;
      }
      let lastUserIndex = -1;
      for (let i = draft.messages.length - 1; i >= 0; i -= 1) {
        if (draft.messages[i].role === 'user') {
          lastUserIndex = i;
          break;
        }
      }
      if (lastUserIndex < 0) {
        return;
      }
      const lastUser = draft.messages[lastUserIndex];
      while (draft.messages.length > lastUserIndex + 1) {
        const tail = draft.messages[draft.messages.length - 1];
        if (tail.role !== 'assistant' && tail.role !== 'tool') {
          break;
        }
        const removed = draft.messages.pop();
        if (removed) {
          evictMessageArtifacts(removed.id);
          if (removed.role === 'tool' && removed.toolCallId) {
            delete draft.toolCalls[removed.toolCallId];
          }
        }
      }
      const remainingMessageIds = new Set(draft.messages.map((m) => m.id));
      const lastUserTime = lastUser.createdAt ?? 0;
      for (const [key, entry] of Object.entries(draft.reasoning)) {
        if (!remainingMessageIds.has(key) && entry.startedAt >= lastUserTime) {
          delete draft.reasoning[key];
          if (lastReasoningMessageId === key) {
            lastReasoningMessageId = null;
          }
        }
      }
      draft.interrupts = [];
      await executeRun(options);
    },
    async resolveInterrupt(interruptId: string, decision: AiInterruptDecision) {
      if (disposed) {
        return;
      }
      const matchedInterrupt = draft.interrupts.find((i) => i.id === interruptId);
      if (matchedInterrupt?.toolCallId && draft.toolCalls[matchedInterrupt.toolCallId]) {
        draft.toolCalls[matchedInterrupt.toolCallId].status = decision.approved
          ? 'pending'
          : 'error';
      }
      const resumeEntry: ResumeEntry = {
        interruptId,
        status: decision.approved ? 'resolved' : 'cancelled',
        ...(decision.payload !== undefined ? { payload: decision.payload } : {}),
        ...(decision.metadata !== undefined ? { metadata: decision.metadata } : {}),
      };
      await executeRun(undefined, [resumeEntry]);
    },
    dispatch,
    reset(initialMessages?: readonly AiMessage[]) {
      if (disposed) {
        return;
      }
      storeEpoch += 1;
      stop();
      draft.runId = null;
      draft.status = 'idle';
      draft.connectionStatus = 'idle';
      draft.messages = initialMessages ? initialMessages.map((m) => ({ ...m })) : [];
      draft.reasoning = {};
      draft.toolCalls = {};
      draft.interrupts = [];
      draft.events = [];
      draft.state = storeOptions.initialState;
      draft.usage = [];
      draft.error = undefined;
      lastStreamingMessageId = null;
      lastReasoningMessageId = null;
      lastToolCallId = null;
      enforceMessageBound();
      flushNow();
    },
    dispose,
  };
}
