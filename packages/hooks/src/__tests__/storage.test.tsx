import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStorageState } from '../index.js';
import { overrideGetter } from './helpers.js';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const restorers: Array<() => void> = [];

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  while (restorers.length > 0) {
    restorers.pop()?.();
  }
});

describe('useStorageState', () => {
  it('returns the initial value and persists updates as JSON', () => {
    const { result } = renderHook(() => useStorageState('prefs', { dense: false }));
    expect(result.current[0]).toEqual({ dense: false });
    act(() => result.current[1]({ dense: true }));
    expect(result.current[0]).toEqual({ dense: true });
    expect(window.localStorage.getItem('prefs')).toBe('{"dense":true}');
  });

  it('reads an existing value and applies functional updates', () => {
    window.localStorage.setItem('count', '5');
    const { result } = renderHook(() => useStorageState('count', 0));
    expect(result.current[0]).toBe(5);
    act(() => {
      result.current[1]((value) => value + 1);
      result.current[1]((value) => value + 1);
    });
    expect(result.current[0]).toBe(7);
  });

  it('removes the key and falls back to the initial value', () => {
    window.localStorage.setItem('name', '"stored"');
    const { result } = renderHook(() => useStorageState('name', 'initial'));
    expect(result.current[0]).toBe('stored');
    act(() => result.current[2]());
    expect(result.current[0]).toBe('initial');
    expect(window.localStorage.getItem('name')).toBeNull();
  });

  it('silently falls back when the stored JSON is corrupted', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    window.localStorage.setItem('broken', '{not json');
    const { result } = renderHook(() => useStorageState('broken', { ok: true }));
    expect(result.current[0]).toEqual({ ok: true });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('rejects stored values that fail validation', () => {
    window.localStorage.setItem('tags', '[1,2]');
    const { result } = renderHook(() =>
      useStorageState<string[]>('tags', ['default'], { validate: isStringArray }),
    );
    expect(result.current[0]).toEqual(['default']);
    act(() => result.current[1](['a']));
    expect(result.current[0]).toEqual(['a']);
  });

  it('silently falls back when storage reads and writes throw', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const { result } = renderHook(() => useStorageState('throws', 1));
    expect(result.current[0]).toBe(1);

    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
    act(() => result.current[1]((value) => value * 10));
    expect(result.current[0]).toBe(20);
    act(() => result.current[2]());
    expect(result.current[0]).toBe(1);
  });

  it('silently falls back when accessing the storage object throws', () => {
    restorers.push(
      overrideGetter(window, 'localStorage', () => {
        throw new DOMException('blocked', 'SecurityError');
      }),
    );
    const { result } = renderHook(() => useStorageState('blocked', 'initial'));
    expect(result.current[0]).toBe('initial');
    act(() => result.current[1]('memory'));
    expect(result.current[0]).toBe('memory');
  });

  it('keeps instances with the same key in sync within the tab', () => {
    const first = renderHook(() => useStorageState('shared', 'a'));
    const second = renderHook(() => useStorageState('shared', 'a'));
    act(() => first.result.current[1]('b'));
    expect(second.result.current[0]).toBe('b');
  });

  it('reacts to storage events from other tabs', () => {
    const { result } = renderHook(() => useStorageState('remote', 'a'));
    window.localStorage.setItem('remote', '"b"');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    });
    expect(result.current[0]).toBe('a');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'remote' }));
    });
    expect(result.current[0]).toBe('b');
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expect(result.current[0]).toBe('a');
  });

  it('supports sessionStorage and custom serializers', () => {
    const { result } = renderHook(() =>
      useStorageState('session-date', new Date(0), {
        storage: 'session',
        serialize: (value) => String(value.getTime()),
        deserialize: (raw) => new Date(Number(raw)),
      }),
    );
    act(() => result.current[1](new Date(1000)));
    expect(window.sessionStorage.getItem('session-date')).toBe('1000');
    expect(window.localStorage.getItem('session-date')).toBeNull();
    expect(result.current[0].getTime()).toBe(1000);
  });

  it('removes the key when the serializer produces no string', () => {
    window.localStorage.setItem('maybe', '"x"');
    const { result } = renderHook(() => useStorageState<string | undefined>('maybe', 'fallback'));
    act(() => result.current[1](undefined));
    expect(window.localStorage.getItem('maybe')).toBeNull();
    expect(result.current[0]).toBe('fallback');
  });

  it('switches to the new key when the key changes', () => {
    window.localStorage.setItem('k1', '1');
    window.localStorage.setItem('k2', '2');
    const { result, rerender } = renderHook(({ k }) => useStorageState(k, 0), {
      initialProps: { k: 'k1' },
    });
    expect(result.current[0]).toBe(1);
    rerender({ k: 'k2' });
    expect(result.current[0]).toBe(2);
  });

  it('falls back to in-memory state without throwing when serialize throws', () => {
    const serialize = vi.fn((value: string) => {
      if (value === 'unserializable') {
        throw new Error('Cannot serialize');
      }
      return JSON.stringify(value);
    });
    const { result } = renderHook(() =>
      useStorageState<string>('ser-err', 'initial', { serialize }),
    );

    expect(() => {
      act(() => result.current[1]('unserializable'));
    }).not.toThrow();
    expect(result.current[0]).toBe('unserializable');
    expect(window.localStorage.getItem('ser-err')).toBeNull();

    // Functional updates see the in-memory fallback and recover once serialization succeeds.
    act(() => result.current[1]((previous) => `${previous}-fixed`));
    expect(result.current[0]).toBe('unserializable-fixed');
    expect(window.localStorage.getItem('ser-err')).toBe('"unserializable-fixed"');
  });

  it('clears an in-memory fallback override when a cross-tab storage event fires', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const { result } = renderHook(() => useStorageState('cross-tab-recover', 'initial'));

    act(() => result.current[1]('local-fallback'));
    expect(result.current[0]).toBe('local-fallback');
    expect(window.localStorage.getItem('cross-tab-recover')).toBeNull();
    setItemSpy.mockRestore();

    // Another tab writes to the key and triggers a cross-tab storage event.
    window.localStorage.setItem('cross-tab-recover', '"from-other-tab"');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'cross-tab-recover' }));
    });
    expect(result.current[0]).toBe('from-other-tab');

    // A storage clear (key: null) also clears an active in-memory override.
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    act(() => result.current[1]('stale-fallback'));
    expect(result.current[0]).toBe('stale-fallback');

    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expect(result.current[0]).toBe('initial');
  });
});
