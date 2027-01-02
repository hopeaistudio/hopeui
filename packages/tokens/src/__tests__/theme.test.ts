import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCENT_PRESETS,
  DEFAULT_STORAGE_KEY,
  THEME_MODES,
  applyTheme,
  getStoredTheme,
  getThemeState,
  initTheme,
  setAccent,
  setDensity,
  setThemeMode,
} from '../index.js';

describe('@hopeui/tokens theme utilities', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-accent');
    document.documentElement.removeAttribute('data-density');
    document.documentElement.removeAttribute('data-theme-preference');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exports expected constants', () => {
    expect(THEME_MODES).toEqual(['dark', 'light']);
    expect(ACCENT_PRESETS).toEqual(['crimson', 'violet', 'gold', 'green']);
    expect(DEFAULT_STORAGE_KEY).toBe('hopeui-theme');
  });

  it('applies theme to documentElement and persists to localStorage', () => {
    const applied = applyTheme({ theme: 'light', accent: 'violet' });
    expect(applied).toEqual({ theme: 'light', accent: 'violet' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-accent')).toBe('violet');
    expect(getStoredTheme()).toEqual({ theme: 'light', accent: 'violet' });
  });

  it('supports custom storage keys', () => {
    applyTheme({ theme: 'dark', accent: 'green' }, { storageKey: 'custom-key' });
    expect(getStoredTheme()).toBeNull();
    expect(getStoredTheme({ storageKey: 'custom-key' })).toEqual({
      theme: 'dark',
      accent: 'green',
    });
  });

  it('returns null from getStoredTheme for empty, invalid JSON, or invalid schema', () => {
    expect(getStoredTheme()).toBeNull();

    window.localStorage.setItem(DEFAULT_STORAGE_KEY, 'not-json{');
    expect(getStoredTheme()).toBeNull();

    window.localStorage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify('string'));
    expect(getStoredTheme()).toBeNull();

    window.localStorage.setItem(
      DEFAULT_STORAGE_KEY,
      JSON.stringify({ theme: 'sepia', accent: 'crimson' }),
    );
    expect(getStoredTheme()).toBeNull();

    window.localStorage.setItem(
      DEFAULT_STORAGE_KEY,
      JSON.stringify({ theme: 'dark', accent: 'blue' }),
    );
    expect(getStoredTheme()).toBeNull();
  });

  it('handles localStorage read/write exceptions gracefully', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(getStoredTheme()).toBeNull();
    expect(() => applyTheme({ theme: 'dark', accent: 'gold' })).not.toThrow();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-accent')).toBe('gold');
  });

  it('restores stored theme in initTheme before system preference', () => {
    window.localStorage.setItem(
      DEFAULT_STORAGE_KEY,
      JSON.stringify({ theme: 'light', accent: 'gold' }),
    );
    const state = initTheme({ defaultAccent: 'green' });
    expect(state).toEqual({ theme: 'light', accent: 'gold' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-accent')).toBe('gold');
  });

  it('follows prefers-color-scheme when no stored value exists', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });
    const lightState = initTheme({ defaultAccent: 'violet' });
    expect(lightState).toEqual({ theme: 'light', accent: 'violet' });

    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
    const darkState = initTheme();
    expect(darkState).toEqual({ theme: 'dark', accent: 'crimson' });
  });

  it('falls back to dark when matchMedia is unavailable or throws', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: undefined,
    });
    expect(initTheme()).toEqual({ theme: 'dark', accent: 'crimson' });

    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn(() => {
        throw new Error('matchMedia failed');
      }),
    });
    expect(initTheme({ defaultAccent: 'green' })).toEqual({ theme: 'dark', accent: 'green' });
  });

  it('respects explicit defaultTheme in initTheme when storage is empty', () => {
    const state = initTheme({ defaultTheme: 'light', defaultAccent: 'gold' });
    expect(state).toEqual({ theme: 'light', accent: 'gold' });
  });

  it('reads DOM attributes via getThemeState and updates via setThemeMode and setAccent', () => {
    expect(getThemeState()).toEqual({ theme: 'dark', accent: 'crimson' });

    const updatedMode = setThemeMode('light');
    expect(updatedMode).toEqual({ theme: 'light', accent: 'crimson' });

    const updatedAccent = setAccent('green');
    expect(updatedAccent).toEqual({ theme: 'light', accent: 'green' });
    expect(getThemeState()).toEqual({ theme: 'light', accent: 'green' });
  });

  it('prefers persisted storage over configured defaults in getThemeState and setDensity', () => {
    window.localStorage.setItem(
      DEFAULT_STORAGE_KEY,
      JSON.stringify({ theme: 'light', accent: 'gold', density: 'compact' }),
    );
    expect(getThemeState({ defaultTheme: 'dark', defaultAccent: 'violet' })).toEqual({
      theme: 'light',
      accent: 'gold',
      density: 'compact',
    });

    // Calling setDensity before initTheme with configured defaults must preserve stored theme/accent.
    window.localStorage.setItem(
      DEFAULT_STORAGE_KEY,
      JSON.stringify({ theme: 'light', accent: 'gold' }),
    );
    const updated = setDensity('comfortable', { defaultTheme: 'dark', defaultAccent: 'violet' });
    expect(updated).toEqual({ theme: 'light', accent: 'gold', density: 'comfortable' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-accent')).toBe('gold');
    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');
    expect(getStoredTheme()).toEqual({ theme: 'light', accent: 'gold', density: 'comfortable' });
  });

  it('falls back to crimson when defaultAccent is unregistered', () => {
    expect(getThemeState({ defaultTheme: 'light', defaultAccent: 'unregistered' })).toEqual({
      theme: 'light',
      accent: 'crimson',
    });
    expect(initTheme({ defaultTheme: 'light', defaultAccent: 'unregistered' })).toEqual({
      theme: 'light',
      accent: 'crimson',
    });
  });

  it('dispatches hopeui:theme-change CustomEvent after updating DOM and storage', () => {
    const received: Array<{
      detail: unknown;
      domTheme: string | null;
      storedAccent: string | undefined;
    }> = [];
    const listener = (event: Event) => {
      received.push({
        detail: (event as CustomEvent).detail,
        domTheme: document.documentElement.getAttribute('data-theme'),
        storedAccent: getStoredTheme()?.accent,
      });
    };
    window.addEventListener('hopeui:theme-change', listener);
    try {
      applyTheme({ theme: 'light', accent: 'green', density: 'compact' });
    } finally {
      window.removeEventListener('hopeui:theme-change', listener);
    }
    expect(received).toEqual([
      {
        detail: { theme: 'light', accent: 'green', density: 'compact' },
        domTheme: 'light',
        storedAccent: 'green',
      },
    ]);
  });

  it('persists followSystem preference across reloads and re-evaluates prefers-color-scheme in initTheme', () => {
    const applied = applyTheme({
      theme: 'light',
      accent: 'violet',
      density: 'compact',
      followSystem: true,
    });
    expect(applied).toEqual({
      theme: 'light',
      accent: 'violet',
      density: 'compact',
      followSystem: true,
    });
    expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');
    expect(getStoredTheme()).toEqual({
      theme: 'light',
      accent: 'violet',
      density: 'compact',
      followSystem: true,
    });
    expect(getThemeState()).toEqual({
      theme: 'light',
      accent: 'violet',
      density: 'compact',
      followSystem: true,
    });

    // Updating accent or density preserves followSystem.
    expect(setAccent('gold')).toEqual({
      theme: 'light',
      accent: 'gold',
      density: 'compact',
      followSystem: true,
    });
    expect(setDensity('comfortable')).toEqual({
      theme: 'light',
      accent: 'gold',
      density: 'comfortable',
      followSystem: true,
    });
    expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');

    // Simulate reload: DOM attributes cleared, OS now prefers dark (prefers-color-scheme: light -> false).
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-accent');
    document.documentElement.removeAttribute('data-density');
    document.documentElement.removeAttribute('data-theme-preference');
    expect(getThemeState().followSystem).toBe(true);

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
    const reloaded = initTheme();
    expect(reloaded).toEqual({
      theme: 'dark',
      accent: 'gold',
      density: 'comfortable',
      followSystem: true,
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');

    // Explicit setThemeMode clears followSystem and removes data-theme-preference.
    const explicit = setThemeMode('light');
    expect(explicit).toEqual({ theme: 'light', accent: 'gold', density: 'comfortable' });
    expect(document.documentElement.getAttribute('data-theme-preference')).toBeNull();
    expect(getStoredTheme()).toEqual({ theme: 'light', accent: 'gold', density: 'comfortable' });
  });

  it('supports SSR / missing document fallback cleanly', () => {
    const originalDoc = globalThis.document;
    Object.defineProperty(globalThis, 'document', {
      value: undefined,
      configurable: true,
    });
    try {
      expect(getThemeState({ defaultTheme: 'light', defaultAccent: 'violet' })).toEqual({
        theme: 'light',
        accent: 'violet',
      });
      expect(applyTheme({ theme: 'dark', accent: 'gold' })).toEqual({
        theme: 'dark',
        accent: 'gold',
      });
    } finally {
      Object.defineProperty(globalThis, 'document', {
        value: originalDoc,
        configurable: true,
      });
    }
  });
});
