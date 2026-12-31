# Contributing to HopeUI

Thank you for contributing to HopeUI.

## Guidelines

1. **English only**: All source code, comments, documentation, commit messages, and tests must be written in English (sole whitelisted exception for CJK/localized UI strings: `packages/locales/src/messages/*.json`).
2. **Conventional Commits**: Format commit messages as `<type>(<scope>): <description>` (for example, `feat(ui): add alert variants`).
3. **Accessibility first**: Every interactive component must support keyboard interaction and pass automated WCAG 2.1 AA checks (`vitest-axe` and Playwright `@axe-core/playwright`).
4. **Permissive runtime licenses**: Runtime dependencies must use MIT, ISC, or approved permissive licenses documented in `THIRD_PARTY_NOTICES.md`.
5. **Local verification**: Run `pnpm verify` before opening a pull request and ensure all checks pass with zero warnings.
