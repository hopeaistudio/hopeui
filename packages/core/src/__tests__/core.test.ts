import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HopeUIError,
  canUseDOM,
  getDocument,
  getStorage,
  getWindow,
  isHopeUIError,
} from '../index.js';

describe('HopeUIError', () => {
  it('carries code, details, name, and a prefixed message', () => {
    const error = new HopeUIError('HUI-TOK-ACCENT-001', 'Invalid color', { input: 'red' });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('HopeUIError');
    expect(error.code).toBe('HUI-TOK-ACCENT-001');
    expect(error.details).toEqual({ input: 'red' });
    expect(error.message).toBe('[HUI-TOK-ACCENT-001] Invalid color');
  });

  it('is detected by brand, optionally narrowed by code', () => {
    const error = new HopeUIError('HUI-UI-HOOK-001', 'Invalid timeout');
    expect(isHopeUIError(error)).toBe(true);
    expect(isHopeUIError(error, 'HUI-UI-HOOK-001')).toBe(true);
    expect(isHopeUIError(error, 'HUI-TOK-ACCENT-001')).toBe(false);
  });

  it('recognizes errors branded by another copy of the package', () => {
    const foreign = Object.assign(new Error('copy'), { code: 'HUI-AI-STREAM-001' });
    Object.defineProperty(foreign, Symbol.for('hopeui.error'), { value: true });
    expect(isHopeUIError(foreign)).toBe(true);
  });

  it('rejects non-branded values', () => {
    expect(isHopeUIError(new Error('plain'))).toBe(false);
    expect(isHopeUIError({ code: 'HUI-X-Y-001' })).toBe(false);
    expect(isHopeUIError(null)).toBe(false);
    expect(isHopeUIError('HUI-X-Y-001')).toBe(false);
    const badCode = {};
    Object.defineProperty(badCode, Symbol.for('hopeui.error'), { value: true });
    expect(isHopeUIError(badCode)).toBe(false);
  });
});

describe('environment guards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('resolves window, document, and storage in a browser-like environment', () => {
    expect(getWindow()).toBe(window);
    expect(getDocument()).toBe(document);
    expect(canUseDOM()).toBe(true);
    expect(getStorage()).toBe(window.localStorage);
    expect(getStorage('session')).toBe(window.sessionStorage);
  });

  it('returns null when storage access throws or is not a Storage implementation', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(getStorage('local')).toBeNull();
    vi.spyOn(window, 'sessionStorage', 'get').mockReturnValue({} as Storage);
    expect(getStorage('session')).toBeNull();
  });

  it('returns null without window or document', () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('document', undefined);
    expect(getWindow()).toBeNull();
    expect(getDocument()).toBeNull();
    expect(canUseDOM()).toBe(false);
    expect(getStorage()).toBeNull();
  });
});
