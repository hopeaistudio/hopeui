// SPDX-License-Identifier: MIT

import { type AccentTheme, accentThemeToCss, assertAccentId } from './accent.js';

/**
 * Supported color scheme modes.
 */
export type ThemeMode = 'dark' | 'light';

/**
 * Built-in accent presets.
 */
export type AccentPreset = 'crimson' | 'violet' | 'gold' | 'green';

/**
 * Accent identifier: a built-in preset or a custom accent id registered via
 * {@link registerAccent}. Unregistered ids are rejected at runtime.
 */
export type ThemeAccent = AccentPreset | (string & {});

/**
 * Supported interface density tiers.
 */
export type ThemeDensity = 'compact' | 'default' | 'comfortable';

/**
 * Combined theme state. `density` is optional so values persisted before density
 * support remain valid. When `followSystem` is `true`, {@link initTheme} resolves the
 * active color scheme dynamically from `prefers-color-scheme` on each reload.
 */
export interface ThemeState {
  theme: ThemeMode;
  accent: ThemeAccent;
  density?: ThemeDensity;
  followSystem?: boolean;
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
 * Options for {@link registerAccent}.
 */
export interface RegisterAccentOptions {
  /** Target document; defaults to the global `document`. */
  document?: Document;
}

/**
 * Ordered list of supported color scheme modes.
 */
export const THEME_MODES: readonly ThemeMode[] = ['dark', 'light'] as const;

/**
 * Ordered list of built-in accent presets.
 */
export const ACCENT_PRESETS: readonly AccentPreset[] = [
  'crimson',
  'violet',
  'gold',
  'green',
] as const;

/**
 * Ordered list of supported density tiers.
 */
export const DENSITY_PRESETS: readonly ThemeDensity[] = [
  'compact',
  'default',
  'comfortable',
] as const;

/**
 * Default localStorage key used to persist theme preferences.
 */
export const DEFAULT_STORAGE_KEY = 'hopeui-theme';

const DEFAULT_ACCENT: AccentPreset = 'crimson';
const DEFAULT_MODE: ThemeMode = 'dark';

const registeredAccents = new Map<string, number>();
let accentRegistrationGeneration = 0;

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light';
}

function isThemeAccent(value: unknown): value is ThemeAccent {
  return (
    typeof value === 'string' &&
    ((ACCENT_PRESETS as readonly string[]).includes(value) || registeredAccents.has(value))
  );
}

function isThemeDensity(value: unknown): value is ThemeDensity {
  return value === 'compact' || value === 'default' || value === 'comfortable';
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

function buildThemeState(
  theme: ThemeMode,
  accent: ThemeAccent,
  density: ThemeDensity | undefined,
  followSystem: boolean | undefined,
): ThemeState {
  const state: ThemeState = { theme, accent };
  if (density) {
    state.density = density;
  }
  if (followSystem === true) {
    state.followSystem = true;
  }
  return state;
}

/**
 * Read persisted theme preferences from localStorage.
 * Returns null if storage is unavailable, empty, corrupted, or contains an invalid theme or
 * accent. A missing or invalid `density` is dropped while the remaining values are kept.
 * `followSystem` is preserved when stored as `true`.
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
    return buildThemeState(
      record.theme,
      record.accent,
      isThemeDensity(record.density) ? record.density : undefined,
      record.followSystem === true ? true : undefined,
    );
  } catch {
    return null;
  }
}

/**
 * Apply theme axes to document.documentElement, persist them to localStorage, and dispatch a
 * `hopeui:theme-change` CustomEvent on `document.defaultView` when available.
 * `data-density` is written only when the state includes a density.
 * `data-theme-preference="system"` is written when `state.followSystem` is `true` and removed
 * otherwise. Storage failures are silently ignored so rendering never throws.
 */
export function applyTheme(state: ThemeState, options?: ThemeOptions): ThemeState {
  const normalized = buildThemeState(
    state.theme,
    state.accent,
    state.density,
    state.followSystem === true ? true : undefined,
  );
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-theme', normalized.theme);
    document.documentElement.setAttribute('data-accent', normalized.accent);
    if (normalized.density) {
      document.documentElement.setAttribute('data-density', normalized.density);
    }
    if (normalized.followSystem) {
      document.documentElement.setAttribute('data-theme-preference', 'system');
    } else {
      document.documentElement.removeAttribute('data-theme-preference');
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(resolveStorageKey(options), JSON.stringify(normalized));
    } catch {
      // Ignore quota, privacy mode, or disabled storage errors.
    }
  }
  const view = typeof document !== 'undefined' ? document.defaultView : null;
  if (typeof view?.CustomEvent === 'function') {
    view.dispatchEvent(new view.CustomEvent('hopeui:theme-change', { detail: { ...normalized } }));
  }
  return normalized;
}

/**
 * Read the currently active theme state from document.documentElement attributes,
 * falling back to stored preferences or configured defaults when attributes are unset.
 */
