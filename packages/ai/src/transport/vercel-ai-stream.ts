// SPDX-License-Identifier: MIT

import { EventType, tokenUsageFromAiSdkUsage, type Interrupt, type TokenUsage } from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import {
  DEFAULT_MAX_BUFFER_SIZE,
  createAbortError,
  fetchHttpSnapshot,
  resolveRequestHeaders,
  streamSseResponse,
} from './sse-shared.js';
import type { AgUiEvent, AiRunInput, AiTransport, SseEventPayload } from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStr(record: Record<string, unknown>, key: string): string | undefined {
  const val = record[key];
  return typeof val === 'string' ? val : undefined;
}

function resolveUsage(
  rawUsage: unknown,
  provider?: string,
  model?: string,
): TokenUsage[] | undefined {
  if (!rawUsage) {
    return undefined;
  }
  const mapped = tokenUsageFromAiSdkUsage(rawUsage, { provider, model });
  if (mapped) {
    return [mapped];
  }
  if (!isRecord(rawUsage)) {
    return undefined;
  }
  // Legacy Data Stream v1 keys: promptTokens / completionTokens
  const promptTokens =
    typeof rawUsage.promptTokens === 'number' ? rawUsage.promptTokens : undefined;
  const completionTokens =
    typeof rawUsage.completionTokens === 'number' ? rawUsage.completionTokens : undefined;
  if (promptTokens === undefined && completionTokens === undefined) {
    return undefined;
  }
  return [
    {
      ...(provider ? { provider } : {}),
      ...(model ? { model } : {}),
      ...(promptTokens !== undefined ? { inputTokens: promptTokens } : {}),
      ...(completionTokens !== undefined ? { outputTokens: completionTokens } : {}),
      totalTokens: (promptTokens ?? 0) + (completionTokens ?? 0),
    },
  ];
}

/** Stream wire format accepted by {@link createVercelAiStreamTransport}. */
export type VercelAiStreamFormat = 'auto' | 'ui-message-stream' | 'data-stream';

/** Configuration options for {@link createVercelAiStreamTransport}. */
export interface VercelAiStreamTransportOptions {
  url: string;
  format?: VercelAiStreamFormat;
  provider?: string;
  model?: string;
  encodeBody?: (input: AiRunInput) => BodyInit;
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  credentials?: RequestCredentials;
  fetch?: typeof globalThis.fetch;
  maxBufferSize?: number;
  snapshotUrl?: string | ((threadId: string) => string);
  onError?: (error: HopeUIError) => void;
}

