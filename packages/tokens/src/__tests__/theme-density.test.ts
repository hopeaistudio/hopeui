import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DENSITY_PRESETS,
  applyTheme,
  createAccentTheme,
  getStoredTheme,
  getThemeState,
  initTheme,
  registerAccent,
  setAccent,
  setDensity,
  setThemeMode,
} from '../index.js';

const KEY = 'hopeui-theme';

describe('@hopeui/tokens density and custom accents', () => {
  beforeEach(() => {
    for (const attr of ['data-theme', 'data-accent', 'data-density']) {
      document.documentElement.removeAttribute(attr);
    }
    document.head.querySelectorAll('style[data-hopeui-accent]').forEach((el) => el.remove());
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('exports the ordered density presets', () => {
    expect(DENSITY_PRESETS).toEqual(['compact', 'default', 'comfortable']);
  });

  it('accepts persisted values without density (v0.1.0 format)', () => {
    window.localStorage.setItem(KEY, JSON.stringify({ theme: 'light', accent: 'gold' }));
    expect(getStoredTheme()).toEqual({ theme: 'light', accent: 'gold' });
    expect(initTheme()).toEqual({ theme: 'light', accent: 'gold' });
    expect(document.documentElement.hasAttribute('data-density')).toBe(false);
  });

  it('drops an invalid persisted density but keeps theme and accent', () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ theme: 'dark', accent: 'green', density: 'huge' }),
    );
    expect(getStoredTheme()).toEqual({ theme: 'dark', accent: 'green' });
  });

  it('writes data-density only when the state includes density', () => {
    applyTheme({ theme: 'dark', accent: 'crimson' });
    expect(document.documentElement.hasAttribute('data-density')).toBe(false);
    applyTheme({ theme: 'dark', accent: 'crimson', density: 'compact' });
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
  });

  it('sets density while preserving mode and accent, and keeps density across axis changes', () => {
    applyTheme({ theme: 'light', accent: 'violet' });
    expect(setDensity('comfortable')).toEqual({
      theme: 'light',
      accent: 'violet',
      density: 'comfortable',
    });
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? '{}').density).toBe('comfortable');
    expect(setThemeMode('dark').density).toBe('comfortable');
    expect(setAccent('gold')).toEqual({ theme: 'dark', accent: 'gold', density: 'comfortable' });
    expect(getThemeState().density).toBe('comfortable');
  });

  it('ignores invalid density and unknown accent ids', () => {
    applyTheme({ theme: 'dark', accent: 'crimson' });
    expect(setDensity('huge' as never)).toEqual({ theme: 'dark', accent: 'crimson' });
    expect(setAccent('unregistered')).toEqual({ theme: 'dark', accent: 'crimson' });
    expect(document.documentElement.getAttribute('data-accent')).toBe('crimson');
  });

  it('registers a custom accent, injects CSS via textContent, and restores it on init', () => {
    const theme = createAccentTheme('#2563EB', { id: 'ocean' });
    const unregisterFirst = registerAccent(theme);
    const style = document.head.querySelector('style[data-hopeui-accent="ocean"]');
    expect(style?.textContent).toContain("[data-theme='dark'][data-accent='ocean']");
    expect(setAccent('ocean').accent).toBe('ocean');

    window.localStorage.setItem(KEY, JSON.stringify({ theme: 'light', accent: 'ocean' }));
    expect(initTheme()).toEqual({ theme: 'light', accent: 'ocean' });

    const updated = createAccentTheme('#06B6D4', { id: 'ocean' });
    const unregisterSecond = registerAccent(updated);
    expect(document.head.querySelectorAll('style[data-hopeui-accent="ocean"]')).toHaveLength(1);

    // Calling a stale unregister callback after re-registration must be a no-op.
    unregisterFirst();
    expect(document.head.querySelector('style[data-hopeui-accent="ocean"]')).not.toBeNull();
    expect(getStoredTheme()).toEqual({ theme: 'light', accent: 'ocean' });
    expect(setAccent('ocean').accent).toBe('ocean');

    unregisterSecond();
    expect(document.head.querySelector('style[data-hopeui-accent="ocean"]')).toBeNull();
    expect(getStoredTheme()).toBeNull();
  });

  it('keeps stale unregister callbacks inert across unregister and re-register cycles', () => {
    const first = registerAccent(createAccentTheme('#2563EB', { id: 'brand' }));
    expect(initTheme({ defaultTheme: 'dark', defaultAccent: 'brand' })).toEqual({
      theme: 'dark',
      accent: 'brand',
    });
    first();
    expect(document.head.querySelector('style[data-hopeui-accent="brand"]')).toBeNull();

    const second = registerAccent(createAccentTheme('#10B981', { id: 'brand' }));
    first();
    expect(document.head.querySelector('style[data-hopeui-accent="brand"]')).not.toBeNull();
    expect(setAccent('brand').accent).toBe('brand');

    second();
    expect(document.head.querySelector('style[data-hopeui-accent="brand"]')).toBeNull();
  });

  it('supports an explicit target document and rejects reserved ids', () => {
    const doc = document.implementation.createHTMLDocument('target');
    const unregister = registerAccent(createAccentTheme('#F97316', { id: 'sunset' }), {
      document: doc,
    });
    expect(doc.head.querySelector('style[data-hopeui-accent="sunset"]')).not.toBeNull();
    expect(document.head.querySelector('style[data-hopeui-accent="sunset"]')).toBeNull();
    unregister();

    const reserved = { ...createAccentTheme('#F97316', { id: 'sunset' }), id: 'crimson' };
    expect(() => registerAccent(reserved)).toThrowError(
      expect.objectContaining({ code: 'HUI-TOK-ACCENT-002' }),
    );
  });
});