export function getThemeState(options?: ThemeOptions): ThemeState {
  const stored = getStoredTheme(options);
  const resolvedDefaultTheme = isThemeMode(options?.defaultTheme)
    ? options.defaultTheme
    : DEFAULT_MODE;
  const resolvedDefaultAccent = isThemeAccent(options?.defaultAccent)
    ? options.defaultAccent
    : DEFAULT_ACCENT;
  const fallbackTheme = stored?.theme ?? resolvedDefaultTheme;
  const fallbackAccent = stored?.accent ?? resolvedDefaultAccent;

  if (typeof document === 'undefined' || !document.documentElement) {
    return buildThemeState(fallbackTheme, fallbackAccent, stored?.density, stored?.followSystem);
  }

  const domTheme = document.documentElement.getAttribute('data-theme');
  const domAccent = document.documentElement.getAttribute('data-accent');
  const domDensity = document.documentElement.getAttribute('data-density');
  const domPreference = document.documentElement.getAttribute('data-theme-preference');
  const followSystem =
    domPreference === 'system'
      ? true
      : !isThemeMode(domTheme) && stored?.followSystem === true
        ? true
        : undefined;

  return buildThemeState(
    isThemeMode(domTheme) ? domTheme : fallbackTheme,
    isThemeAccent(domAccent) ? domAccent : fallbackAccent,
    isThemeDensity(domDensity) ? domDensity : stored?.density,
    followSystem,
  );
}

/**
 * Update the active theme mode while preserving the current accent and density.
 * Explicitly selecting a theme mode clears any persisted `followSystem` preference.
 */
export function setThemeMode(mode: ThemeMode, options?: ThemeOptions): ThemeState {
  const current = getThemeState(options);
  return applyTheme(buildThemeState(mode, current.accent, current.density, undefined), options);
}

/**
 * Update the active accent while preserving the current theme mode and density.
 * Ids that are neither built-in presets nor registered via {@link registerAccent} are
 * ignored and the current state is returned unchanged.
 */
export function setAccent(accent: ThemeAccent, options?: ThemeOptions): ThemeState {
  const current = getThemeState(options);
  if (!isThemeAccent(accent)) {
    return current;
  }
  return applyTheme({ ...current, accent }, options);
}

/**
 * Update the active density tier while preserving the current theme mode and accent.
 * Invalid density values are ignored and the current state is returned unchanged.
 */
export function setDensity(density: ThemeDensity, options?: ThemeOptions): ThemeState {
  const current = getThemeState(options);
  if (!isThemeDensity(density)) {
    return current;
  }
  return applyTheme({ ...current, density }, options);
}

/**
 * Register a custom accent theme: injects its CSS through a
 * `<style data-hopeui-accent="<id>">` element (via `textContent`) and allows the id as a valid
 * accent. Call before {@link initTheme} so persisted custom accents are restored.
 * Returns a function that removes the style element and unregisters the id; re-registering the
 * same id supersedes earlier registrations so stale unregister callbacks are safe no-ops.
 * Throws `HopeUIError` (`HUI-TOK-ACCENT-002`) for invalid or reserved ids.
 */
export function registerAccent(theme: AccentTheme, options?: RegisterAccentOptions): () => void {
  assertAccentId(theme.id);
  const generation = ++accentRegistrationGeneration;
  const doc = options?.document ?? (typeof document !== 'undefined' ? document : undefined);
  let style: HTMLStyleElement | null = null;
  if (doc?.head) {
    const selector = `style[data-hopeui-accent="${theme.id}"]`;
    style = doc.head.querySelector<HTMLStyleElement>(selector);
    if (!style) {
      style = doc.createElement('style');
      style.setAttribute('data-hopeui-accent', theme.id);
      doc.head.appendChild(style);
    }
    style.setAttribute('data-hopeui-accent-gen', String(generation));
    style.textContent = accentThemeToCss(theme);
  }
  registeredAccents.set(theme.id, generation);
  return () => {
    if (registeredAccents.get(theme.id) !== generation) {
      return;
    }
    registeredAccents.delete(theme.id);
    if (style?.getAttribute('data-hopeui-accent-gen') === String(generation)) {
      style.remove();
    }
  };
}

/**
 * Initialize theme attributes before rendering.
 * Restores stored preferences when available (re-evaluating `prefers-color-scheme` when
 * `followSystem` is `true`); otherwise follows `prefers-color-scheme`
 * (falling back to dark when `matchMedia` is unavailable) and `options.defaultAccent`
 * (defaulting to crimson).
 */
export function initTheme(options?: ThemeOptions): ThemeState {
  const stored = getStoredTheme(options);
  if (stored) {
    if (stored.followSystem) {
      return applyTheme(
        buildThemeState(resolveSystemMode(), stored.accent, stored.density, true),
        options,
      );
    }
    return applyTheme(stored, options);
  }
  const theme = isThemeMode(options?.defaultTheme) ? options.defaultTheme : resolveSystemMode();
  const accent = isThemeAccent(options?.defaultAccent) ? options.defaultAccent : DEFAULT_ACCENT;
  return applyTheme({ theme, accent }, options);
}
