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

export { createOpenAiResponsesTransport } from './transport/openai-responses.js';
export type { OpenAiResponsesTransportOptions } from './transport/openai-responses.js';

export { createVercelAiStreamTransport } from './transport/vercel-ai-stream.js';
export type {
  VercelAiStreamFormat,
  VercelAiStreamTransportOptions,
} from './transport/vercel-ai-stream.js';

export type {
  AgUiAgentLike,
  AgUiClientModuleLike,
  AgUiObservableLike,
  AgUiObserverLike,
  AgUiSubscriptionLike,
} from './transport/ag-ui-client-adapter.js';

export { createAiThreadStore, useAiThread } from './runtime/index.js';
export type {
  AiActivityState,
  AiInterruptDecision,
  AiMessage,
  AiMessageRole,
  AiReasoningState,
  AiSendOptions,
  AiStepState,
  AiSubagentState,
  AiSubagentStatus,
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
export type {
  LoadMermaidRendererOptions,
  MermaidRenderResult,
  MermaidRenderer,
} from './markdown/mermaid.js';
export type { ParseSvgOptions } from './markdown/svg-to-react.js';

export { ThoughtChain } from './components/thought-chain.js';
export type { ThoughtChainProps } from './components/thought-chain.js';

export { MessageBubble } from './components/message-bubble.js';
export type { MessageBubbleProps } from './components/message-bubble.js';

export { PromptComposer } from './components/prompt-composer.js';
export type { PromptComposerProps } from './components/prompt-composer.js';

export { ChatThread } from './components/chat-thread.js';
export type { ChatThreadProps } from './components/chat-thread.js';

export { ThreadList } from './components/thread-list.js';
export type { ThreadListItem, ThreadListProps } from './components/thread-list.js';

export { ToolCallCard } from './components/tool-call-card.js';
export type { ToolCallApprovalDecision, ToolCallCardProps } from './components/tool-call-card.js';

export { CitationList, sanitizeCitationUrl } from './components/citation-list.js';
export type { CitationItem, CitationListProps } from './components/citation-list.js';

export { ArtifactPane } from './components/artifact-pane.js';
export type { ArtifactKind, ArtifactPaneProps } from './components/artifact-pane.js';

export { CopilotDrawer } from './components/copilot-drawer.js';
export type { CopilotDrawerProps } from './components/copilot-drawer.js';

export { AgentPlanCards } from './components/agent-plan-cards.js';
export type {
  AgentPlanCardsProps,
  AgentPlanStep,
  AgentPlanStepStatus,
} from './components/agent-plan-cards.js';

export { ExecutionTimeline } from './components/execution-timeline.js';
export type { ExecutionTimelineProps } from './components/execution-timeline.js';

export { MessageOutlineRail } from './components/message-outline-rail.js';
export type { MessageOutlineRailProps } from './components/message-outline-rail.js';

export { TokenUsageMeter } from './components/token-usage-meter.js';
export type { TokenUsageMeterProps } from './components/token-usage-meter.js';

export { WelcomePrompts } from './components/welcome-prompts.js';
export type { WelcomePromptItem, WelcomePromptsProps } from './components/welcome-prompts.js';

export { FeedbackBar } from './components/feedback-bar.js';
export type {
  FeedbackBarProps,
  FeedbackRating,
  FeedbackSubmission,
} from './components/feedback-bar.js';

export { McpAppFrame } from './components/mcp-app-frame.js';
export type { McpAppFrameProps } from './components/mcp-app-frame.js';
export {
  DEFAULT_MCP_SANDBOX,
  MCP_APPS_LEGACY_PROTOCOL_VERSION,
  MCP_APPS_PROTOCOL_VERSION,
  assertSafeMcpSandbox,
  buildMcpHostContextNotification,
  buildMcpInitializeResponse,
  collectHopeMcpHostContext,
  isAllowedMcpOrigin,
} from './mcp/protocol.js';
export { useMcpHostTheme } from './mcp/use-mcp-host-theme.js';
export type { McpWidgetThemeState, UseMcpHostThemeOptions } from './mcp/use-mcp-host-theme.js';
export type { McpAppBridgeModuleLike } from './mcp/mcp-apps.js';
