// SPDX-License-Identifier: MIT

/**
 * Supported color scheme modes.
 */
export type ThemeMode = 'dark' | 'light';

/**
 * Supported accent presets.
 */
export type ThemeAccent = 'crimson' | 'violet' | 'gold' | 'green';

/**
 * Combined two-axis theme state.
 */
export interface ThemeState {
  theme: ThemeMode;
  accent: ThemeAccent;
}

/**
 * Optional configuration for theme storage and defaults.
 */
export interface ThemeOptions {
  storageKey?: string;
  defaultAccent?: ThemeAccent;
  defaultTheme?: ThemeMode;
}

/**
 * Ordered list of supported color scheme modes.
 */
export const THEME_MODES: readonly ThemeMode[] = ['dark', 'light'] as const;

/**
 * Ordered list of supported accent presets.
 */
export const ACCENT_PRESETS: readonly ThemeAccent[] = [
  'crimson',
  'violet',
  'gold',
  'green',
] as const;

/**
 * Default localStorage key used to persist theme preferences.
 */
export const DEFAULT_STORAGE_KEY = 'hopeui-theme';

const DEFAULT_ACCENT: ThemeAccent = 'crimson';
const DEFAULT_MODE: ThemeMode = 'dark';

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light';
}

function isThemeAccent(value: unknown): value is ThemeAccent {
  return value === 'crimson' || value === 'violet' || value === 'gold' || value === 'green';
}

function resolveStorageKey(options?: ThemeOptions): string {
  return options?.storageKey ?? DEFAULT_STORAGE_KEY;
}

function resolveSystemMode(): ThemeMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return DEFAULT_MODE;
  }
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return DEFAULT_MODE;
  }
}

/**
 * Read persisted theme preferences from localStorage.
 * Returns null if storage is unavailable, empty, corrupted, or contains invalid values.
 */
export function getStoredTheme(options?: ThemeOptions): ThemeState | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(resolveStorageKey(options));
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (!isThemeMode(record.theme) || !isThemeAccent(record.accent)) {
      return null;
    }
    return { theme: record.theme, accent: record.accent };
  } catch {
    return null;
  }
}

/**
 * Apply both theme axes to document.documentElement and persist them to localStorage.
 * Storage failures are silently ignored so rendering never throws.
 */
export function applyTheme(state: ThemeState, options?: ThemeOptions): ThemeState {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-accent', state.accent);
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(resolveStorageKey(options), JSON.stringify(state));
    } catch {
      // Ignore quota, privacy mode, or disabled storage errors.
    }
  }
  return state;
}

/**
 * Read the currently active theme state from document.documentElement attributes,
 * falling back to stored preferences or configured defaults when attributes are unset.
 */
export function getThemeState(options?: ThemeOptions): ThemeState {
  const stored = getStoredTheme(options);
  const fallbackTheme = options?.defaultTheme ?? stored?.theme ?? DEFAULT_MODE;
  const fallbackAccent = options?.defaultAccent ?? stored?.accent ?? DEFAULT_ACCENT;

  if (typeof document === 'undefined' || !document.documentElement) {
    return { theme: fallbackTheme, accent: fallbackAccent };
  }

  const domTheme = document.documentElement.getAttribute('data-theme');
  const domAccent = document.documentElement.getAttribute('data-accent');

  return {
    theme: isThemeMode(domTheme) ? domTheme : fallbackTheme,
    accent: isThemeAccent(domAccent) ? domAccent : fallbackAccent,
  };
}

/**
 * Update the active theme mode while preserving the current accent preset.
 */
export function setThemeMode(mode: ThemeMode, options?: ThemeOptions): ThemeState {
  const current = getThemeState(options);
  return applyTheme({ theme: mode, accent: current.accent }, options);
}

/**
 * Update the active accent preset while preserving the current theme mode.
 */
export function setAccent(accent: ThemeAccent, options?: ThemeOptions): ThemeState {
  const current = getThemeState(options);
  return applyTheme({ theme: current.theme, accent }, options);
}

/**
 * Initialize theme attributes before rendering.
 * Restores stored preferences when available; otherwise follows prefers-color-scheme
 * (falling back to dark when matchMedia is unavailable) and options.defaultAccent
 * (defaulting to crimson).
 */
export function initTheme(options?: ThemeOptions): ThemeState {
  const stored = getStoredTheme(options);
  if (stored) {
    return applyTheme(stored, options);
  }
  const theme = options?.defaultTheme ?? resolveSystemMode();
  const accent = options?.defaultAccent ?? DEFAULT_ACCENT;
  return applyTheme({ theme, accent }, options);
}
