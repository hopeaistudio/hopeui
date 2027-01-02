// SPDX-License-Identifier: MIT

import {
  EventType,
  aggregateTokenUsage,
  contentToText,
  type ContentPart,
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
const DEFAULT_MAX_STEPS = 200;
const DEFAULT_MAX_ACTIVITIES = 200;
const DEFAULT_MAX_SUBAGENTS = 100;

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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isContentPartArray(value: unknown): value is ContentPart[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => isPlainRecord(entry) && typeof entry.type === 'string')
  );
}

function safeJsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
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
  subagentRunId?: string;
  encryptedValue?: string;
}

/** Reasoning trace accumulated for a specific message id. */
export interface AiReasoningState {
  text: string;
  startedAt: number;
  endedAt?: number;
  truncated?: boolean;
  subagentRunId?: string;
  encryptedValue?: string;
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
  resultText?: string;
  isError?: boolean;
  truncated?: boolean;
  startedAt?: number;
  endedAt?: number;
  subagentRunId?: string;
  encryptedValue?: string;
}

/** Structured execution step tracked from `STEP_STARTED` and `STEP_FINISHED` events. */
export interface AiStepState {
  id: string;
  name: string;
  status: 'running' | 'completed';
  startedAt: number;
  endedAt?: number;
  subagentRunId?: string;
}

/** Structured activity payload tracked from `ACTIVITY_SNAPSHOT`, `ACTIVITY_DELTA`, and `MESSAGES_SNAPSHOT`. */
export interface AiActivityState {
  messageId: string;
  activityType: string;
  content: Record<string, unknown>;
  updatedAt: number;
  subagentRunId?: string;
  truncated?: boolean;
}

/** Lifecycle status of an invoked subagent. */
export type AiSubagentStatus = 'running' | 'completed' | 'suspended' | 'error';

/** Structured runtime state for an invoked subagent isolated from parent run errors. */
export interface AiSubagentState {
  id: string;
  name: string;
  description?: string;
  parentSubagentRunId?: string;
  parentToolCallId?: string;
  parentMessageId?: string;
  status: AiSubagentStatus;
  startedAt: number;
  endedAt?: number;
  result?: unknown;
  interruptIds?: readonly string[];
  error?: AiThreadError;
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
  parentRunId?: string | null;
  status: AiThreadStatus;
  connectionStatus: ResilienceStatus;
  messages: readonly AiMessage[];
  reasoning: Readonly<Record<string, AiReasoningState>>;
  toolCalls: Readonly<Record<string, AiToolCallState>>;
  steps: readonly AiStepState[];
  activities: Readonly<Record<string, AiActivityState>>;
  subagents: Readonly<Record<string, AiSubagentState>>;
  interrupts: readonly Interrupt[];
  events: readonly AgUiEvent[];
  state: unknown;
  runResult?: unknown;
  pendingToolCallIds?: readonly string[];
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
  maxSteps?: number;
  maxActivities?: number;
  maxSubagents?: number;
  onCustomEvent?: (event: AgUiEvent) => void;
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
  parentRunId?: string | null;
  status: AiThreadStatus;
  connectionStatus: ResilienceStatus;
  messages: AiMessage[];
  reasoning: Record<string, AiReasoningState>;
  toolCalls: Record<string, AiToolCallState>;
  steps: AiStepState[];
  activities: Record<string, AiActivityState>;
  subagents: Record<string, AiSubagentState>;
  interrupts: Interrupt[];
  events: AgUiEvent[];
  state: unknown;
  runResult?: unknown;
  pendingToolCallIds?: string[];
  usage: TokenUsage[];
  error?: AiThreadError;
}

type PendingFlush =
  { kind: 'raf'; id: number } | { kind: 'timeout'; id: ReturnType<typeof globalThis.setTimeout> };

function createNullProtoRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

function cloneNullProtoRecord<T>(
  source: Readonly<Record<string, T>>,
  cloneValue: (value: T) => T,
): Record<string, T> {
  const out = createNullProtoRecord<T>();
  for (const [k, v] of Object.entries(source)) {
    out[k] = cloneValue(v);
  }
  return out;
}

function readOwn<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

function clampProtocolText(
  rawText: string,
  description: string,
  details: Record<string, unknown>,
  maxMessageBytes: number,
  onSizeOverflow: (err: HopeUIError) => void,
): { text: string; truncated: boolean } {
  if (utf8ByteLength(rawText) <= maxMessageBytes) {
    return { text: rawText, truncated: false };
  }
  onSizeOverflow(
    new HopeUIError(
      'HUI-AI-STREAM-003',
      `${description} exceeded ${maxMessageBytes} bytes limit and was truncated.`,
      { ...details, maxMessageBytes },
    ),
  );
  return { text: truncateUtf8(rawText, maxMessageBytes), truncated: true };
}

