// SPDX-License-Identifier: MIT

import type { BaseEvent, Message, RunAgentInput } from '@ag-ui/core';

/** Input payload sent to an AI agent run, aligned with AG-UI `RunAgentInput`. */
export type AiRunInput = RunAgentInput;

/** Streaming protocol event emitted by an {@link AiTransport}. */
export type AgUiEvent = BaseEvent & { type: string };

/** Supported transport protocol identifiers for `@hopeui/ai`. */
export type AiTransportProtocol = 'ag-ui' | 'post-sse' | 'websocket' | 'openai' | 'vercel';

/** Reconnection metadata passed to {@link AiTransport.reconnect}. */
export interface AiReconnectContext {
  threadId: string;
  runId: string;
  lastEventId?: string;
}

/** Snapshot payload returned by {@link AiTransport.fetchSnapshot} for polling or reconciliation. */
export interface AiSnapshotResult {
  messages: Message[];
  state?: unknown;
  finished: boolean;
}

/** Protocol-agnostic streaming transport contract consumed by the AI thread runtime. */
export interface AiTransport {
  readonly protocol: AiTransportProtocol;
  run(input: AiRunInput, signal: AbortSignal): AsyncIterable<AgUiEvent>;
  reconnect?(ctx: AiReconnectContext, signal: AbortSignal): AsyncIterable<AgUiEvent>;
  fetchSnapshot?(threadId: string, signal: AbortSignal): Promise<AiSnapshotResult>;
}

/**
 * Eight connection lifecycle states reported by {@link withResilience}:
 * `idle`, `connecting`, `streaming`, `refreshing`, `reconnecting`, `polling`, `cancelled`, and `error`.
 */
export type ResilienceStatus =
  | 'idle'
  | 'connecting'
  | 'streaming'
  | 'refreshing'
  | 'reconnecting'
  | 'polling'
  | 'cancelled'
  | 'error';

/** Configuration options for {@link withResilience}. */
export interface ResilienceOptions {
  initialDelayMs?: number;
  maxDelayMs?: number;
  jitter?: number;
  maxAttempts?: number;
  snapshotIntervalMs?: number;
  snapshotMaxDurationMs?: number;
  onUnauthorized?: () => Promise<boolean>;
  onStatusChange?: (status: ResilienceStatus) => void;
  random?: () => number;
}

/** Parsed Server-Sent Event frame passed to custom `post-sse` mappers. */
export interface SseEventPayload {
  event?: string;
  id?: string;
  data: string;
}

/** Host-to-sandbox JSON-RPC 2.0 theme context notification for MCP Apps widgets. */
export interface McpHostContextNotification {
  jsonrpc: '2.0';
  method: 'ui/notifications/host-context-changed';
  params: {
    theme: 'dark' | 'light';
    density: 'compact' | 'default' | 'comfortable';
    /** Backward-compatible flat HopeUI CSS custom properties. */
    variables: Record<string, string>;
    /** Official MCP Apps (protocolVersion: '2026-01-26') standard style variables. */
    styles: {
      variables: Record<string, string>;
    };
  };
}