function createUiMessageStreamMapper(input: AiRunInput, provider?: string, model?: string) {
  let started = false;
  let stepCounter = 0;
  let activeStepName: string | undefined;
  let activeTextId: string | undefined;
  let activeReasoningId: string | undefined;
  const startedToolCallIds = new Set<string>();
  const streamedToolArgs = new Set<string>();
  const pendingInterrupts: Interrupt[] = [];
  let adapterFailure: HopeUIError | null = null;

  const fail = (message: string, details?: Record<string, unknown>): never => {
    const err = new HopeUIError('HUI-AI-ADAPTER-001', message, details);
    adapterFailure = err;
    throw err;
  };

  const ensureStarted = (out: AgUiEvent[]) => {
    if (!started) {
      started = true;
      out.push({
        type: EventType.RUN_STARTED,
        threadId: input.threadId,
        runId: input.runId,
      });
    }
  };

  const parseFrame = (frame: SseEventPayload): AgUiEvent[] => {
    const trimmed = frame.data.trim();
    if (trimmed.length === 0 || trimmed === '[DONE]') {
      return [];
    }
    let decoded: unknown;
    try {
      decoded = JSON.parse(trimmed);
    } catch (err) {
      return fail('Malformed JSON chunk in Vercel UI Message Stream.', { cause: err });
    }
    if (!isRecord(decoded)) {
      return fail('Vercel UI Message Stream chunk must be a JSON object.');
    }
    const chunkType = readStr(decoded, 'type');
    if (!chunkType) {
      return fail('Vercel UI Message Stream chunk is missing a string "type" field.');
    }

    const out: AgUiEvent[] = [];

    switch (chunkType) {
      case 'start': {
        started = true;
        out.push({
          type: EventType.RUN_STARTED,
          threadId: input.threadId,
          runId: readStr(decoded, 'messageId') ?? input.runId,
        });
        return out;
      }

      case 'start-step': {
        ensureStarted(out);
        stepCounter += 1;
        activeStepName = readStr(decoded, 'stepName') ?? `step-${stepCounter}`;
        out.push({ type: EventType.STEP_STARTED, stepName: activeStepName });
        return out;
      }

      case 'finish-step': {
        ensureStarted(out);
        const stepName =
          readStr(decoded, 'stepName') ?? activeStepName ?? `step-${stepCounter || 1}`;
        out.push({ type: EventType.STEP_FINISHED, stepName });
        activeStepName = undefined;
        return out;
      }

      case 'text-start': {
        ensureStarted(out);
        const id = readStr(decoded, 'id') ?? `${input.runId}_text`;
        activeTextId = id;
        out.push({ type: EventType.TEXT_MESSAGE_START, messageId: id, role: 'assistant' });
        return out;
      }

      case 'text-delta': {
        ensureStarted(out);
        const delta = readStr(decoded, 'delta');
        if (delta === undefined) {
          return fail('Vercel text-delta chunk requires a string "delta".');
        }
        const id = readStr(decoded, 'id') ?? activeTextId ?? `${input.runId}_text`;
        if (activeTextId !== id) {
          activeTextId = id;
          out.push({ type: EventType.TEXT_MESSAGE_START, messageId: id, role: 'assistant' });
        }
        out.push({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: id, delta });
        return out;
      }

      case 'text-end': {
        const id = readStr(decoded, 'id') ?? activeTextId;
        if (id) {
          out.push({ type: EventType.TEXT_MESSAGE_END, messageId: id });
          if (activeTextId === id) {
            activeTextId = undefined;
          }
        }
        return out;
      }

      case 'reasoning-start': {
        ensureStarted(out);
        const id = readStr(decoded, 'id') ?? `${input.runId}_rsn`;
        activeReasoningId = id;
        out.push({ type: EventType.REASONING_START, messageId: id });
        out.push({ type: EventType.REASONING_MESSAGE_START, messageId: id, role: 'reasoning' });
        return out;
      }

      case 'reasoning-delta': {
        ensureStarted(out);
        const delta = readStr(decoded, 'delta');
        if (delta === undefined) {
          return fail('Vercel reasoning-delta chunk requires a string "delta".');
        }
        const id = readStr(decoded, 'id') ?? activeReasoningId ?? `${input.runId}_rsn`;
        if (activeReasoningId !== id) {
          activeReasoningId = id;
          out.push({ type: EventType.REASONING_START, messageId: id });
          out.push({ type: EventType.REASONING_MESSAGE_START, messageId: id, role: 'reasoning' });
        }
        out.push({ type: EventType.REASONING_MESSAGE_CONTENT, messageId: id, delta });
        return out;
      }

      case 'reasoning-end': {
        const id = readStr(decoded, 'id') ?? activeReasoningId;
        if (id) {
          out.push({ type: EventType.REASONING_MESSAGE_END, messageId: id });
          out.push({ type: EventType.REASONING_END, messageId: id });
          if (activeReasoningId === id) {
            activeReasoningId = undefined;
          }
        }
        return out;
      }

      case 'tool-input-start': {
        ensureStarted(out);
        const toolCallId = readStr(decoded, 'toolCallId');
        const toolName = readStr(decoded, 'toolName');
        if (!toolCallId || !toolName) {
          return fail('Vercel tool-input-start chunk requires "toolCallId" and "toolName".');
        }
        startedToolCallIds.add(toolCallId);
        out.push({
          type: EventType.TOOL_CALL_START,
          toolCallId,
          toolCallName: toolName,
          ...(activeTextId ? { parentMessageId: activeTextId } : {}),
        });
        return out;
      }

      case 'tool-input-delta': {
        ensureStarted(out);
        const toolCallId = readStr(decoded, 'toolCallId');
        const delta = readStr(decoded, 'inputTextDelta') ?? readStr(decoded, 'delta');
        if (!toolCallId || delta === undefined) {
          return fail('Vercel tool-input-delta chunk requires "toolCallId" and "inputTextDelta".');
        }
        streamedToolArgs.add(toolCallId);
        out.push({ type: EventType.TOOL_CALL_ARGS, toolCallId, delta });
        return out;
      }

      case 'tool-input-available': {
        ensureStarted(out);
        const toolCallId = readStr(decoded, 'toolCallId');
        const toolName = readStr(decoded, 'toolName') ?? '';
        if (!toolCallId) {
          return fail('Vercel tool-input-available chunk requires "toolCallId".');
        }
        if (!startedToolCallIds.has(toolCallId)) {
          startedToolCallIds.add(toolCallId);
          out.push({
            type: EventType.TOOL_CALL_START,
            toolCallId,
            toolCallName: toolName,
            ...(activeTextId ? { parentMessageId: activeTextId } : {}),
          });
        }
        if (!streamedToolArgs.has(toolCallId) && decoded.input !== undefined) {
          const serialized =
            typeof decoded.input === 'string' ? decoded.input : JSON.stringify(decoded.input);
          out.push({ type: EventType.TOOL_CALL_ARGS, toolCallId, delta: serialized });
        }
        out.push({ type: EventType.TOOL_CALL_END, toolCallId });
        return out;
      }

      case 'tool-approval-request': {
        ensureStarted(out);
        const toolCallId = readStr(decoded, 'toolCallId');
        const approvalId = readStr(decoded, 'approvalId') ?? toolCallId;
        if (!approvalId) {
          return fail('Vercel tool-approval-request chunk requires "approvalId" or "toolCallId".');
        }
        const intr: Interrupt = {
          id: approvalId,
          reason: 'tool-approval',
          message:
            readStr(decoded, 'message') ?? `Approval required for ${toolCallId ?? approvalId}`,
          ...(toolCallId ? { toolCallId } : {}),
        };
        pendingInterrupts.push(intr);
        out.push({
          type: EventType.CUSTOM,
          name: 'hopeui.tool-approval-request',
          value: decoded,
        });
        return out;
      }

      case 'tool-output-available': {
        ensureStarted(out);
        const toolCallId = readStr(decoded, 'toolCallId');
        if (!toolCallId) {
          return fail('Vercel tool-output-available chunk requires "toolCallId".');
        }
        const output = decoded.output;
        out.push({
          type: EventType.TOOL_CALL_RESULT,
          messageId: `${toolCallId}_result`,
          toolCallId,
          content: typeof output === 'string' ? output : JSON.stringify(output ?? ''),
        });
        return out;
      }

      case 'tool-output-error': {
        ensureStarted(out);
        const toolCallId = readStr(decoded, 'toolCallId');
        if (!toolCallId) {
          return fail('Vercel tool-output-error chunk requires "toolCallId".');
        }
        out.push({
          type: EventType.TOOL_CALL_RESULT,
          messageId: `${toolCallId}_error`,
          toolCallId,
          content: readStr(decoded, 'errorText') ?? 'Tool execution failed.',
          isError: true,
        });
        return out;
      }

      case 'source-url':
      case 'source-document': {
        ensureStarted(out);
        out.push({
          type: EventType.CUSTOM,
          name: 'hopeui.citation',
          value: decoded,
        });
        return out;
      }

      case 'finish': {
        ensureStarted(out);
        const metadata = isRecord(decoded.messageMetadata) ? decoded.messageMetadata : undefined;
        const usage = resolveUsage(decoded.usage ?? metadata?.usage, provider, model);
        out.push({
          type: EventType.RUN_FINISHED,
          threadId: input.threadId,
          runId: input.runId,
          ...(usage ? { usage } : {}),
          ...(pendingInterrupts.length > 0
            ? { outcome: { type: 'interrupt', interrupts: [...pendingInterrupts] } }
            : { outcome: { type: 'success' } }),
        });
        return out;
      }

      case 'abort': {
        ensureStarted(out);
        out.push({
          type: EventType.RUN_FINISHED,
          threadId: input.threadId,
          runId: input.runId,
          outcome: { type: 'cancelled' },
        });
        return out;
      }

      case 'error': {
        ensureStarted(out);
        out.push({
          type: EventType.RUN_ERROR,
          message:
            readStr(decoded, 'errorText') ?? readStr(decoded, 'message') ?? 'Vercel stream error.',
        });
        return out;
      }

      default: {
        if (chunkType.startsWith('data-')) {
          ensureStarted(out);
          out.push({
            type: EventType.CUSTOM,
            name: chunkType,
            value: decoded.data ?? decoded,
          });
          return out;
        }
        return [];
      }
    }
  };

  return {
    parseFrame,
    getAdapterFailure: () => adapterFailure,
  };
}