function toProtocolMessages(
  messages: readonly AiMessage[],
  toolCalls: Readonly<Record<string, AiToolCallState>>,
  reasoning: Readonly<Record<string, AiReasoningState>>,
): Message[] {
  const allToolCalls = Object.values(toolCalls);
  const messageIds = new Set(messages.map((m) => m.id));
  const out: Message[] = messages.map((msg): Message => {
    const encrypted = msg.encryptedValue ?? readOwn(reasoning, msg.id)?.encryptedValue;
    const sharedMeta = {
      ...(msg.subagentRunId ? { subagentRunId: msg.subagentRunId } : {}),
      ...(encrypted && encrypted.length > 0 ? { encryptedValue: encrypted } : {}),
    };
    if (msg.role === 'tool') {
      return {
        id: msg.id,
        role: 'tool',
        content: msg.content,
        toolCallId: msg.toolCallId ?? '',
        ...sharedMeta,
      };
    }
    if (msg.role === 'user') {
      return {
        id: msg.id,
        role: 'user',
        content: msg.content,
        ...(msg.name ? { name: msg.name } : {}),
        ...sharedMeta,
      };
    }
    if (msg.role === 'system') {
      return {
        id: msg.id,
        role: 'system',
        content: msg.content,
        ...(msg.name ? { name: msg.name } : {}),
        ...sharedMeta,
      };
    }
    if (msg.role === 'developer') {
      return {
        id: msg.id,
        role: 'developer',
        content: msg.content,
        ...(msg.name ? { name: msg.name } : {}),
        ...sharedMeta,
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
        ...(tc.encryptedValue && tc.encryptedValue.length > 0
          ? { encryptedValue: tc.encryptedValue }
          : {}),
      }));
    return {
      id: msg.id,
      role: 'assistant',
      content: msg.content,
      ...(msg.name ? { name: msg.name } : {}),
      ...(associatedToolCalls.length > 0 ? { toolCalls: associatedToolCalls } : {}),
      ...sharedMeta,
    };
  });

  // Preserve standalone reasoning entries carrying an in-memory encryptedValue for protocol round-trip.
  for (const [rsnId, entry] of Object.entries(reasoning)) {
    if (!messageIds.has(rsnId) && entry.encryptedValue && entry.encryptedValue.length > 0) {
      out.push({
        id: rsnId,
        role: 'reasoning',
        content: entry.text,
        encryptedValue: entry.encryptedValue,
        ...(entry.subagentRunId ? { subagentRunId: entry.subagentRunId } : {}),
      });
    }
  }

  return out;
}

