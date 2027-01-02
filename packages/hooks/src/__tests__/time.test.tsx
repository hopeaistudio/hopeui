import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useDebouncedCallback,
  useDebouncedValue,
  useInterval,
  useThrottledCallback,
  useTimeout,
} from '../index.js';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDebouncedValue', () => {
  it('updates after the value stops changing', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
      initialProps: { value: 'a' },
    });
    expect(result.current).toBe('a');
    rerender({ value: 'b' });
    act(() => vi.advanceTimersByTime(100));
    rerender({ value: 'c' });
    act(() => vi.advanceTimersByTime(199));
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('c');
  });
});

describe('useDebouncedCallback', () => {
  it('invokes the latest callback with the last arguments after the delay', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(({ cb }) => useDebouncedCallback(cb, 100), {
      initialProps: { cb: first as (value: number) => void },
    });
    act(() => {
      result.current(1);
      result.current(2);
    });
    expect(result.current.isPending()).toBe(true);
    rerender({ cb: second });
    act(() => vi.advanceTimersByTime(100));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith(2);
    expect(result.current.isPending()).toBe(false);
  });

  it('supports cancel and flush', () => {
    const cb = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(cb, 100));
    act(() => result.current('x'));
    act(() => result.current.cancel());
    act(() => vi.advanceTimersByTime(200));
    expect(cb).not.toHaveBeenCalled();

    act(() => result.current('y'));
    act(() => result.current.flush());
    expect(cb).toHaveBeenCalledWith('y');
    act(() => result.current.flush());
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('honors maxWaitMs while calls keep arriving', () => {
    const cb = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(cb, 100, { maxWaitMs: 250 }));
    for (let i = 0; i < 5; i += 1) {
      act(() => {
        result.current(i);
        vi.advanceTimersByTime(60);
      });
    }
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith(4);
  });

  it('cancels pending calls on unmount', () => {
    const cb = vi.fn();
    const { result, unmount } = renderHook(() => useDebouncedCallback(cb, 100));
    act(() => result.current());
    unmount();
    vi.advanceTimersByTime(200);
    expect(cb).not.toHaveBeenCalled();
  });
});

describe('useThrottledCallback', () => {
  it('runs on the leading edge and once on the trailing edge with the latest arguments', () => {
    const cb = vi.fn();
    const { result } = renderHook(() => useThrottledCallback(cb, 100));
    act(() => {
      result.current(1);
      result.current(2);
      result.current(3);
    });
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenLastCalledWith(1);
    act(() => vi.advanceTimersByTime(100));
    expect(cb).toHaveBeenCalledTimes(2);
    expect(cb).toHaveBeenLastCalledWith(3);

    act(() => vi.advanceTimersByTime(100));
    act(() => result.current(4));
    expect(cb).toHaveBeenCalledTimes(3);
  });

  it('cancels the trailing call explicitly and on unmount', () => {
    const cb = vi.fn();
    const { result, unmount } = renderHook(() => useThrottledCallback(cb, 100));
    act(() => {
      result.current('a');
      result.current('b');
      result.current.cancel();
    });
    act(() => vi.advanceTimersByTime(200));
    expect(cb).toHaveBeenCalledTimes(1);

    act(() => {
      result.current('c');
      result.current('d');
    });
    unmount();
    vi.advanceTimersByTime(200);
    expect(cb).toHaveBeenCalledTimes(2);
  });
});

describe('useInterval', () => {
  it('ticks with the latest callback, pauses with null, and clears on unmount', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ cb, delay }: { cb: () => void; delay: number | null }) => useInterval(cb, delay),
      { initialProps: { cb: first, delay: 100 as number | null } },
    );
    act(() => vi.advanceTimersByTime(250));
    expect(first).toHaveBeenCalledTimes(2);

    rerender({ cb: second, delay: 100 });
    act(() => vi.advanceTimersByTime(100));
    expect(second).toHaveBeenCalledTimes(1);

    rerender({ cb: second, delay: null });
    act(() => vi.advanceTimersByTime(500));
    expect(second).toHaveBeenCalledTimes(1);

    rerender({ cb: second, delay: 50 });
    unmount();
    vi.advanceTimersByTime(500);
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('useTimeout', () => {
  it('fires once after the delay', () => {
    const cb = vi.fn();
    renderHook(() => useTimeout(cb, 100));
    act(() => vi.advanceTimersByTime(500));
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('supports clear, reset, and null', () => {
    const cb = vi.fn();
    const { result, rerender } = renderHook(
      ({ delay }: { delay: number | null }) => useTimeout(cb, delay),
      { initialProps: { delay: 100 as number | null } },
    );
    act(() => result.current.clear());
    act(() => vi.advanceTimersByTime(200));
    expect(cb).not.toHaveBeenCalled();

    act(() => result.current.reset());
    act(() => vi.advanceTimersByTime(100));
    expect(cb).toHaveBeenCalledTimes(1);

    rerender({ delay: null });
    act(() => result.current.reset());
    act(() => vi.advanceTimersByTime(500));
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
