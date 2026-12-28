# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in HopeUI (`@hopeui/tokens` or `@hopeui/ui`), please report it privately rather than opening a public GitHub issue.

- **Email:** `contact@hopeai.studio`
- **Include:** affected package and version, reproduction steps or proof of concept, potential impact, and any suggested remediation.

We acknowledge valid reports within **48 hours** and aim to provide an initial triage assessment within **5 business days**. Please allow reasonable time to release a fix before publicly disclosing vulnerability details.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `0.1.x` | Yes       |

## Security & Supply-Chain Architecture

- **Zero Runtime Secrets & Network Calls:** `@hopeui/tokens` and `@hopeui/ui` are pure client-side presentation libraries with zero outbound network requests, zero telemetry, and zero embedded credentials.
- **Safe DOM & Browser API Handling:** Components avoid raw HTML injection (`dangerouslySetInnerHTML`), enforce bounded in-memory notification queues, and wrap `localStorage` and `matchMedia` access in defensive guards.
- **Permissive Open-Source Dependency Hygiene:** Runtime dependencies are audited on every build and restricted to MIT, ISC, and documented Apache-2.0 (`class-variance-authority`) packages with zero high/critical known vulnerabilities (`pnpm audit --audit-level=high`).
- **Provenance & OIDC Publishing:** Published npm packages use GitHub Actions OIDC trusted publishing with provenance attestations and no long-lived static npm tokens.