function fromProtocolMessages(
  messages: readonly Message[],
  reasoningMap: Record<string, AiReasoningState>,
  toolCallsMap: Record<string, AiToolCallState>,
  activitiesMap: Record<string, AiActivityState>,
  now: () => number,
  maxMessageBytes: number,
  onSizeOverflow: (err: HopeUIError) => void,
): AiMessage[] {
  const result: AiMessage[] = [];
  for (const msg of messages) {
    const rawMsg = msg as Record<string, unknown>;
    const subagentRunId = readString(rawMsg, 'subagentRunId');
    const rawEncryptedValue = readString(rawMsg, 'encryptedValue');
    const guardedEncrypted =
      rawEncryptedValue !== undefined
        ? clampProtocolText(
            rawEncryptedValue,
            `Encrypted value for "${msg.id}"`,
            { messageId: msg.id },
            maxMessageBytes,
            onSizeOverflow,
          )
        : undefined;
    const encryptedValue = guardedEncrypted?.text;
    const encryptedTruncated = guardedEncrypted?.truncated ?? false;
    if (msg.role === 'reasoning') {
      const existing = readOwn(reasoningMap, msg.id);
      const guarded = clampProtocolText(
        msg.content,
        `Reasoning trace "${msg.id}"`,
        { messageId: msg.id },
        maxMessageBytes,
        onSizeOverflow,
      );
      reasoningMap[msg.id] = {
        text: guarded.text,
        startedAt: existing?.startedAt ?? now(),
        endedAt: existing?.endedAt ?? now(),
        ...(guarded.truncated || encryptedTruncated ? { truncated: true } : {}),
        ...(subagentRunId ? { subagentRunId } : {}),
        ...(encryptedValue ? { encryptedValue } : {}),
      };
      continue;
    }
    if (msg.role === 'activity') {
      const activityType = readString(rawMsg, 'activityType') ?? 'activity';
      const rawContent = isPlainRecord(rawMsg.content) ? { ...rawMsg.content } : {};
      const serialized = safeJsonStringify(rawContent);
      let safeContent = rawContent;
      let truncated = false;
      if (utf8ByteLength(serialized) > maxMessageBytes) {
        truncated = true;
        safeContent = {
          _truncated: true,
          preview: truncateUtf8(serialized, Math.max(0, maxMessageBytes - 32)),
        };
        onSizeOverflow(
          new HopeUIError(
            'HUI-AI-STREAM-003',
            `Activity "${msg.id}" exceeded ${maxMessageBytes} bytes limit and was truncated.`,
            { messageId: msg.id, maxMessageBytes },
          ),
        );
      }
      activitiesMap[msg.id] = {
        messageId: msg.id,
        activityType,
        content: safeContent,
        updatedAt: now(),
        ...(subagentRunId ? { subagentRunId } : {}),
        ...(truncated ? { truncated: true } : {}),
      };
      continue;
    }
    if (msg.role === 'tool') {
      const guarded = clampProtocolText(
        contentToText(msg.content),
        `Message "${msg.id}"`,
        { messageId: msg.id },
        maxMessageBytes,
        onSizeOverflow,
      );
      result.push({
        id: msg.id,
        role: 'tool',
        content: guarded.text,
        toolCallId: msg.toolCallId,
        ...(guarded.truncated || encryptedTruncated ? { truncated: true } : {}),
        ...(subagentRunId ? { subagentRunId } : {}),
        ...(encryptedValue ? { encryptedValue } : {}),
      });
      continue;
    }
    if (msg.role === 'user') {
      const guarded = clampProtocolText(
        contentToText(msg.content),
        `Message "${msg.id}"`,
        { messageId: msg.id },
        maxMessageBytes,
        onSizeOverflow,
      );
      result.push({
        id: msg.id,
        role: 'user',
        content: guarded.text,
        ...(guarded.truncated || encryptedTruncated ? { truncated: true } : {}),
        ...(msg.name ? { name: msg.name } : {}),
        ...(subagentRunId ? { subagentRunId } : {}),
        ...(encryptedValue ? { encryptedValue } : {}),
      });
      continue;
    }
    if (msg.role === 'assistant') {
      if (Array.isArray(msg.toolCalls)) {
        for (const tc of msg.toolCalls) {
          const existing = readOwn(toolCallsMap, tc.id);
          const tcRaw = tc as Record<string, unknown>;
          const rawTcEncrypted = readString(tcRaw, 'encryptedValue');
          const guardedTcEncrypted =
            rawTcEncrypted !== undefined
              ? clampProtocolText(
                  rawTcEncrypted,
                  `Encrypted value for "${tc.id}"`,
                  { toolCallId: tc.id },
                  maxMessageBytes,
                  onSizeOverflow,
                )
              : undefined;
          const tcEncrypted = guardedTcEncrypted?.text ?? existing?.encryptedValue;
          const tcEncryptedTruncated = guardedTcEncrypted?.truncated ?? false;
          const guardedArgs = clampProtocolText(
            tc.function.arguments,
            `Tool call "${tc.id}" arguments`,
            { toolCallId: tc.id },
            maxMessageBytes,
            onSizeOverflow,
          );
          toolCallsMap[tc.id] = {
            id: tc.id,
            name: tc.function.name,
            parentMessageId: msg.id,
            argsText: guardedArgs.text,
            args: parsePartialJson(guardedArgs.text),
            status: existing?.status ?? 'done',
            ...(guardedArgs.truncated || tcEncryptedTruncated || existing?.truncated
              ? { truncated: true }
              : {}),
            ...(existing?.result !== undefined ? { result: existing.result } : {}),
            ...(existing?.resultText !== undefined ? { resultText: existing.resultText } : {}),
            ...(existing?.isError ? { isError: true } : {}),
            ...(existing?.startedAt !== undefined ? { startedAt: existing.startedAt } : {}),
            ...(existing?.endedAt !== undefined ? { endedAt: existing.endedAt } : {}),
            ...((subagentRunId ?? existing?.subagentRunId)
              ? { subagentRunId: subagentRunId ?? existing?.subagentRunId }
              : {}),
            ...(tcEncrypted ? { encryptedValue: tcEncrypted } : {}),
          };
        }
      }
      const guarded = clampProtocolText(
        msg.content ?? '',
        `Message "${msg.id}"`,
        { messageId: msg.id },
        maxMessageBytes,
        onSizeOverflow,
      );
      result.push({
        id: msg.id,
        role: 'assistant',
        content: guarded.text,
        ...(guarded.truncated || encryptedTruncated ? { truncated: true } : {}),
        ...(msg.name ? { name: msg.name } : {}),
        ...(subagentRunId ? { subagentRunId } : {}),
        ...(encryptedValue ? { encryptedValue } : {}),
      });
      continue;
    }
    const guarded = clampProtocolText(
      msg.content,
      `Message "${msg.id}"`,
      { messageId: msg.id },
      maxMessageBytes,
      onSizeOverflow,
    );
    result.push({
      id: msg.id,
      role: msg.role,
      content: guarded.text,
      ...(guarded.truncated || encryptedTruncated ? { truncated: true } : {}),
      ...(msg.name ? { name: msg.name } : {}),
      ...(subagentRunId ? { subagentRunId } : {}),
      ...(encryptedValue ? { encryptedValue } : {}),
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
  const maxSteps = storeOptions.maxSteps ?? DEFAULT_MAX_STEPS;
  const maxActivities = storeOptions.maxActivities ?? DEFAULT_MAX_ACTIVITIES;
  const maxSubagents = storeOptions.maxSubagents ?? DEFAULT_MAX_SUBAGENTS;
  const now = storeOptions.now ?? (() => Date.now());
  const createId = storeOptions.createId ?? defaultCreateId;

  const draft: MutableDraft = {
    threadId: storeOptions.threadId ?? createId('thread'),
    runId: null,
    parentRunId: null,
    status: 'idle',
    connectionStatus: 'idle',
    messages: storeOptions.initialMessages
      ? storeOptions.initialMessages.map((m) => ({ ...m }))
      : [],
    reasoning: createNullProtoRecord<AiReasoningState>(),
    toolCalls: createNullProtoRecord<AiToolCallState>(),
    steps: [],
    activities: createNullProtoRecord<AiActivityState>(),
    subagents: createNullProtoRecord<AiSubagentState>(),
    interrupts: [],
    events: [],
    state: storeOptions.initialState,
    runResult: undefined,
    pendingToolCallIds: undefined,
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
  let activeRunSeq = 0;
  let disposed = false;

  const listeners = new Set<() => void>();

  const buildSnapshot = (): AiThreadState => ({
    threadId: draft.threadId,
    runId: draft.runId,
    ...(draft.parentRunId !== undefined ? { parentRunId: draft.parentRunId } : {}),
    status: draft.status,
    connectionStatus: draft.connectionStatus,
    messages: draft.messages.map((m) => ({ ...m })),
    reasoning: cloneNullProtoRecord(draft.reasoning, (v) => ({ ...v })),
    toolCalls: cloneNullProtoRecord(draft.toolCalls, (v) => ({ ...v })),
    steps: draft.steps.map((s) => ({ ...s })),
    activities: cloneNullProtoRecord(draft.activities, (v) => ({
      ...v,
      content: { ...v.content },
    })),
    subagents: cloneNullProtoRecord(draft.subagents, (v) => ({
      ...v,
      ...(v.interruptIds ? { interruptIds: [...v.interruptIds] } : {}),
      ...(v.error ? { error: { ...v.error } } : {}),
    })),
    interrupts: [...draft.interrupts],
    events: [...draft.events],
    state: draft.state,
    ...(draft.runResult !== undefined ? { runResult: draft.runResult } : {}),
    ...(draft.pendingToolCallIds !== undefined
      ? { pendingToolCallIds: [...draft.pendingToolCallIds] }
      : {}),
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

  const enforceStepBound = () => {
    while (draft.steps.length > maxSteps) {
      const completedIdx = draft.steps.findIndex((s) => s.status === 'completed');
      if (completedIdx >= 0) {
        draft.steps.splice(completedIdx, 1);
      } else {
        draft.steps.shift();
      }
    }
  };

  const enforceActivityBound = (keepKey?: string) => {
    const keys = Object.keys(draft.activities);
    while (keys.length > maxActivities) {
      let oldestIdx = -1;
      let oldestTime = Number.POSITIVE_INFINITY;
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        if (k === keepKey) {
          continue;
        }
        const t = draft.activities[k]?.updatedAt ?? 0;
        if (t < oldestTime) {
          oldestTime = t;
          oldestIdx = i;
        }
      }
      if (oldestIdx < 0) {
        oldestIdx = 0;
      }
      const [evictedKey] = keys.splice(oldestIdx, 1);
      if (evictedKey) {
        delete draft.activities[evictedKey];
      }
    }
  };

  const enforceSubagentBound = (keepKey?: string) => {
    const keys = Object.keys(draft.subagents);
    while (keys.length > maxSubagents) {
      let candidateIdx = -1;
      let oldestTime = Number.POSITIVE_INFINITY;
      // Prefer evicting the oldest finished/error/suspended subagent before running ones.
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        if (k === keepKey) {
          continue;
        }
        const entry = draft.subagents[k];
        if (entry && entry.status !== 'running' && entry.startedAt < oldestTime) {
          oldestTime = entry.startedAt;
          candidateIdx = i;
        }
      }
      if (candidateIdx < 0) {
        oldestTime = Number.POSITIVE_INFINITY;
        for (let i = 0; i < keys.length; i += 1) {
          const k = keys[i];
          if (k === keepKey) {
            continue;
          }
          const t = draft.subagents[k]?.startedAt ?? 0;
          if (t < oldestTime) {
            oldestTime = t;
            candidateIdx = i;
          }
        }
      }
      if (candidateIdx < 0) {
        candidateIdx = 0;
      }
      const [evictedKey] = keys.splice(candidateIdx, 1);
      if (evictedKey) {
        delete draft.subagents[evictedKey];
      }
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
    enforceActivityBound();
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

  const appendReasoningDelta = (
    messageId: string,
    delta: string,
    subagentRunId?: string,
  ): boolean => {
    const existing = draft.reasoning[messageId];
    const entry: AiReasoningState = existing
      ? { ...existing, ...(subagentRunId && !existing.subagentRunId ? { subagentRunId } : {}) }
      : { text: '', startedAt: now(), ...(subagentRunId ? { subagentRunId } : {}) };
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
      entry.resultText = undefined;
      return false;
    }
    if (typeof content === 'string') {
      if (utf8ByteLength(content) > maxMessageBytes) {
        const truncated = truncateUtf8(content, maxMessageBytes);
        entry.result = truncated;
        entry.resultText = truncated;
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
      entry.resultText = content;
      return false;
    }
    if (isContentPartArray(content)) {
      const extractedText = contentToText(content);
      const serialized = safeJsonStringify(content);
      if (utf8ByteLength(serialized) > maxMessageBytes) {
        const truncated = truncateUtf8(extractedText || serialized, maxMessageBytes);
        entry.result = truncated;
        entry.resultText = truncated;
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
      entry.resultText = extractedText;
      return false;
    }
    const serialized = safeJsonStringify(content);
    if (utf8ByteLength(serialized) > maxMessageBytes) {
      const truncated = truncateUtf8(serialized, maxMessageBytes);
      entry.result = truncated;
      entry.resultText = truncated;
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
    entry.resultText = serialized;
    return false;
  };

  const guardActivityContent = (
    messageId: string,
    content: Record<string, unknown>,
  ): { content: Record<string, unknown>; truncated: boolean; err?: HopeUIError } => {
    const serialized = safeJsonStringify(content);
    if (utf8ByteLength(serialized) > maxMessageBytes) {
      const err = new HopeUIError(
        'HUI-AI-STREAM-003',
        `Activity "${messageId}" exceeded ${maxMessageBytes} bytes limit and was truncated.`,
        { messageId, maxMessageBytes },
      );
      return {
        content: {
          _truncated: true,
          preview: truncateUtf8(serialized, Math.max(0, maxMessageBytes - 32)),
        },
        truncated: true,
        err,
      };
    }
    return { content, truncated: false };
  };

  const findOrCreateMessage = (
    messageId: string,
    role: AiMessageRole = 'assistant',
    name?: string,
    subagentRunId?: string,
  ): AiMessage => {
    const existing = draft.messages.find((m) => m.id === messageId);
    if (existing) {
      if (subagentRunId && !existing.subagentRunId) {
        existing.subagentRunId = subagentRunId;
      }
      return existing;
    }
    const created: AiMessage = {
      id: messageId,
      role,
      content: '',
      ...(name ? { name } : {}),
      ...(subagentRunId ? { subagentRunId } : {}),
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
        draft.messages = fromProtocolMessages(
          snap.messages,
          draft.reasoning,
          draft.toolCalls,
          draft.activities,
          now,
          maxMessageBytes,
          (err) => {
            storeOptions.onError?.(err);
          },
        );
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
        const incomingParentRunId = readString(record, 'parentRunId');
        if (incomingThreadId) {
          draft.threadId = incomingThreadId;
        }
        if (incomingRunId) {
          draft.runId = incomingRunId;
        }
        draft.parentRunId = incomingParentRunId ?? null;
        draft.status = 'running';
        draft.interrupts = [];
        draft.pendingToolCallIds = undefined;
        draft.runResult = undefined;
        draft.error = undefined;
        scheduleFlush();
        return;
      }

      case EventType.TEXT_MESSAGE_START: {
        const messageId = readString(record, 'messageId') ?? createId('msg');
        const role = readMessageRole(record);
        const name = readString(record, 'name');
        const subagentRunId = readString(record, 'subagentRunId');
        const msg = findOrCreateMessage(messageId, role, name, subagentRunId);
        msg.role = role;
        msg.streaming = true;
        if (name) {
          msg.name = name;
        }
        if (subagentRunId) {
          msg.subagentRunId = subagentRunId;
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
        const subagentRunId = readString(record, 'subagentRunId');
        const msg = findOrCreateMessage(messageId, 'assistant', undefined, subagentRunId);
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
        const subagentRunId = readString(record, 'subagentRunId');
        const msg = findOrCreateMessage(messageId, role, name, subagentRunId);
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
        const subagentRunId = readString(record, 'subagentRunId');
        const existing = draft.reasoning[messageId];
        draft.reasoning[messageId] = {
          text: existing?.text ?? '',
          startedAt: existing?.startedAt ?? now(),
          ...(existing?.endedAt !== undefined ? { endedAt: existing.endedAt } : {}),
          ...(existing?.truncated ? { truncated: true } : {}),
          ...((subagentRunId ?? existing?.subagentRunId)
            ? { subagentRunId: subagentRunId ?? existing?.subagentRunId }
            : {}),
          ...(existing?.encryptedValue ? { encryptedValue: existing.encryptedValue } : {}),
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
        const subagentRunId = readString(record, 'subagentRunId');
        lastReasoningMessageId = messageId;
        const overflowed = appendReasoningDelta(messageId, delta, subagentRunId);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.REASONING_MESSAGE_END:
      case EventType.REASONING_END: {
        const messageId = readString(record, 'messageId') ?? lastReasoningMessageId;
        if (messageId) {
          const subagentRunId = readString(record, 'subagentRunId');
          const existing = draft.reasoning[messageId];
          draft.reasoning[messageId] = {
            text: existing?.text ?? '',
            startedAt: existing?.startedAt ?? now(),
            endedAt: now(),
            ...(existing?.truncated ? { truncated: true } : {}),
            ...((subagentRunId ?? existing?.subagentRunId)
              ? { subagentRunId: subagentRunId ?? existing?.subagentRunId }
              : {}),
            ...(existing?.encryptedValue ? { encryptedValue: existing.encryptedValue } : {}),
          };
          enforceRecordBound(draft.reasoning);
          if (event.type === EventType.REASONING_END && lastReasoningMessageId === messageId) {
            lastReasoningMessageId = null;
          }
        }
        scheduleFlush();
        return;
      }

      case EventType.REASONING_ENCRYPTED_VALUE: {
        const subtype = readString(record, 'subtype') ?? 'message';
        const entityId = readString(record, 'entityId');
        const rawEncrypted = readString(record, 'encryptedValue');
        const subagentRunId = readString(record, 'subagentRunId');
        if (!entityId || rawEncrypted === undefined) {
          return;
        }
        const overflowed = utf8ByteLength(rawEncrypted) > maxMessageBytes;
        const safeEncrypted = overflowed
          ? truncateUtf8(rawEncrypted, maxMessageBytes)
          : rawEncrypted;

        if (subtype === 'tool-call') {
          const existing = draft.toolCalls[entityId] ?? {
            id: entityId,
            name: '',
            argsText: '',
            args: undefined,
            status: 'pending' as const,
            startedAt: now(),
          };
          existing.encryptedValue = safeEncrypted;
          if (subagentRunId) {
            existing.subagentRunId = subagentRunId;
          }
          if (overflowed) {
            existing.truncated = true;
          }
          draft.toolCalls[entityId] = existing;
          enforceRecordBound(draft.toolCalls);
        } else {
          const existing = draft.reasoning[entityId] ?? {
            text: '',
            startedAt: now(),
          };
          draft.reasoning[entityId] = {
            ...existing,
            encryptedValue: safeEncrypted,
            ...(subagentRunId ? { subagentRunId } : {}),
            ...(overflowed ? { truncated: true } : {}),
          };
          enforceRecordBound(draft.reasoning);
          const matchingMsg = draft.messages.find((m) => m.id === entityId);
          if (matchingMsg) {
            matchingMsg.encryptedValue = safeEncrypted;
            if (overflowed) {
              matchingMsg.truncated = true;
            }
          }
        }

        if (overflowed) {
          const err = new HopeUIError(
            'HUI-AI-STREAM-003',
            `Encrypted value for "${entityId}" exceeded ${maxMessageBytes} bytes limit and was truncated.`,
            { entityId, subtype, maxMessageBytes },
          );
          abortForSizeLimit(err);
          return;
        }
        scheduleFlush();
        return;
      }

      case EventType.TOOL_CALL_START: {
        const toolCallId = readString(record, 'toolCallId') ?? createId('tc');
        const toolCallName = readString(record, 'toolCallName') ?? '';
        const parentMessageId = readString(record, 'parentMessageId');
        const subagentRunId = readString(record, 'subagentRunId');
        const existing = draft.toolCalls[toolCallId];
        draft.toolCalls[toolCallId] = {
          id: toolCallId,
          name: toolCallName,
          ...(parentMessageId ? { parentMessageId } : {}),
          ...(subagentRunId ? { subagentRunId } : {}),
          ...(existing?.encryptedValue ? { encryptedValue: existing.encryptedValue } : {}),
          argsText: '',
          args: undefined,
          status: 'streaming',
          startedAt: now(),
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
        const subagentRunId = readString(record, 'subagentRunId');
        const existing = draft.toolCalls[toolCallId] ?? {
          id: toolCallId,
          name: '',
          argsText: '',
          args: undefined,
          status: 'streaming' as const,
          startedAt: now(),
        };
        if (subagentRunId && !existing.subagentRunId) {
          existing.subagentRunId = subagentRunId;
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

      case EventType.TOOL_CALL_CHUNK: {
        const toolCallId = readString(record, 'toolCallId') ?? lastToolCallId ?? createId('tc');
        const toolCallName = readString(record, 'toolCallName');
        const parentMessageId = readString(record, 'parentMessageId');
        const subagentRunId = readString(record, 'subagentRunId');
        const delta = readString(record, 'delta') ?? '';
        const existing = draft.toolCalls[toolCallId] ?? {
          id: toolCallId,
          name: toolCallName ?? '',
          ...(parentMessageId ? { parentMessageId } : {}),
          ...(subagentRunId ? { subagentRunId } : {}),
          argsText: '',
          args: undefined,
          status: 'streaming' as const,
          startedAt: now(),
        };
        if (toolCallName) {
          existing.name = toolCallName;
        }
        if (parentMessageId) {
          existing.parentMessageId = parentMessageId;
        }
        if (subagentRunId && !existing.subagentRunId) {
          existing.subagentRunId = subagentRunId;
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
        const subagentRunId = readString(record, 'subagentRunId');
        const isError = record.isError === true || record.error === true;
        const existing = draft.toolCalls[toolCallId] ?? {
          id: toolCallId,
          name: '',
          argsText: '',
          args: undefined,
          status: isError ? ('error' as const) : ('done' as const),
          startedAt: now(),
        };
        existing.status = isError ? 'error' : 'done';
        existing.endedAt = now();
        if (isError) {
          existing.isError = true;
        }
        if (subagentRunId && !existing.subagentRunId) {
          existing.subagentRunId = subagentRunId;
        }
        draft.toolCalls[toolCallId] = existing;
        enforceRecordBound(draft.toolCalls);
        const overflowed = assignToolCallResult(existing, record.content);
        if (!overflowed) {
          scheduleFlush();
        }
        return;
      }

      case EventType.STEP_STARTED: {
        const explicitId = readString(record, 'stepId') ?? readString(record, 'id');
        const stepName = readString(record, 'stepName') ?? readString(record, 'name') ?? '';
        const subagentRunId = readString(record, 'subagentRunId');
        const existingIdx = explicitId
          ? draft.steps.findIndex((s) => s.id === explicitId)
          : draft.steps.findIndex(
              (s) =>
                s.status === 'running' && s.name === stepName && s.subagentRunId === subagentRunId,
            );
        if (existingIdx >= 0) {
          draft.steps[existingIdx] = {
            ...draft.steps[existingIdx],
            name: stepName || draft.steps[existingIdx].name,
            status: 'running',
            startedAt: draft.steps[existingIdx].startedAt,
            ...(subagentRunId ? { subagentRunId } : {}),
          };
        } else {
          draft.steps.push({
            id: explicitId ?? createId('step'),
            name: stepName || explicitId || 'step',
            status: 'running',
            startedAt: now(),
            ...(subagentRunId ? { subagentRunId } : {}),
          });
          enforceStepBound();
        }
        scheduleFlush();
        return;
      }

      case EventType.STEP_FINISHED: {
        const explicitId = readString(record, 'stepId') ?? readString(record, 'id');
        const stepName = readString(record, 'stepName') ?? readString(record, 'name') ?? '';
        const subagentRunId = readString(record, 'subagentRunId');
        let targetIdx = -1;
        for (let i = draft.steps.length - 1; i >= 0; i -= 1) {
          const step = draft.steps[i];
          if (explicitId && step.id === explicitId) {
            targetIdx = i;
            break;
          }
          if (
            !explicitId &&
            step.status === 'running' &&
            step.name === stepName &&
            (subagentRunId === undefined || step.subagentRunId === subagentRunId)
          ) {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx >= 0) {
          draft.steps[targetIdx] = {
            ...draft.steps[targetIdx],
            status: 'completed',
            endedAt: now(),
          };
        } else if (explicitId || stepName) {
          const ts = now();
          draft.steps.push({
            id: explicitId ?? createId('step'),
            name: stepName || explicitId || 'step',
            status: 'completed',
            startedAt: ts,
            endedAt: ts,
            ...(subagentRunId ? { subagentRunId } : {}),
          });
          enforceStepBound();
        }
        scheduleFlush();
        return;
      }

      case EventType.ACTIVITY_SNAPSHOT: {
        const messageId = readString(record, 'messageId') ?? createId('act');
        const activityType = readString(record, 'activityType') ?? 'activity';
        const replace = record.replace !== false;
        const subagentRunId = readString(record, 'subagentRunId');
        const incomingContent = isPlainRecord(record.content) ? record.content : {};
        const existing = draft.activities[messageId];
        const mergedContent =
          !replace && existing
            ? { ...existing.content, ...incomingContent }
            : { ...incomingContent };
        const guarded = guardActivityContent(messageId, mergedContent);
        draft.activities[messageId] = {
          messageId,
          activityType,
          content: guarded.content,
          updatedAt: now(),
          ...((subagentRunId ?? existing?.subagentRunId)
            ? { subagentRunId: subagentRunId ?? existing?.subagentRunId }
            : {}),
          ...(guarded.truncated ? { truncated: true } : {}),
        };
        enforceActivityBound(messageId);
        if (guarded.err) {
          abortForSizeLimit(guarded.err);
          return;
        }
        scheduleFlush();
        return;
      }

      case EventType.ACTIVITY_DELTA: {
        const messageId = readString(record, 'messageId');
        const activityType = readString(record, 'activityType');
        const subagentRunId = readString(record, 'subagentRunId');
        const patchOps = record.patch;
        try {
          if (!messageId || !draft.activities[messageId]) {
            throw new Error(
              `ACTIVITY_DELTA referenced unknown activity messageId "${messageId ?? ''}".`,
            );
          }
          if (!Array.isArray(patchOps)) {
            throw new Error('ACTIVITY_DELTA.patch must be an array of RFC 6902 operations.');
          }
          const existing = draft.activities[messageId];
          const patched = applyPatchSafe(existing.content, patchOps as Operation[], true, false);
          if (!isPlainRecord(patched.newDocument)) {
            throw new Error('ACTIVITY_DELTA patch must resolve to a plain object.');
          }
          const guarded = guardActivityContent(messageId, patched.newDocument);
          draft.activities[messageId] = {
            ...existing,
            ...(activityType ? { activityType } : {}),
            ...(subagentRunId ? { subagentRunId } : {}),
            content: guarded.content,
            updatedAt: now(),
            ...(guarded.truncated ? { truncated: true } : {}),
          };
          if (guarded.err) {
            abortForSizeLimit(guarded.err);
            return;
          }
          scheduleFlush();
        } catch (err) {
          const patchError = new HopeUIError(
            'HUI-AI-PATCH-001',
            err instanceof Error ? err.message : 'Failed to apply ACTIVITY_DELTA JSON Patch.',
            { cause: err, messageId },
          );
          storeOptions.onError?.(patchError);
          triggerSnapshotReconcile();
        }
        return;
      }

      case EventType.SUBAGENT_STARTED: {
        const subagentId =
          readString(record, 'subagentRunId') ?? readString(record, 'runId') ?? createId('sub');
        const name = readString(record, 'name') ?? subagentId;
        const description = readString(record, 'description');
        const parentSubagentRunId = readString(record, 'parentSubagentRunId');
        const parentToolCallId = readString(record, 'parentToolCallId');
        const parentMessageId = readString(record, 'parentMessageId');
        draft.subagents[subagentId] = {
          id: subagentId,
          name,
          ...(description ? { description } : {}),
          ...(parentSubagentRunId ? { parentSubagentRunId } : {}),
          ...(parentToolCallId ? { parentToolCallId } : {}),
          ...(parentMessageId ? { parentMessageId } : {}),
          status: 'running',
          startedAt: now(),
        };
        enforceSubagentBound(subagentId);
        scheduleFlush();
        return;
      }

      case EventType.SUBAGENT_FINISHED: {
        const subagentId = readString(record, 'subagentRunId') ?? readString(record, 'runId');
        if (!subagentId) {
          return;
        }
        const existing = draft.subagents[subagentId] ?? {
          id: subagentId,
          name: subagentId,
          status: 'running' as const,
          startedAt: now(),
        };
        const outcome = record.outcome as
          { type: 'success' } | { type: 'suspended'; interruptIds?: string[] } | undefined;
        const nextStatus: AiSubagentStatus =
          outcome?.type === 'suspended' ? 'suspended' : 'completed';
        let guardedResult: unknown = record.result;
        let truncated = existing.truncated;
        if (record.result !== undefined) {
          const serialized =
            typeof record.result === 'string' ? record.result : safeJsonStringify(record.result);
          if (utf8ByteLength(serialized) > maxMessageBytes) {
            guardedResult = truncateUtf8(serialized, maxMessageBytes);
            truncated = true;
            const err = new HopeUIError(
              'HUI-AI-STREAM-003',
              `Subagent "${subagentId}" result exceeded ${maxMessageBytes} bytes limit and was truncated.`,
              { subagentRunId: subagentId, maxMessageBytes },
            );
            storeOptions.onError?.(err);
          }
        }
        draft.subagents[subagentId] = {
          ...existing,
          status: nextStatus,
          endedAt: now(),
          ...(guardedResult !== undefined ? { result: guardedResult } : {}),
          ...(outcome?.type === 'suspended' && Array.isArray(outcome.interruptIds)
            ? { interruptIds: [...outcome.interruptIds] }
            : {}),
          ...(truncated ? { truncated: true } : {}),
        };
        enforceSubagentBound(subagentId);
        scheduleFlush();
        return;
      }

      case EventType.SUBAGENT_ERROR: {
        const subagentId = readString(record, 'subagentRunId') ?? readString(record, 'runId');
        if (!subagentId) {
          return;
        }
        const existing = draft.subagents[subagentId] ?? {
          id: subagentId,
          name: subagentId,
          status: 'running' as const,
          startedAt: now(),
        };
        const errCode = readString(record, 'code');
        draft.subagents[subagentId] = {
          ...existing,
          status: 'error',
          endedAt: now(),
          error: {
            message: readString(record, 'message') ?? 'Subagent run failed.',
            ...(errCode ? { code: errCode } : {}),
          },
        };
        enforceSubagentBound(subagentId);
        // Critical isolation invariant: SUBAGENT_ERROR never fails or aborts the parent root run.
        scheduleFlush();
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
        let overflowError: HopeUIError | undefined;
        draft.messages = fromProtocolMessages(
          incoming,
          draft.reasoning,
          draft.toolCalls,
          draft.activities,
          now,
          maxMessageBytes,
          (err) => {
            overflowError = err;
          },
        );
        enforceMessageBound();
        if (overflowError) {
          abortForSizeLimit(overflowError);
          return;
        }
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
        if (record.result !== undefined) {
          draft.runResult = record.result;
        }
        const outcome = record.outcome as
          | { type: 'success'; pendingToolCallIds?: string[] }
          | { type: 'cancelled' }
          | { type: 'interrupt'; interrupts: Interrupt[]; pendingToolCallIds?: string[] }
          | undefined;
        if (
          outcome &&
          'pendingToolCallIds' in outcome &&
          Array.isArray(outcome.pendingToolCallIds)
        ) {
          draft.pendingToolCallIds = [...outcome.pendingToolCallIds];
        } else {
          draft.pendingToolCallIds = undefined;
        }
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

      case EventType.CUSTOM: {
        pushBoundedEvent(event);
        storeOptions.onCustomEvent?.(event);
        scheduleFlush();
        return;
      }

      case EventType.RAW: {
        pushBoundedEvent(event);
        scheduleFlush();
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
    activeRunSeq += 1;
    const thisRunSeq = activeRunSeq;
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
      messages: toProtocolMessages(draft.messages, draft.toolCalls, draft.reasoning),
      tools: options?.tools ?? storeOptions.tools ?? [],
      context: options?.context ?? storeOptions.context ?? [],
      ...(stateForInput !== undefined ? { state: stateForInput } : {}),
      ...(options?.forwardedProps !== undefined ? { forwardedProps: options.forwardedProps } : {}),
      ...(resume && resume.length > 0 ? { resume } : {}),
    };

    const readStatus = (): AiThreadStatus => draft.status;

    try {
      for await (const event of transport.run(input, controller.signal)) {
        if (
          disposed ||
          controller.signal.aborted ||
          runEpoch !== storeEpoch ||
          thisRunSeq !== activeRunSeq
        ) {
          break;
        }
        dispatch(event);
      }

      if (activeController === controller) {
        activeController = null;
      }
      if (disposed || runEpoch !== storeEpoch || thisRunSeq !== activeRunSeq) {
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
      if (disposed || runEpoch !== storeEpoch || thisRunSeq !== activeRunSeq) {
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
    activeRunSeq += 1;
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
    activeRunSeq += 1;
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
    draft.steps = [];
    draft.activities = createNullProtoRecord<AiActivityState>();
    draft.subagents = createNullProtoRecord<AiSubagentState>();
    snapshot = buildSnapshot();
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
      for (const [tcId, tc] of Object.entries(draft.toolCalls)) {
        const isOrphan = !tc.parentMessageId || !remainingMessageIds.has(tc.parentMessageId);
        if (isOrphan && (tc.startedAt ?? 0) >= lastUserTime) {
          delete draft.toolCalls[tcId];
          if (lastToolCallId === tcId) {
            lastToolCallId = null;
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
      draft.parentRunId = null;
      draft.status = 'idle';
      draft.connectionStatus = 'idle';
      draft.messages = initialMessages ? initialMessages.map((m) => ({ ...m })) : [];
      draft.reasoning = createNullProtoRecord<AiReasoningState>();
      draft.toolCalls = createNullProtoRecord<AiToolCallState>();
      draft.steps = [];
      draft.activities = createNullProtoRecord<AiActivityState>();
      draft.subagents = createNullProtoRecord<AiSubagentState>();
      draft.interrupts = [];
      draft.events = [];
      draft.state = storeOptions.initialState;
      draft.runResult = undefined;
      draft.pendingToolCallIds = undefined;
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
