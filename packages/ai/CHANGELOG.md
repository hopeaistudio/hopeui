# @hopeui/ai

## 0.2.0

### Minor Changes

- Introduce `@hopeui/ai` MVP with zero-RxJS AG-UI/SSE/WebSocket streaming transports (including optional WebSocket heartbeat keepalive), 8-state resilience wrapper (`withResilience`), rAF-coalesced bounded external store runtime (`createAiThreadStore` with idempotent `dispose()`), sanitized GFM/KaTeX `StreamingMarkdown` + browser-safe `@hopeui/ai/math` (`loadMathPlugins()`), Shiki JS-engine `CodeBlock`, `ThoughtChain`, `MessageBubble`, `PromptComposer`, and `ChatThread`.

### Patch Changes

- Updated dependencies:
  - @hopeui/tokens@0.2.0
  - @hopeui/ui@0.2.0
  - @hopeui/core@0.2.0
  - @hopeui/hooks@0.2.0
