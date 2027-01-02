// SPDX-License-Identifier: MIT

import { HopeUIError, getWindow } from '@hopeui/core';

const DANGEROUS_SCHEME_RE = /^(?:javascript|data|vbscript|file|blob):/i;
const EXPLICIT_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates that a sensitive verification or action URL strictly targets the same origin
 * and uses a safe HTTP(S) or relative path without dangerous schemes or protocol-relative prefixes.
 *
 * Throws `HopeUIError` with code `HUI-SHELL-AUTH-001` on empty, protocol-relative (`//`),
 * control-character, backslash, dangerous scheme (`javascript:`, `data:`, `vbscript:`, `file:`,
 * `blob:`), or cross-origin targets.
 */
export function assertSameOriginActionUrl(targetUrl: string, baseOrigin?: string): string {
  if (typeof targetUrl !== 'string') {
    throw new HopeUIError(
      'HUI-SHELL-AUTH-001',
      'Action URL must be a non-empty same-origin URL string.',
    );
  }

  const trimmed = targetUrl.trim();
  if (trimmed.length === 0) {
    throw new HopeUIError('HUI-SHELL-AUTH-001', 'Action URL must not be empty.');
  }

  if (hasControlCharacter(trimmed) || trimmed.includes('\\')) {
    throw new HopeUIError(
      'HUI-SHELL-AUTH-001',
      'Action URL contains forbidden control characters or backslashes.',
    );
  }

  if (trimmed.startsWith('//')) {
    throw new HopeUIError(
      'HUI-SHELL-AUTH-001',
      'Protocol-relative URLs are forbidden for step-up authentication actions.',
    );
  }

  if (DANGEROUS_SCHEME_RE.test(trimmed)) {
    throw new HopeUIError(
      'HUI-SHELL-AUTH-001',
      'Dangerous URL scheme rejected for step-up authentication action.',
    );
  }

  const resolvedOrigin = baseOrigin ?? getWindow()?.location?.origin;
  if (resolvedOrigin && resolvedOrigin !== 'null') {
    let parsed: URL;
    try {
      parsed = new URL(trimmed, resolvedOrigin);
    } catch {
      throw new HopeUIError('HUI-SHELL-AUTH-001', 'Malformed step-up authentication action URL.');
    }

    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      parsed.origin !== resolvedOrigin
    ) {
      throw new HopeUIError(
        'HUI-SHELL-AUTH-001',
        'Cross-origin or non-HTTP(S) URL rejected for step-up authentication action.',
        { origin: parsed.origin, expectedOrigin: resolvedOrigin },
      );
    }
    return trimmed;
  }

  // Without a browser origin (SSR), only relative paths without an explicit scheme are allowed.
  if (EXPLICIT_SCHEME_RE.test(trimmed)) {
    throw new HopeUIError(
      'HUI-SHELL-AUTH-001',
      'Absolute URLs with an explicit scheme cannot be verified as same-origin without a base origin.',
    );
  }

  return trimmed;
}
