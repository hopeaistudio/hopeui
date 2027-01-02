import { act, render, renderHook } from '@testing-library/react';
import { createElement, useLayoutEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  useControllableState,
  useDisclosure,
  useEventCallback,
  useIsClient,
  useIsomorphicLayoutEffect,
  useLatest,
  usePrevious,
  useToggle,
} from '../index.js';

describe('useControllableState', () => {
  it('manages internal state in uncontrolled mode and notifies changes', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 1, onChange }));
    expect(result.current[0]).toBe(1);

    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
    expect(onChange).toHaveBeenLastCalledWith(2);

    act(() => result.current[1]((previous) => previous + 10));
    expect(result.current[0]).toBe(12);
    expect(onChange).toHaveBeenLastCalledWith(12);
  });

  it('skips updates that do not change the value', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 'a', onChange }));
    act(() => result.current[1]('a'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('chains functional updates issued in the same tick', () => {
    const { result } = renderHook(() => useControllableState({ defaultValue: 0 }));
    act(() => {
      result.current[1]((value) => value + 1);
      result.current[1]((value) => value + 1);
    });
    expect(result.current[0]).toBe(2);
  });

  it('defers to the controlled value and only reports changes', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }: { value: number }) => useControllableState({ value, defaultValue: 0, onChange }),
      { initialProps: { value: 5 } },
    );
    expect(result.current[0]).toBe(5);

    act(() => result.current[1](6));
    expect(onChange).toHaveBeenCalledWith(6);
    expect(result.current[0]).toBe(5);

    rerender({ value: 6 });
    expect(result.current[0]).toBe(6);
  });

  it('does not pollute controlled state when the parent rejects an update', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableState({ value: 5, defaultValue: 0, onChange }),
    );

    act(() => result.current[1](6));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(6);
    expect(result.current[0]).toBe(5);

    // Retrying the same rejected value must still notify the parent.
    act(() => result.current[1](6));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(6);

    // Functional updaters must receive the committed controlled value (5), not the rejected 6.
    act(() => result.current[1]((previous) => previous + 1));
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange).toHaveBeenLastCalledWith(6);

    // Equal to the committed controlled value is still skipped.
    act(() => result.current[1](5));
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('computes functional updates from the latest committed controlled value', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => {
      const [val, setVal] = useState(10);
      return useControllableState({
        value: val,
        defaultValue: 0,
        onChange: (next) => {
          onChange(next);
          setVal(next);
        },
      });
    });

    act(() => result.current[1]((previous) => previous + 5));
    expect(result.current[0]).toBe(15);
    act(() => result.current[1]((previous) => previous + 5));
    expect(result.current[0]).toBe(20);
    expect(onChange).toHaveBeenNthCalledWith(1, 15);
    expect(onChange).toHaveBeenNthCalledWith(2, 20);
  });

  it('keeps the setter identity stable', () => {
    const { result, rerender } = renderHook(() => useControllableState({ defaultValue: 0 }));
    const first = result.current[1];
    rerender();
    expect(result.current[1]).toBe(first);
  });
});

describe('useDisclosure', () => {
  it('opens, closes, toggles, and sets explicitly', () => {
    const { result } = renderHook(() => useDisclosure());
    expect(result.current.isOpen).toBe(false);
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.setOpen(false));
    expect(result.current.isOpen).toBe(false);
  });

  it('supports defaultOpen and controlled usage', () => {
    expect(renderHook(() => useDisclosure({ defaultOpen: true })).result.current.isOpen).toBe(true);
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useDisclosure({ open: false, onOpenChange }));
    act(() => result.current.toggle());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(result.current.isOpen).toBe(false);
  });
});

describe('useToggle', () => {
  it('toggles and sets the value', () => {
    const { result } = renderHook(() => useToggle());
    expect(result.current[0]).toBe(false);
    act(() => result.current[1]());
    expect(result.current[0]).toBe(true);
    act(() => result.current[2](false));
    expect(result.current[0]).toBe(false);
    expect(renderHook(() => useToggle(true)).result.current[0]).toBe(true);
  });
});

describe('usePrevious', () => {
  it('returns the previous distinct value', () => {
    const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
      initialProps: { value: 'a' },
    });
    expect(result.current).toBeUndefined();
    rerender({ value: 'b' });
    expect(result.current).toBe('a');
    rerender({ value: 'b' });
    expect(result.current).toBe('a');
    rerender({ value: 'c' });
    expect(result.current).toBe('b');
  });
});

describe('useLatest', () => {
  it('tracks the latest committed value with a stable ref', () => {
    const { result, rerender } = renderHook(({ value }) => useLatest(value), {
      initialProps: { value: 1 },
    });
    const ref = result.current;
    expect(ref.current).toBe(1);
    rerender({ value: 2 });
    expect(result.current).toBe(ref);
    expect(ref.current).toBe(2);
  });
});

describe('useEventCallback', () => {
  it('returns a stable function that calls the latest callback', () => {
    const first = vi.fn(() => 'first');
    const second = vi.fn(() => 'second');
    const { result, rerender } = renderHook(({ cb }) => useEventCallback(cb), {
      initialProps: { cb: first as () => string },
    });
    const stable = result.current;
    expect(stable()).toBe('first');
    rerender({ cb: second });
    expect(result.current).toBe(stable);
    expect(stable()).toBe('second');
  });
});

describe('useIsomorphicLayoutEffect', () => {
  it('uses useLayoutEffect in the browser', () => {
    expect(useIsomorphicLayoutEffect).toBe(useLayoutEffect);
    const effect = vi.fn();
    renderHook(() => useIsomorphicLayoutEffect(effect, []));
    expect(effect).toHaveBeenCalledTimes(1);
  });
});

describe('useIsClient', () => {
  it('returns true on the client', () => {
    expect(renderHook(() => useIsClient()).result.current).toBe(true);
  });

  it('returns true after a client render in a component', () => {
    function C() {
      const isClient = useIsClient();
      const [count] = useState(0);
      return createElement('span', null, `${String(isClient)}-${count}`);
    }
    const { container } = render(createElement(C));
    expect(container.textContent).toBe('true-0');
  });
});