async function* streamLegacyDataStream(
  response: Response,
  input: AiRunInput,
  signal: AbortSignal,
  maxBufferSize: number,
  provider?: string,
  model?: string,
  onError?: (error: HopeUIError) => void,
): AsyncGenerator<AgUiEvent> {
  if (!response.body) {
    throw new HopeUIError(
      'HUI-AI-STREAM-002',
      'Vercel stream response did not include a readable body.',
    );
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  const encoder = new TextEncoder();
  let buffer = '';
  let started = false;
  let textOpen = false;
  let reasoningOpen = false;
  let textId = `${input.runId}_msg`;
  const reasoningId = `${input.runId}_rsn`;
  const startedToolCallIds = new Set<string>();
  const streamedToolArgs = new Set<string>();

  const handleAbort = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', handleAbort, { once: true });

  const parseLine = (line: string): AgUiEvent[] => {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      return [];
    }
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) {
      const err = new HopeUIError(
        'HUI-AI-ADAPTER-001',
        `Invalid Vercel Data Stream frame: expected "<prefix>:<json>".`,
      );
      onError?.(err);
      throw err;
    }
    const prefix = trimmed.slice(0, colonIdx);
    const rawJson = trimmed.slice(colonIdx + 1);
    let payload: unknown;
    try {
      payload = JSON.parse(rawJson);
    } catch (cause) {
      const err = new HopeUIError(
        'HUI-AI-ADAPTER-001',
        `Malformed JSON payload in Vercel Data Stream "${prefix}:" frame.`,
        { cause },
      );
      onError?.(err);
      throw err;
    }

    const out: AgUiEvent[] = [];
    if (!started) {
      started = true;
      out.push({ type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId });
    }

    switch (prefix) {
      case '0': {
        if (typeof payload !== 'string') {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "0:" frame must contain a JSON string.',
          );
          onError?.(err);
          throw err;
        }
        if (!textOpen) {
          textOpen = true;
          out.push({ type: EventType.TEXT_MESSAGE_START, messageId: textId, role: 'assistant' });
        }
        out.push({ type: EventType.TEXT_MESSAGE_CONTENT, messageId: textId, delta: payload });
        return out;
      }

      case 'g': {
        if (typeof payload !== 'string') {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "g:" frame must contain a JSON string.',
          );
          onError?.(err);
          throw err;
        }
        if (!reasoningOpen) {
          reasoningOpen = true;
          out.push({ type: EventType.REASONING_START, messageId: reasoningId });
          out.push({
            type: EventType.REASONING_MESSAGE_START,
            messageId: reasoningId,
            role: 'reasoning',
          });
        }
        out.push({
          type: EventType.REASONING_MESSAGE_CONTENT,
          messageId: reasoningId,
          delta: payload,
        });
        return out;
      }

      case 'f': {
        if (isRecord(payload)) {
          const nextMsgId = readStr(payload, 'messageId');
          if (nextMsgId && !textOpen) {
            textId = nextMsgId;
          }
        }
        out.push({ type: EventType.STEP_STARTED, stepName: 'step' });
        return out;
      }

      case '2': {
        out.push({
          type: EventType.CUSTOM,
          name: 'vercel.data',
          value: payload,
        });
        return out;
      }

      case '8': {
        out.push({
          type: EventType.CUSTOM,
          name: 'vercel.message-annotations',
          value: payload,
        });
        return out;
      }

      case 'b': {
        if (!isRecord(payload)) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "b:" frame must contain a JSON object.',
          );
          onError?.(err);
          throw err;
        }
        const toolCallId = readStr(payload, 'toolCallId');
        const toolName = readStr(payload, 'toolName');
        if (!toolCallId || !toolName) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "b:" frame requires "toolCallId" and "toolName".',
          );
          onError?.(err);
          throw err;
        }
        startedToolCallIds.add(toolCallId);
        out.push({
          type: EventType.TOOL_CALL_START,
          toolCallId,
          toolCallName: toolName,
          ...(textOpen ? { parentMessageId: textId } : {}),
        });
        return out;
      }

      case 'c': {
        if (!isRecord(payload)) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "c:" frame must contain a JSON object.',
          );
          onError?.(err);
          throw err;
        }
        const toolCallId = readStr(payload, 'toolCallId');
        const argsDelta = readStr(payload, 'argsTextDelta');
        if (!toolCallId || argsDelta === undefined) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "c:" frame requires "toolCallId" and "argsTextDelta".',
          );
          onError?.(err);
          throw err;
        }
        streamedToolArgs.add(toolCallId);
        out.push({
          type: EventType.TOOL_CALL_ARGS,
          toolCallId,
          delta: argsDelta,
        });
        return out;
      }

      case 'h': {
        out.push({
          type: EventType.CUSTOM,
          name: 'hopeui.citation',
          value: payload,
        });
        return out;
      }

      case 'i': {
        if (!isRecord(payload) || typeof payload.data !== 'string') {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "i:" frame requires a string "data" field.',
          );
          onError?.(err);
          throw err;
        }
        out.push({
          type: EventType.REASONING_ENCRYPTED_VALUE,
          subtype: 'message',
          entityId: reasoningId,
          encryptedValue: payload.data,
        });
        return out;
      }

      case 'j': {
        out.push({
          type: EventType.CUSTOM,
          name: 'vercel.reasoning-signature',
          value: payload,
        });
        return out;
      }

      case 'k': {
        out.push({
          type: EventType.CUSTOM,
          name: 'vercel.file',
          value: payload,
        });
        return out;
      }

      case '9': {
        if (!isRecord(payload)) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "9:" frame must contain a JSON object.',
          );
          onError?.(err);
          throw err;
        }
        const toolCallId = readStr(payload, 'toolCallId');
        const toolName = readStr(payload, 'toolName');
        if (!toolCallId || !toolName) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "9:" frame requires "toolCallId" and "toolName".',
          );
          onError?.(err);
          throw err;
        }
        if (!startedToolCallIds.has(toolCallId)) {
          startedToolCallIds.add(toolCallId);
          out.push({
            type: EventType.TOOL_CALL_START,
            toolCallId,
            toolCallName: toolName,
            ...(textOpen ? { parentMessageId: textId } : {}),
          });
        }
        if (!streamedToolArgs.has(toolCallId) && payload.args !== undefined) {
          out.push({
            type: EventType.TOOL_CALL_ARGS,
            toolCallId,
            delta: typeof payload.args === 'string' ? payload.args : JSON.stringify(payload.args),
          });
        }
        out.push({ type: EventType.TOOL_CALL_END, toolCallId });
        return out;
      }

      case 'a': {
        if (!isRecord(payload)) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "a:" frame must contain a JSON object.',
          );
          onError?.(err);
          throw err;
        }
        const toolCallId = readStr(payload, 'toolCallId');
        if (!toolCallId) {
          const err = new HopeUIError(
            'HUI-AI-ADAPTER-001',
            'Vercel Data Stream "a:" frame requires "toolCallId".',
          );
          onError?.(err);
          throw err;
        }
        out.push({
          type: EventType.TOOL_CALL_RESULT,
          messageId: `${toolCallId}_result`,
          toolCallId,
          content:
            typeof payload.result === 'string'
              ? payload.result
              : JSON.stringify(payload.result ?? ''),
        });
        return out;
      }

      case 'e': {
        if (reasoningOpen) {
          reasoningOpen = false;
          out.push({ type: EventType.REASONING_MESSAGE_END, messageId: reasoningId });
          out.push({ type: EventType.REASONING_END, messageId: reasoningId });
        }
        out.push({ type: EventType.STEP_FINISHED, stepName: 'step' });
        return out;
      }

      case 'd': {
        if (reasoningOpen) {
          reasoningOpen = false;
          out.push({ type: EventType.REASONING_MESSAGE_END, messageId: reasoningId });
          out.push({ type: EventType.REASONING_END, messageId: reasoningId });
        }
        if (textOpen) {
          textOpen = false;
          out.push({ type: EventType.TEXT_MESSAGE_END, messageId: textId });
        }
        const usage = isRecord(payload) ? resolveUsage(payload.usage, provider, model) : undefined;
        out.push({
          type: EventType.RUN_FINISHED,
          threadId: input.threadId,
          runId: input.runId,
          ...(usage ? { usage } : {}),
        });
        return out;
      }

      case '3': {
        const message = typeof payload === 'string' ? payload : 'Vercel Data Stream error.';
        out.push({ type: EventType.RUN_ERROR, message });
        return out;
      }

      default: {
        const err = new HopeUIError(
          'HUI-AI-ADAPTER-001',
          `Unsupported Vercel Data Stream prefix "${prefix}:".`,
        );
        onError?.(err);
        throw err;
      }
    }
  };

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
        buffer += decoder.decode();
        if (buffer.trim().length > 0) {
          if (encoder.encode(buffer).byteLength > maxBufferSize) {
            const overflow = new HopeUIError(
              'HUI-AI-STREAM-003',
              `Vercel Data Stream line buffer exceeded ${maxBufferSize} bytes.`,
              { maxBufferSize },
            );
            onError?.(overflow);
            throw overflow;
          }
          for (const ev of parseLine(buffer)) {
            yield ev;
          }
        }
        return;
      }
      buffer += decoder.decode(value, { stream: true });
      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx >= 0) {
        const line = buffer.slice(0, newlineIdx);
        buffer = buffer.slice(newlineIdx + 1);
        if (encoder.encode(line).byteLength > maxBufferSize) {
          const overflow = new HopeUIError(
            'HUI-AI-STREAM-003',
            `Vercel Data Stream line buffer exceeded ${maxBufferSize} bytes.`,
            { maxBufferSize },
          );
          onError?.(overflow);
          throw overflow;
        }
        for (const ev of parseLine(line)) {
          yield ev;
        }
        newlineIdx = buffer.indexOf('\n');
      }
      if (encoder.encode(buffer).byteLength > maxBufferSize) {
        const overflow = new HopeUIError(
          'HUI-AI-STREAM-003',
          `Vercel Data Stream line buffer exceeded ${maxBufferSize} bytes.`,
          { maxBufferSize },
        );
        onError?.(overflow);
        throw overflow;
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

function detectVercelFormat(
  response: Response,
  requested: VercelAiStreamFormat,
): 'ui-message-stream' | 'data-stream' {
  if (requested === 'ui-message-stream' || requested === 'data-stream') {
    return requested;
  }
  const uiHeader = response.headers.get('x-vercel-ai-ui-message-stream');
  if (uiHeader && uiHeader.toLowerCase().includes('v1')) {
    return 'ui-message-stream';
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.toLowerCase().includes('text/event-stream')) {
    return 'ui-message-stream';
  }
  const dataHeader = response.headers.get('x-vercel-ai-data-stream');
  if (dataHeader) {
    return 'data-stream';
  }
  return 'data-stream';
}

/**
 * Creates a zero-extra-dependency {@link AiTransport} for Vercel AI SDK streaming endpoints.
 * Supports both UI Message Stream v1 SSE (`x-vercel-ai-ui-message-stream: v1`) and legacy
 * line-prefixed Data Stream (`0:`/`2:`/`3:`/`8:`/`9:`/`a:`/`b:`/`c:`/`d:`/`e:`/`f:`/`g:`/`h:`/`i:`/`j:`/`k:`)
 * with automatic format detection.
 */
export function createVercelAiStreamTransport(
  options: VercelAiStreamTransportOptions,
): AiTransport {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const credentials = options.credentials ?? 'same-origin';
  const format = options.format ?? 'auto';
  const maxBufferSize = options.maxBufferSize ?? DEFAULT_MAX_BUFFER_SIZE;

  const transport: AiTransport = {
    protocol: 'vercel',
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      const headers = await resolveRequestHeaders(options.headers);
      if (!headers.has('Content-Type') && !options.encodeBody) {
        headers.set('Content-Type', 'application/json');
      }
      if (!headers.has('Accept')) {
        headers.set('Accept', 'text/event-stream, text/plain');
      }
      const response = await fetchImpl(options.url, {
        method: 'POST',
        headers,
        body: options.encodeBody
          ? options.encodeBody(input)
          : JSON.stringify({
              id: input.threadId,
              messages: input.messages,
              ...(input.state !== undefined ? { state: input.state } : {}),
            }),
        credentials,
        signal,
      });

      if (!response.ok) {
        throw new HopeUIError(
          'HUI-AI-STREAM-002',
          `HTTP ${response.status} ${response.statusText || 'Error'} while opening Vercel stream.`,
          { status: response.status, statusText: response.statusText },
        );
      }

      const detected = detectVercelFormat(response, format);
      if (detected === 'ui-message-stream') {
        const { parseFrame, getAdapterFailure } = createUiMessageStreamMapper(
          input,
          options.provider,
          options.model,
        );
        try {
          for await (const ev of streamSseResponse({
            response,
            signal,
            maxBufferSize,
            onError: options.onError,
            parseFrame,
          })) {
            const failure = getAdapterFailure();
            if (failure) {
              throw failure;
            }
            yield ev;
          }
          const failure = getAdapterFailure();
          if (failure) {
            throw failure;
          }
        } catch (err) {
          const failure = getAdapterFailure();
          if (failure) {
            throw failure;
          }
          if (isHopeUIError(err)) {
            throw err;
          }
          throw err;
        }
        return;
      }

      yield* streamLegacyDataStream(
        response,
        input,
        signal,
        maxBufferSize,
        options.provider,
        options.model,
        options.onError,
      );
    },
  };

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

  return transport;
}
