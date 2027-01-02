# @hopeui/ai

Accessible React 19 AI conversation components, sanitized streaming Markdown, Shiki JS-engine syntax highlighting, and a zero-RxJS AG-UI/SSE/WebSocket streaming runtime.

## Installation

```bash
npm install @hopeui/tokens@^0.3.0 @hopeui/hooks@^0.3.0 @hopeui/ui@^0.3.0 @hopeui/ai@^0.3.0 zod@^4.6.7
```

Optional peer dependencies by subpath:

```bash
# LaTeX math rendering (@hopeui/ai/math + StreamingMarkdown):
npm install remark-math@^6.0.0 rehype-katex@^7.0.1 katex@^0.16.47

# Zero-raw-HTML Mermaid diagrams (@hopeui/ai/mermaid):
npm install mermaid@^13.0.0

# Optional AG-UI official client bridge (@hopeui/ai/ag-ui-client):
npm install @ag-ui/client@^1.0.9

# Optional MCP Apps AppBridge helper (@hopeui/ai/mcp-apps):
npm install @modelcontextprotocol/ext-apps@^2.2.0
```

## Features & Subpath Exports (27 JS Subpaths + `./styles.css`)

- **Transport & Adapters (`@hopeui/ai/transport`, `@hopeui/ai/adapters/openai`, `@hopeui/ai/adapters/vercel`, `@hopeui/ai/ag-ui-client`)**: `createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport`, `withResilience` (8-state controller with single-flight 401 refresh, jittered exponential backoff, and snapshot polling fallback), `createOpenAiResponsesTransport`, `createVercelAiStreamTransport` (UI Message Stream v1 SSE + legacy Data Stream auto-detection), and `loadAgUiClient` / `fromAgUiAgent`.
- **Runtime (`@hopeui/ai/runtime`)**: `createAiThreadStore` and `useAiThread` covering all 31 AG-UI `EventType` values with bounded `messages`, `steps`, `activities`, and `subagents` (parent run isolated from `SUBAGENT_ERROR`), memory-only `REASONING_ENCRYPTED_VALUE` round-trip, `requestAnimationFrame` delta batching, immutable RFC 6902 JSON Patch updates, AG-UI `interrupt` / `resume`, and idempotent `store.dispose()`.
- **Safe Rendering (`@hopeui/ai/markdown`, `@hopeui/ai/math`, `@hopeui/ai/mermaid`, `@hopeui/ai/code-block`)**: `StreamingMarkdown` (`remark-gfm` + strict `rehype-sanitize`), `loadMathPlugins()`, zero-`dangerouslySetInnerHTML` `loadMermaidRenderer()` + `parseSvgToReactElement()` (24-tag SVG allowlist with `CodeBlock` fallback), and Shiki JS-engine 23-language `CodeBlock`.
- **18 Conversation & Agent Components**: `ChatThread`, `MessageBubble`, `PromptComposer`, `ThoughtChain`, `StreamingMarkdown`, `CodeBlock`, `ThreadList`, `ToolCallCard`, `CitationList`, `ArtifactPane`, `CopilotDrawer`, `AgentPlanCards`, `ExecutionTimeline`, `MessageOutlineRail`, `TokenUsageMeter`, `WelcomePrompts`, `FeedbackBar`, and `McpAppFrame` (all exported from root and dedicated subpaths: `StreamingMarkdown` at `@hopeui/ai/markdown`, `McpAppFrame` at `@hopeui/ai/mcp-frame`, and the remaining 16 at matching kebab-case subpaths).
- **MCP Apps `2026-01-26` (`@hopeui/ai/mcp-frame`, `@hopeui/ai/mcp-widget`, `@hopeui/ai/mcp-apps`)**: Sandboxed `<McpAppFrame>` with dual-layer `src`/`allowedOrigins` + `event.source` verification (pair with a host CSP `frame-src` allowlist), `2026-01-26` / `2025-11-21` version negotiation, and dual-format theme synchronization (`styles.variables` + flat `variables`), zero-dependency `useMcpHostTheme()`, and `loadMcpAppBridge()`.

## Browser-Bundler Math Support (`@hopeui/ai/math`)

To enable KaTeX formula rendering in browser bundlers (Vite, Rollup, Webpack, Next.js), install the optional peers, import the KaTeX stylesheet, load the plugin pair via `@hopeui/ai/math`, and pass `mathPlugins` into `ChatThread`, `MessageBubble`, or `StreamingMarkdown`:

```tsx
import 'katex/dist/katex.min.css';
import { ChatThread } from '@hopeui/ai/chat-thread';
import { loadMathPlugins, type MathPluginPair } from '@hopeui/ai/math';
import { useEffect, useState } from 'react';

export function MathChat({ store }) {
  const [mathPlugins, setMathPlugins] = useState<MathPluginPair | null>(null);

  useEffect(() => {
    void loadMathPlugins().then(setMathPlugins);
  }, []);

  return <ChatThread store={store} mathPlugins={mathPlugins} />;
}
```

When `mathPlugins` is omitted in a browser environment without `@hopeui/ai/math`, formulas degrade gracefully to plain text without runtime bare-specifier import errors.

## Store Lifecycle & Snapshot Fallback

Always call `store.dispose()` when tearing down a thread store (for example on route unmount or logout) to release resilience status listeners, abort active runs and snapshot reconciliations, and cancel pending frame flushes:

```ts
import { createAgUiHttpTransport, withResilience } from '@hopeui/ai/transport';
import { createAiThreadStore } from '@hopeui/ai/runtime';

const transport = withResilience(
  createAgUiHttpTransport({
    url: '/api/agent/run',
    reconnectUrl: '/api/agent/reconnect',
    snapshotUrl: (threadId) => `/api/agent/threads/${threadId}/snapshot`,
  }),
  {
    maxAttempts: 5,
    snapshotIntervalMs: 5000,
    snapshotMaxDurationMs: 120000,
  },
);

const store = createAiThreadStore({ transport });
// When reconnect attempts are exhausted, withResilience automatically transitions
// to bounded snapshot polling before surfacing HUI-AI-STREAM-002.

// Clean up when the store is no longer needed:
store.dispose();
```

## Styles & Content Security Policy (CSP)

Import `@hopeui/ai/styles.css` after `@hopeui/tokens/tokens.css`, `@hopeui/tokens/tailwind.css`, and `@hopeui/ui/styles.css`:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
@import '@hopeui/ai/styles.css';
```

- Shiki uses the pure JavaScript RegExp engine (`createJavaScriptRegexEngine`), so your CSP does **not** require `wasm-unsafe-eval`.
- Both Shiki CSS-variable tokens and optional KaTeX markup emit inline `style` attributes. Client-side updates via React CSSOM work under strict `style-src`, while SSR HTML snapshots that include pre-highlighted code or rendered math require `style-src 'unsafe-inline'` or matching style hashes.

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
