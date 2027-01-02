# @hopeui/ai

## 0.3.0

### Minor Changes

- Release v0.3.0 introducing `@hopeui/shell` (enterprise application shells, React Compiler-safe virtualized `ProTable`, optional-peer `@hopeui/shell/form` with React Hook Form + Zod v4, 7 security interaction components, and 10 marketing/docs SSG blocks), completing `@hopeui/ai` (all 31 AG-UI events, 18 conversation/agent components, zero-raw-HTML `@hopeui/ai/mermaid`, OpenAI/Vercel/`@ag-ui/client` adapters, and MCP Apps `2026-01-26` dual-format host/widget theme sync across 27 JS subpaths), expanding `@hopeui/locales` and `HopeMessages` by 165 bilingual keys (244 total across 27 namespaces), and shipping the Fumadocs SSG interactive documentation site (with static client-side search and configurable `HOPEUI_DOCS_BASENAME`) and online 8-theme contrast workbench in `apps/docs`.

### Patch Changes

- Updated dependencies:
  - @hopeui/core@0.3.0
  - @hopeui/tokens@0.3.0
  - @hopeui/hooks@0.3.0
  - @hopeui/ui@0.3.0

## 0.2.0

### Minor Changes

- Introduce `@hopeui/ai` MVP with zero-RxJS AG-UI/SSE/WebSocket streaming transports (including optional WebSocket heartbeat keepalive), 8-state resilience wrapper (`withResilience`), rAF-coalesced bounded external store runtime (`createAiThreadStore` with idempotent `dispose()`), sanitized GFM/KaTeX `StreamingMarkdown` + browser-safe `@hopeui/ai/math` (`loadMathPlugins()`), Shiki JS-engine `CodeBlock`, `ThoughtChain`, `MessageBubble`, `PromptComposer`, and `ChatThread`.

### Patch Changes

- Updated dependencies:
  - @hopeui/tokens@0.2.0
  - @hopeui/ui@0.2.0
  - @hopeui/core@0.2.0
  - @hopeui/hooks@0.2.0
