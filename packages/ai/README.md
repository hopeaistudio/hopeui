# @hopeui/ai

Accessible React 19 AI conversation components, sanitized streaming Markdown, Shiki JS-engine syntax highlighting, and a zero-RxJS AG-UI/SSE/WebSocket streaming runtime.

## Installation

```bash
npm install @hopeui/tokens@^0.2.0 @hopeui/hooks@^0.2.0 @hopeui/ui@^0.2.0 @hopeui/ai@^0.2.0 zod@^4.6.7
```

Optional peer dependencies for LaTeX math rendering inside `StreamingMarkdown`:

```bash
npm install remark-math@^6.0.0 rehype-katex@^7.0.1 katex@^0.16.47
```

## Features & Subpath Exports

- **Transport (`@hopeui/ai/transport`)**: `createAgUiHttpTransport`, `createPostSseTransport`, `createWebSocketTransport` (with optional `heartbeatIntervalMs`, `heartbeatTimeoutMs`, and `heartbeatPayload` keepalive), and `withResilience` (8-state controller: `idle`, `connecting`, `streaming`, `refreshing`, `reconnecting`, `polling`, `cancelled`, `error`; single-flight HTTP 401 refresh, initial connect vs mid-stream reconnect channel selection, jittered exponential backoff with SSE `retry:` floor support, premature EOF recovery, and automatic snapshot polling fallback after reconnect exhaustion).
- **Runtime (`@hopeui/ai/runtime`)**: `createAiThreadStore` and `useAiThread` powered by `useSyncExternalStore`, `requestAnimationFrame` delta batching, bounded memory limits (1000 messages with coupled reasoning/tool-call eviction, 2 MiB per message/reasoning/tool-args/tool-result UTF-8 cap, 200-event ring buffer), incremental JSON tool argument parsing, immutable RFC 6902 JSON Patch state updates, AG-UI human-in-the-loop `interrupt` / `resume`, and idempotent `store.dispose()` cleanup.
- **Safe Rendering (`@hopeui/ai/markdown`, `@hopeui/ai/math`, `@hopeui/ai/code-block`)**: `StreamingMarkdown` (`remark-gfm` + strict `rehype-sanitize` before optional `rehype-katex`), `assertSanitizedMarkdown` security guard (`HUI-AI-XSS-001`), bundler-safe `loadMathPlugins()` from `@hopeui/ai/math`, and `CodeBlock` (Shiki JavaScript RegExp engine with 23 allowlisted languages rendered to React elements via `hast-util-to-jsx-runtime` with zero `dangerouslySetInnerHTML`).
- **Components (`@hopeui/ai/chat-thread`, `@hopeui/ai/message-bubble`, `@hopeui/ai/prompt-composer`, `@hopeui/ai/thought-chain`)**: `ChatThread`, `MessageBubble`, `PromptComposer`, and `ThoughtChain`.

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
