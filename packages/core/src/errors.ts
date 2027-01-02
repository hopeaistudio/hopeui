// SPDX-License-Identifier: MIT

const BRAND = Symbol.for('hopeui.error');

/**
 * Error raised by HopeUI runtime APIs. The `code` field carries a stable
 * `HUI-<SUBSYSTEM>-<MODULE>-<SEQUENCE>` identifier suitable for programmatic handling.
 * Prefer {@link isHopeUIError} over `instanceof` so detection also works when an application
 * ends up with more than one copy of this package.
 */
export class HopeUIError extends Error {
  /** Stable machine-readable error code, for example `HUI-TOK-ACCENT-001`. */
  readonly code: string;
  /** Optional structured context (for example suggested replacement values). */
  readonly details?: Readonly<Record<string, unknown>>;

  constructor(code: string, message: string, details?: Readonly<Record<string, unknown>>) {
    super(`[${code}] ${message}`);
    this.name = 'HopeUIError';
    this.code = code;
    this.details = details;
    Object.defineProperty(this, BRAND, { value: true });
  }
}

/**
 * Returns true when `value` is a {@link HopeUIError} created by any copy of this package,
 * optionally narrowing to a specific error `code`.
 */
export function isHopeUIError(value: unknown, code?: string): value is HopeUIError {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<PropertyKey, unknown>;
  if (record[BRAND] !== true || typeof record.code !== 'string') {
    return false;
  }
  return code === undefined || record.code === code;
}
