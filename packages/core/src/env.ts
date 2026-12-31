// SPDX-License-Identifier: MIT

/**
 * Web Storage areas that {@link getStorage} can resolve.
 */
export type StorageKind = 'local' | 'session';

/**
 * Returns the global `window` object in browser-like environments and `null` elsewhere
 * (for example during server-side rendering). Only call it from effects, event handlers,
 * or store subscriptions, never during render.
 */
export function getWindow(): Window | null {
  return typeof window === 'undefined' ? null : window;
}

/**
 * Returns the global `document` object in browser-like environments and `null` elsewhere.
 */
export function getDocument(): Document | null {
  return typeof document === 'undefined' ? null : document;
}

/**
 * Returns true when both `window` and `document` are available.
 */
export function canUseDOM(): boolean {
  return getWindow() !== null && getDocument() !== null;
}

/**
 * Safely resolves `localStorage` or `sessionStorage`. Returns `null` when there is no window,
 * when access throws (privacy mode, sandboxed iframes, disabled storage), or when the storage
 * object does not implement the Web Storage API.
 */
export function getStorage(kind: StorageKind = 'local'): Storage | null {
  const win = getWindow();
  if (!win) {
    return null;
  }
  try {
    const storage = kind === 'session' ? win.sessionStorage : win.localStorage;
    return storage && typeof storage.getItem === 'function' ? storage : null;
  } catch {
    return null;
  }
}
