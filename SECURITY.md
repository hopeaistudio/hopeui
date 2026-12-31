# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in any HopeUI package (`@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, or `@hopeui/ai`), please report it privately rather than opening a public GitHub issue.

- **Email:** `contact@hopeai.studio`
- **Include:** affected package and version, reproduction steps or proof of concept, potential impact, and any suggested remediation.

We acknowledge valid reports within **48 hours** and aim to provide an initial triage assessment within **5 business days**. Please allow reasonable time to release a fix before publicly disclosing vulnerability details.

## Supported Versions

| Version             | Supported | Scope                                                                                            |
| ------------------- | --------- | ------------------------------------------------------------------------------------------------ |
| `0.2.x`             | Yes       | `@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, `@hopeui/ui`, `@hopeui/ai` |
| `< 0.2.0` (`0.1.x`) | No        | End of support; upgrade to `0.2.x`                                                               |

## Supply Chain & Publishing Integrity

- **OIDC Trusted Publishing:** All six `@hopeui/*` packages are published to npm via GitHub Actions OIDC Trusted Publishing (`id-token: write`) with zero long-lived static npm tokens stored in CI secrets or `.npmrc`.
- **Provenance Flag:** Packages are published with `--provenance=false` because release builds run from an access-controlled engineering repository prior to zero-history public snapshot export.
- **Pre-Publish Verification Gates:** Every release build passes `publint --strict`, `@arethetypeswrong/cli` (`attw --profile esm-only`), `pnpm audit --audit-level=high`, clean tarball installation (`npm install` + `npm ci`), and automated license and hygiene checks before publishing.

## Network & Data Boundary

- **Zero-Network Core & UI Packages:** `@hopeui/core`, `@hopeui/tokens`, `@hopeui/hooks`, `@hopeui/locales`, and `@hopeui/ui` perform zero outbound network requests, zero telemetry, and carry zero embedded credentials.
- **Explicit Consumer-Configured AI Transports:** `@hopeui/ai` initiates `fetch` (HTTP/SSE) or `WebSocket` connections exclusively to endpoint URLs explicitly passed by the consumer application (defaulting to `credentials: 'same-origin'`), with zero telemetry or third-party phone-home calls.
- **Defensive Browser Storage:** Theme, column visibility, and `useStorageState` helpers wrap `localStorage`, `sessionStorage`, and `matchMedia` accesses in defensive guards and should only be used for non-sensitive UI preferences, never authentication secrets or tokens.

## Content Sanitization & Memory Bounds

- **Sanitized Markdown & Hardened Math:** `StreamingMarkdown` enforces `rehype-sanitize` (`hopeSanitizeSchema`) strictly prior to optional `rehype-katex` (`trust: false`, `maxSize: 10`, `maxExpand: 1000`) and applies `react-markdown`'s `defaultUrlTransform` to block unsafe URI schemes.
- **Safe Syntax Highlighting:** `CodeBlock` renders Shiki HAST output directly to React elements via `hast-util-to-jsx-runtime` using Shiki's pure JavaScript RegExp engine (`createJavaScriptRegexEngine`), with zero `dangerouslySetInnerHTML` and zero WebAssembly execution.
- **Bounded Buffers & Queues:** Runtime state containers enforce hard memory ceilings across `ToastProvider` (`maxToasts`, default `5`), `AiThreadStore` (`maxMessages` default `1000`, `maxMessageBytes` default `2 MiB`, `maxEvents` default `200`), and SSE/WebSocket frame parsers (`maxBufferSize`, default `1 MiB`).

## Runtime License Policy

Core runtime dependencies across all six published packages are verified transitively on every release build and restricted to **MIT** and **ISC** licenses, plus two documented permissive exceptions:

- `class-variance-authority` (`Apache-2.0`) in `@hopeui/ui`
- `entities` (`BSD-2-Clause`), pulled transitively only when optional KaTeX math peer dependencies (`katex`, `rehype-katex`, `remark-math`) are installed alongside `@hopeui/ai`

Full third-party license texts and attributions are shipped in `THIRD_PARTY_NOTICES.md`.
