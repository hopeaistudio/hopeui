# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in any HopeUI package (`@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, `@hopeui/shell`, or `@hopeui/ai`), please report it privately rather than opening a public GitHub issue.

- **Email:** `contact@hopeai.studio`
- **Include:** affected package and version, reproduction steps or proof of concept, potential impact, and any suggested remediation.

We acknowledge valid reports within **48 hours** and aim to provide an initial triage assessment within **5 business days**. Please allow reasonable time to release a fix before publicly disclosing vulnerability details.

## Supported Versions

| Version                      | Supported | Scope                                                                                                             |
| ---------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------- |
| `0.3.x`                      | Yes       | `@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, `@hopeui/shell`, `@hopeui/ai` |
| `< 0.3.0` (`0.1.x`, `0.2.x`) | No        | End of support; upgrade to `0.3.x`                                                                                |

## Supply Chain & Publishing Integrity

- **OIDC Trusted Publishing:** All seven `@hopeui/*` packages are published to npm via GitHub Actions OIDC Trusted Publishing (`id-token: write`) with zero long-lived static npm tokens stored in CI secrets or `.npmrc`.
- **Provenance Flag:** Packages are published with `--provenance=false` because release builds run from an access-controlled engineering repository prior to zero-history public snapshot export.
- **Pre-Publish Verification Gates:** Every release build passes `publint --strict`, `@arethetypeswrong/cli` (`attw --profile esm-only`), `pnpm audit --audit-level=high`, clean dual tarball installation (`no-form` and `with-form`), and automated license and hygiene checks before publishing.

## Network & Data Boundary

- **Zero-Network Core, UI & Shell Packages:** `@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, and `@hopeui/shell` perform zero outbound network requests, zero telemetry, and carry zero embedded credentials. `StepUpAuthDialog` validates action URLs against same-origin policies via `assertSameOriginActionUrl` (`HUI-SHELL-AUTH-001`), and `StepUpAuthDialog` / `OneTimeSecretReveal` keep sensitive inputs memory-only.
- **Explicit Consumer-Configured AI Transports & MCP Sandbox:** `@hopeui/ai` initiates `fetch` (HTTP/SSE) or `WebSocket` connections exclusively to endpoint URLs explicitly passed by the consumer application (defaulting to `credentials: 'same-origin'`), with zero telemetry or third-party phone-home calls. `McpAppFrame` enforces a strict iframe `sandbox` (rejecting combined `allow-scripts` + `allow-same-origin`) and validates `event.source` and `event.origin` against an explicit `allowedOrigins` allowlist (`HUI-AI-MCP-001`), while `ui/initialize` handshake failures/timeouts or missing optional `@modelcontextprotocol/ext-apps` emit `HUI-AI-MCP-002`.
- **Defensive Browser Storage:** Theme, column visibility, `SplitPane`, and `useStorageState` helpers wrap `localStorage`, `sessionStorage`, and `matchMedia` accesses in defensive guards and must only store non-sensitive UI preferences, never authentication secrets or tokens.

## Content Sanitization & Memory Bounds

- **Sanitized Markdown & Hardened Math:** `StreamingMarkdown` enforces `rehype-sanitize` (`hopeSanitizeSchema`) strictly prior to optional `rehype-katex` (`trust: false`, `maxSize: 10`, `maxExpand: 1000`) and applies `react-markdown`'s `defaultUrlTransform` to block unsafe URI schemes. `CitationList` validates citation hrefs via `sanitizeCitationUrl`.
- **Zero-`dangerouslySetInnerHTML` Mermaid & Syntax Highlighting:** `@hopeui/ai/mermaid` locks Mermaid to `securityLevel: 'strict'` and `htmlLabels: false`, parses SVG output via browser `DOMParser`, filters against a 24-tag geometric/text SVG allowlist (stripping `<script>`, `<foreignObject>`, `<iframe>`, `on*`, and `javascript:` with `HUI-AI-XSS-001`), and converts nodes recursively via `React.createElement`. `CodeBlock` renders Shiki HAST output directly to React elements via `hast-util-to-jsx-runtime` using Shiki's pure JavaScript RegExp engine (`createJavaScriptRegexEngine`), with zero `dangerouslySetInnerHTML` and zero WebAssembly execution.
- **Bounded Buffers & Queues:** Runtime state containers enforce hard memory ceilings across `ToastProvider` (`maxToasts`, default `5`), `AiThreadStore` (`maxMessages` default `1000`, `maxMessageBytes` default `2 MiB`, `maxEvents` default `200`, bounded `steps`/`activities`/`subagents`), and SSE/WebSocket frame parsers (`maxBufferSize`, default `1 MiB`).

## Runtime License Policy

Core runtime dependencies across all seven published packages are verified transitively on every release build and restricted to **MIT** and **ISC** licenses, plus one documented direct permissive exception:

- `class-variance-authority` (`Apache-2.0`) in `@hopeui/ui`

Optional peer dependency subpaths (`@hopeui/ai/math`, `@hopeui/ai/mermaid`, `@hopeui/ai/ag-ui-client`, `@hopeui/ai/mcp-apps`, and `@hopeui/shell/form`) are externalized from package bundles and never pulled into default consumer installations. Verified permissive transitive notices for optional peers (`BSD-2-Clause`, `BSD-3-Clause`, `Apache-2.0`, `0BSD`) are documented in full in `THIRD_PARTY_NOTICES.md`.
