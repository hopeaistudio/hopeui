// SPDX-License-Identifier: MIT

import { EventType, type TokenUsage } from '@ag-ui/core';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import {
  getTransportLastEventId,
  getTransportRetryMs,
  setTransportLastEventIdGetter,
  setTransportRetryMsGetter,
} from './internal.js';
import { createPostSseTransport } from './post-sse.js';
import type {
  AgUiEvent,
  AiReconnectContext,
  AiRunInput,
  AiTransport,
  SseEventPayload,
} from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStr(record: Record<string, unknown>, key: string): string | undefined {
  const val = record[key];
  return typeof val === 'string' ? val : undefined;
}

function readFiniteNum(record: Record<string, unknown>, key: string): number | undefined {
  const val = record[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
}

function mapOpenAiUsage(
  rawUsage: unknown,
  provider?: string,
  model?: string,
): TokenUsage[] | undefined {
  if (!isRecord(rawUsage)) {
    return undefined;
  }
  const inputTokens = readFiniteNum(rawUsage, 'input_tokens');
  const outputTokens = readFiniteNum(rawUsage, 'output_tokens');
  const totalTokens = readFiniteNum(rawUsage, 'total_tokens');
  const inputDetails = isRecord(rawUsage.input_tokens_details)
    ? rawUsage.input_tokens_details
    : undefined;
  const outputDetails = isRecord(rawUsage.output_tokens_details)
    ? rawUsage.output_tokens_details
    : undefined;
  const cachedInputTokens = inputDetails ? readFiniteNum(inputDetails, 'cached_tokens') : undefined;
  const reasoningTokens = outputDetails
    ? readFiniteNum(outputDetails, 'reasoning_tokens')
    : undefined;
  if (
    inputTokens === undefined &&
    outputTokens === undefined &&
    totalTokens === undefined &&
    cachedInputTokens === undefined &&
    reasoningTokens === undefined
  ) {
    return undefined;
  }
  return [
    {
      ...(provider ? { provider } : {}),
      ...(model ? { model } : {}),
      ...(inputTokens !== undefined ? { inputTokens } : {}),
      ...(outputTokens !== undefined ? { outputTokens } : {}),
      ...(totalTokens !== undefined ? { totalTokens } : {}),
      ...(cachedInputTokens !== undefined ? { cachedInputTokens } : {}),
      ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
    },
  ];
}

function defaultOpenAiEncodeBody(input: AiRunInput, model?: string): BodyInit {
  return JSON.stringify({
    ...(model ? { model } : {}),
    stream: true,
    input: input.messages.map((msg) => ({
      role: msg.role === 'developer' ? 'developer' : msg.role,
      content: 'content' in msg ? msg.content : '',
    })),
    ...(input.tools && input.tools.length > 0 ? { tools: input.tools } : {}),
  });
}

/** Configuration options for {@link createOpenAiResponsesTransport}. */
export interface OpenAiResponsesTransportOptions {
  url: string;
  model?: string;
  provider?: string;
  encodeBody?: (input: AiRunInput) => BodyInit;
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  credentials?: RequestCredentials;
  fetch?: typeof globalThis.fetch;
  maxBufferSize?: number;
  reconnectUrl?: string | ((ctx: AiReconnectContext) => string);
  reconnectMethod?: 'GET' | 'POST';
  snapshotUrl?: string | ((threadId: string) => string);
  onError?: (error: HopeUIError) => void;
}

/**
 * Creates a zero-extra-dependency streaming {@link AiTransport} that speaks the OpenAI
 * Responses API Server-Sent Events protocol and normalizes events into AG-UI events.
 * Reuses {@link createPostSseTransport} under the hood and throws `HUI-AI-ADAPTER-001`
 * when encountering malformed or incompatible OpenAI Responses payloads.
 */
export function createOpenAiResponsesTransport(
  options: OpenAiResponsesTransportOptions,
): AiTransport {
  const provider = options.provider ?? 'openai';

  const buildMapper = (threadId: string, fallbackRunId: string) => {
    let activeRunId = fallbackRunId;
    let activeTextId: string | undefined;
    let activeReasoningId: string | undefined;
    let activeToolCallId: string | undefined;
    const itemToToolCallId = new Map<string, string>();
    let adapterFailure: HopeUIError | null = null;

    const failAdapter = (message: string, details?: Record<string, unknown>): never => {
      const err = new HopeUIError('HUI-AI-ADAPTER-001', message, details);
      adapterFailure = err;
      throw err;
    };

    const mapEvent = (sse: SseEventPayload): AgUiEvent | AgUiEvent[] | null => {
      const trimmed = sse.data.trim();
      if (trimmed.length === 0 || trimmed === '[DONE]') {
        return null;
      }
      let decoded: unknown;
      try {
        decoded = JSON.parse(trimmed);
      } catch (err) {
        return failAdapter('Malformed JSON payload in OpenAI Responses SSE stream.', {
          cause: err,
        });
      }
      if (!isRecord(decoded)) {
        return failAdapter('OpenAI Responses SSE payload must be a JSON object.');
      }
      const eventType = readStr(decoded, 'type') ?? sse.event;
      if (!eventType) {
        return failAdapter('OpenAI Responses SSE payload is missing a string "type" field.');
      }

      switch (eventType) {
        case 'response.created': {
          const responseObj = isRecord(decoded.response) ? decoded.response : undefined;
          activeRunId = (responseObj && readStr(responseObj, 'id')) ?? fallbackRunId;
          return {
            type: EventType.RUN_STARTED,
            threadId,
            runId: activeRunId,
          };
        }

        case 'response.output_item.added': {
          const item = decoded.item;
          if (!isRecord(item)) {
            return failAdapter(
              'OpenAI response.output_item.added payload requires an "item" object.',
            );
          }
          const itemType = readStr(item, 'type');
          const itemId = readStr(item, 'id');
          if (!itemType || !itemId) {
            return failAdapter('OpenAI output item must include string "type" and "id" fields.');
          }
          if (itemType === 'message') {
            activeTextId = itemId;
            return {
              type: EventType.TEXT_MESSAGE_START,
              messageId: itemId,
              role: readStr(item, 'role') ?? 'assistant',
            };
          }
          if (itemType === 'reasoning') {
            activeReasoningId = itemId;
            return [
              { type: EventType.REASONING_START, messageId: itemId },
              { type: EventType.REASONING_MESSAGE_START, messageId: itemId, role: 'reasoning' },
            ];
          }
          if (itemType === 'function_call') {
            const callId = readStr(item, 'call_id') ?? itemId;
            itemToToolCallId.set(itemId, callId);
            activeToolCallId = callId;
            return {
              type: EventType.TOOL_CALL_START,
              toolCallId: callId,
              toolCallName: readStr(item, 'name') ?? '',
              ...(activeTextId ? { parentMessageId: activeTextId } : {}),
            };
          }
          return null;
        }

        case 'response.output_text.delta': {
          const delta = readStr(decoded, 'delta');
          if (delta === undefined) {
            return failAdapter('OpenAI response.output_text.delta requires a string "delta".');
          }
          const messageId = readStr(decoded, 'item_id') ?? activeTextId ?? `${activeRunId}_msg`;
          activeTextId = messageId;
          return {
            type: EventType.TEXT_MESSAGE_CONTENT,
            messageId,
            delta,
          };
        }

        case 'response.output_text.done': {
          const messageId = readStr(decoded, 'item_id') ?? activeTextId;
          if (!messageId) {
            return null;
          }
          return {
            type: EventType.TEXT_MESSAGE_END,
            messageId,
          };
        }

        case 'response.reasoning_summary_text.delta':
        case 'response.reasoning_text.delta': {
          const delta = readStr(decoded, 'delta');
          if (delta === undefined) {
            return failAdapter(`OpenAI ${eventType} requires a string "delta".`);
          }
          const messageId =
            readStr(decoded, 'item_id') ?? activeReasoningId ?? `${activeRunId}_rsn`;
          activeReasoningId = messageId;
          return {
            type: EventType.REASONING_MESSAGE_CONTENT,
            messageId,
            delta,
          };
        }

        case 'response.reasoning_summary_text.done':
        case 'response.reasoning_text.done': {
          const messageId = readStr(decoded, 'item_id') ?? activeReasoningId;
          if (!messageId) {
            return null;
          }
          return [
            { type: EventType.REASONING_MESSAGE_END, messageId },
            { type: EventType.REASONING_END, messageId },
          ];
        }

        case 'response.function_call_arguments.delta': {
          const delta = readStr(decoded, 'delta');
          if (delta === undefined) {
            return failAdapter(
              'OpenAI response.function_call_arguments.delta requires a string "delta".',
            );
          }
          const rawItemId = readStr(decoded, 'item_id');
          const toolCallId =
            readStr(decoded, 'call_id') ??
            (rawItemId ? (itemToToolCallId.get(rawItemId) ?? rawItemId) : undefined) ??
            activeToolCallId;
          if (!toolCallId) {
            return failAdapter(
              'OpenAI response.function_call_arguments.delta missing active tool call id.',
            );
          }
          return {
            type: EventType.TOOL_CALL_ARGS,
            toolCallId,
            delta,
          };
        }

        case 'response.function_call_arguments.done': {
          const rawItemId = readStr(decoded, 'item_id');
          const toolCallId =
            readStr(decoded, 'call_id') ??
            (rawItemId ? (itemToToolCallId.get(rawItemId) ?? rawItemId) : undefined) ??
            activeToolCallId;
          if (!toolCallId) {
            return null;
          }
          return {
            type: EventType.TOOL_CALL_END,
            toolCallId,
          };
        }

        case 'response.output_text.annotation.added': {
          return {
            type: EventType.CUSTOM,
            name: 'hopeui.citation',
            value: {
              itemId: readStr(decoded, 'item_id'),
              contentIndex: readFiniteNum(decoded, 'content_index'),
              annotationIndex: readFiniteNum(decoded, 'annotation_index'),
              annotation: decoded.annotation,
            },
          };
        }

        case 'response.completed': {
          const responseObj = isRecord(decoded.response) ? decoded.response : undefined;
          const modelName = (responseObj && readStr(responseObj, 'model')) ?? options.model;
          const usage = responseObj
            ? mapOpenAiUsage(responseObj.usage, provider, modelName)
            : undefined;
          const runId = (responseObj && readStr(responseObj, 'id')) ?? activeRunId;
          return {
            type: EventType.RUN_FINISHED,
            threadId,
            runId,
            ...(usage ? { usage } : {}),
            ...(responseObj && responseObj.output !== undefined
              ? { result: responseObj.output }
              : {}),
          };
        }

        case 'response.failed':
        case 'response.incomplete':
        case 'error': {
          const responseObj = isRecord(decoded.response) ? decoded.response : undefined;
          const errObj =
            (isRecord(decoded.error) ? decoded.error : undefined) ??
            (responseObj && isRecord(responseObj.error) ? responseObj.error : undefined);
          const incompleteDetails =
            responseObj && isRecord(responseObj.incomplete_details)
              ? responseObj.incomplete_details
              : undefined;
          const message =
            (errObj && readStr(errObj, 'message')) ??
            readStr(decoded, 'message') ??
            (incompleteDetails && readStr(incompleteDetails, 'reason')) ??
            `OpenAI response ended with ${eventType}.`;
          const code = (errObj && readStr(errObj, 'code')) ?? readStr(decoded, 'code');
          return {
            type: EventType.RUN_ERROR,
            message,
            ...(code ? { code } : {}),
          };
        }

        default:
          return null;
      }
    };

    return {
      mapEvent,
      getAdapterFailure: () => adapterFailure,
    };
  };

  const baseEncodeBody =
    options.encodeBody ?? ((input: AiRunInput) => defaultOpenAiEncodeBody(input, options.model));

  interface RunSseMeta {
    lastEventId?: string;
    retryMs?: number;
    activeTransport?: AiTransport;
  }
  const runMetaMap = new Map<string, RunSseMeta>();
  const MAX_RUN_META_ENTRIES = 100;
  const metaKey = (threadId?: string, runId?: string) => `${threadId ?? ''}\0${runId ?? ''}`;
  const bindRunMeta = (
    threadId: string,
    runId: string,
    sseTransport: AiTransport,
  ): { key: string; meta: RunSseMeta } => {
    const key = metaKey(threadId, runId);
    const meta = runMetaMap.get(key) ?? {};
    meta.activeTransport = sseTransport;
    runMetaMap.delete(key);
    runMetaMap.set(key, meta);
    if (runMetaMap.size > MAX_RUN_META_ENTRIES) {
      const oldest = runMetaMap.keys().next().value;
      if (oldest !== undefined) {
        runMetaMap.delete(oldest);
      }
    }
    return { key, meta };
  };
  const captureRunMeta = (
    meta: RunSseMeta,
    sseTransport: AiTransport,
    threadId: string,
    runId: string,
  ) => {
    const lastId = getTransportLastEventId(sseTransport, threadId, runId);
    if (lastId !== undefined) {
      meta.lastEventId = lastId;
    }
    const retryMs = getTransportRetryMs(sseTransport, threadId, runId);
    if (retryMs !== undefined) {
      meta.retryMs = retryMs;
    }
  };

  const transport: AiTransport = {
    protocol: 'openai',
    async *run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent> {
      const { mapEvent, getAdapterFailure } = buildMapper(input.threadId, input.runId);
      const sseTransport = createPostSseTransport({
        url: options.url,
        mapEvent,
        encodeBody: baseEncodeBody,
        headers: options.headers,
        credentials: options.credentials,
        fetch: options.fetch,
        validate: false,
        maxBufferSize: options.maxBufferSize,
        onError: options.onError,
      });
      const { meta } = bindRunMeta(input.threadId, input.runId, sseTransport);
      try {
        for await (const ev of sseTransport.run(input, signal)) {
          captureRunMeta(meta, sseTransport, input.threadId, input.runId);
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
      } finally {
        captureRunMeta(meta, sseTransport, input.threadId, input.runId);
      }
    },
  };

  if (options.reconnectUrl !== undefined) {
    transport.reconnect = async function* (
      ctx: AiReconnectContext,
      signal: AbortSignal,
    ): AsyncIterable<AgUiEvent> {
      const { mapEvent, getAdapterFailure } = buildMapper(ctx.threadId, ctx.runId);
      const sseTransport = createPostSseTransport({
        url: options.url,
        mapEvent,
        encodeBody: baseEncodeBody,
        headers: options.headers,
        credentials: options.credentials,
        fetch: options.fetch,
        validate: false,
        maxBufferSize: options.maxBufferSize,
        reconnectUrl: options.reconnectUrl,
        reconnectMethod: options.reconnectMethod,
        onError: options.onError,
      });
      if (!sseTransport.reconnect) {
        return;
      }
      const { meta } = bindRunMeta(ctx.threadId, ctx.runId, sseTransport);
      try {
        for await (const ev of sseTransport.reconnect(ctx, signal)) {
          captureRunMeta(meta, sseTransport, ctx.threadId, ctx.runId);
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
      } finally {
        captureRunMeta(meta, sseTransport, ctx.threadId, ctx.runId);
      }
    };
  }

  setTransportLastEventIdGetter(transport, (threadId, runId) => {
    const meta = runMetaMap.get(metaKey(threadId, runId));
    if (!meta) {
      return undefined;
    }
    const live = meta.activeTransport
      ? getTransportLastEventId(meta.activeTransport, threadId, runId)
      : undefined;
    return live ?? meta.lastEventId;
  });

  setTransportRetryMsGetter(transport, (threadId, runId) => {
    const meta = runMetaMap.get(metaKey(threadId, runId));
    if (!meta) {
      return undefined;
    }
    const live = meta.activeTransport
      ? getTransportRetryMs(meta.activeTransport, threadId, runId)
      : undefined;
    return live ?? meta.retryMs;
  });

  if (options.snapshotUrl !== undefined) {
    const snapshotTransport = createPostSseTransport({
      url: options.url,
      mapEvent: () => null,
      headers: options.headers,
      credentials: options.credentials,
      fetch: options.fetch,
      snapshotUrl: options.snapshotUrl,
    });
    transport.fetchSnapshot = snapshotTransport.fetchSnapshot;
  }

  return transport;
}
