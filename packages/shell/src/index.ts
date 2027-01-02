'use client';
// SPDX-License-Identifier: MIT

/** Identifier constant for the HopeUI enterprise shell package namespace. */
export const HOPEUI_SHELL_NAMESPACE = 'hopeui-shell' as const;

/** Storage key prefix shared across persisted shell layout preferences. */
export type ShellStorageKeyPrefix = typeof HOPEUI_SHELL_NAMESPACE;

export * from './layout/index.js';
export * from './table/index.js';
export * from './security/index.js';
export * from './marketing/index.js';
export * from './docs/index.js';
