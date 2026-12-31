// SPDX-License-Identifier: MIT
'use client';

export {
  createAgUiHttpTransport,
  createPostSseTransport,
  createWebSocketTransport,
  withResilience,
} from './transport/index.js';
export type {
  AgUiEvent,
  AgUiHttpTransportOptions,
  AiReconnectContext,
  AiRunInput,
  AiSnapshotResult,
  AiTransport,
  AiTransportProtocol,
  McpHostContextNotification,
  PostSseTransportOptions,
  ResilienceOptions,
  ResilienceStatus,
  SseEventPayload,
  WebSocketLike,
  WebSocketTransportOptions,
} from './transport/index.js';

export { createAiThreadStore, useAiThread } from './runtime/index.js';
export type {
  AiInterruptDecision,
  AiMessage,
  AiMessageRole,
  AiReasoningState,
  AiSendOptions,
  AiThreadError,
  AiThreadState,
  AiThreadStatus,
  AiThreadStore,
  AiThreadStoreOptions,
  AiToolCallState,
  AiToolCallStatus,
  UseAiThreadResult,
} from './runtime/index.js';

export { CodeBlock, SUPPORTED_CODE_LANGUAGES, resolveCodeLanguage } from './code/code-block.js';
export type { CodeBlockProps, SupportedCodeLanguage } from './code/code-block.js';

export {
  HOPE_KATEX_OPTIONS,
  StreamingMarkdown,
  assertSanitizedMarkdown,
  hopeSanitizeSchema,
} from './markdown/streaming-markdown.js';
export type { MathPluginPair, StreamingMarkdownProps } from './markdown/streaming-markdown.js';

export { ThoughtChain } from './components/thought-chain.js';
export type { ThoughtChainProps } from './components/thought-chain.js';

export { MessageBubble } from './components/message-bubble.js';
export type { MessageBubbleProps } from './components/message-bubble.js';

export { PromptComposer } from './components/prompt-composer.js';
export type { PromptComposerProps } from './components/prompt-composer.js';

export { ChatThread } from './components/chat-thread.js';
export type { ChatThreadProps } from './components/chat-thread.js';
