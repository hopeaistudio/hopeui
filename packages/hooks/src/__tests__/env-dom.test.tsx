import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { createElement, useRef, type RefObject } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MOBILE_QUERY,
  useClickOutside,
  useDocumentVisibility,
  useElementSize,
  useEventListener,
  useIntersectionObserver,
  useIsMobile,
  useMediaQuery,
  useNetworkStatus,
  usePrefersColorScheme,
  usePrefersReducedMotion,
} from '../index.js';
import { installMatchMedia, overrideGetter, overrideProperty } from './helpers.js';

const restorers: Array<() => void> = [];

afterEach(() => {
  while (restorers.length > 0) {
    restorers.pop()?.();
  }
});

describe('useMediaQuery and derived hooks', () => {
  it('reports matches and updates on change events', () => {
    const media = installMatchMedia({ '(min-width: 600px)': true });
    restorers.push(media.restore);
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 600px)'));
    expect(result.current).toBe(true);
    media.setMatches('(min-width: 600px)', false);
    expect(result.current).toBe(false);
    unmount();
  });

  it('falls back when matchMedia is missing or throws', () => {
    restorers.push(overrideProperty(window, 'matchMedia', undefined));
    expect(renderHook(() => useMediaQuery('(x)')).result.current).toBe(false);
    expect(renderHook(() => useMediaQuery('(x)', true)).result.current).toBe(true);

    restorers.push(
      overrideProperty(window, 'matchMedia', () => {
        throw new SyntaxError('invalid query');
      }),
    );
    expect(renderHook(() => useMediaQuery('(broken')).result.current).toBe(false);
  });

  it('derives reduced motion, color scheme, and mobile state', () => {
    const media = installMatchMedia({
      '(prefers-reduced-motion: reduce)': true,
      '(prefers-color-scheme: dark)': false,
      [MOBILE_QUERY]: true,
    });
    restorers.push(media.restore);
    expect(MOBILE_QUERY).toBe('(max-width: 767px)');
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(true);
    const scheme = renderHook(() => usePrefersColorScheme());
    expect(scheme.result.current).toBe('light');
    media.setMatches('(prefers-color-scheme: dark)', true);
    expect(scheme.result.current).toBe('dark');
    expect(renderHook(() => useIsMobile()).result.current).toBe(true);
    expect(renderHook(() => useIsMobile('(max-width: 100px)')).result.current).toBe(false);
  });
});

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly callback: ResizeObserverCallback;
  observed: Element[] = [];
  disconnected = false;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.instances.push(this);
  }

  observe(element: Element): void {
    this.observed.push(element);
  }

  unobserve(): void {}

  disconnect(): void {
    this.disconnected = true;
  }

  emit(entries: Array<{ width: number; height: number }>): void {
    act(() => {
      this.callback(
        entries.map(
          ({ width, height }) => ({ contentRect: { width, height } }) as ResizeObserverEntry,
        ),
        this as unknown as ResizeObserver,
      );
    });
  }
}

function SizeProbe() {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  return createElement('div', { ref, 'data-testid': 'box' }, `${width}x${height}`);
}

describe('useElementSize', () => {
  it('measures the element with ResizeObserver and disconnects on unmount', () => {
    FakeResizeObserver.instances = [];
    restorers.push(overrideProperty(window, 'ResizeObserver', FakeResizeObserver));
    restorers.push(overrideProperty(globalThis, 'ResizeObserver', FakeResizeObserver));
    const { getByTestId, unmount } = render(createElement(SizeProbe));
    const box = getByTestId('box');
    expect(box.textContent).toBe('0x0');
    const observer = FakeResizeObserver.instances.at(-1);
    expect(observer?.observed).toContain(box);
    observer?.emit([{ width: 120, height: 40 }]);
    expect(box.textContent).toBe('120x40');
    observer?.emit([{ width: 120, height: 40 }]);
    observer?.emit([]);
    expect(box.textContent).toBe('120x40');
    unmount();
    expect(observer?.disconnected).toBe(true);
  });

  it('stays at zero without ResizeObserver', () => {
    restorers.push(overrideProperty(window, 'ResizeObserver', undefined));
    restorers.push(overrideProperty(globalThis, 'ResizeObserver', undefined));
    const { getByTestId } = render(createElement(SizeProbe));
    expect(getByTestId('box').textContent).toBe('0x0');
  });
});

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly callback: IntersectionObserverCallback;
  readonly options: IntersectionObserverInit | undefined;
  observed: Element[] = [];
  disconnected = false;

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.options = options;
    FakeIntersectionObserver.instances.push(this);
  }

  observe(element: Element): void {
    this.observed.push(element);
  }

  unobserve(): void {}

  disconnect(): void {
    this.disconnected = true;
  }

  emit(entries: Array<Partial<IntersectionObserverEntry>>): void {
    act(() => {
      this.callback(
        entries as IntersectionObserverEntry[],
        this as unknown as IntersectionObserver,
      );
    });
  }
}

function IntersectionProbe({
  once,
  threshold,
  targetKey = 'first',
  attached = true,
}: {
  once?: boolean;
  threshold?: number | number[];
  targetKey?: string;
  attached?: boolean;
}) {
  const { ref, isIntersecting, entry } = useIntersectionObserver<HTMLDivElement>({
    once,
    threshold,
    rootMargin: '10px',
  });
  return createElement(
    'div',
    null,
    createElement(
      'output',
      { 'data-testid': 'status' },
      `${String(isIntersecting)}:${entry ? 'entry' : 'none'}`,
    ),
    attached
      ? createElement(
          'div',
          { key: targetKey, ref, 'data-testid': 'target' },
          `${String(isIntersecting)}:${entry ? 'entry' : 'none'}`,
        )
      : null,
  );
}

describe('useIntersectionObserver', () => {
  it('reports intersection changes and passes options', () => {
    FakeIntersectionObserver.instances = [];
    restorers.push(overrideProperty(window, 'IntersectionObserver', FakeIntersectionObserver));
    restorers.push(overrideProperty(globalThis, 'IntersectionObserver', FakeIntersectionObserver));
    const { getByTestId, unmount } = render(
      createElement(IntersectionProbe, { threshold: [0, 0.5] }),
    );
    const target = getByTestId('target');
    expect(target.textContent).toBe('false:none');
    const observer = FakeIntersectionObserver.instances.at(-1);
    expect(observer?.options).toMatchObject({ rootMargin: '10px', threshold: [0, 0.5] });
    observer?.emit([]);
    expect(target.textContent).toBe('false:none');
    observer?.emit([{ isIntersecting: true }]);
    expect(target.textContent).toBe('true:entry');
    observer?.emit([{ isIntersecting: false }]);
    expect(target.textContent).toBe('false:entry');
    unmount();
    expect(observer?.disconnected).toBe(true);
  });

  it('stops observing after the first intersection with once', () => {
    FakeIntersectionObserver.instances = [];
    restorers.push(overrideProperty(window, 'IntersectionObserver', FakeIntersectionObserver));
    restorers.push(overrideProperty(globalThis, 'IntersectionObserver', FakeIntersectionObserver));
    const { getByTestId } = render(createElement(IntersectionProbe, { once: true }));
    const observer = FakeIntersectionObserver.instances.at(-1);
    expect(observer?.options?.threshold).toEqual([0]);
    observer?.emit([{ isIntersecting: true }]);
    expect(observer?.disconnected).toBe(true);
    expect(getByTestId('target').textContent).toBe('true:entry');
  });

  it('resumes observing when ref switches to a new element under once and resets on detach', () => {
    FakeIntersectionObserver.instances = [];
    restorers.push(overrideProperty(window, 'IntersectionObserver', FakeIntersectionObserver));
    restorers.push(overrideProperty(globalThis, 'IntersectionObserver', FakeIntersectionObserver));
    const { getByTestId, rerender } = render(
      createElement(IntersectionProbe, { once: true, targetKey: 'first' }),
    );
    const firstNode = getByTestId('target');
    const firstObserver = FakeIntersectionObserver.instances.at(-1);
    expect(firstObserver?.observed).toEqual([firstNode]);

    firstObserver?.emit([{ target: firstNode, isIntersecting: true }]);
    expect(firstObserver?.disconnected).toBe(true);
    expect(getByTestId('status').textContent).toBe('true:entry');

    // Switching ref to a second element must unfreeze and observe the new element.
    rerender(createElement(IntersectionProbe, { once: true, targetKey: 'second' }));
    const secondNode = getByTestId('target');
    expect(secondNode).not.toBe(firstNode);
    expect(getByTestId('status').textContent).toBe('false:none');
    const secondObserver = FakeIntersectionObserver.instances.at(-1);
    expect(secondObserver).not.toBe(firstObserver);
    expect(secondObserver?.disconnected).toBe(false);
    expect(secondObserver?.observed).toEqual([secondNode]);

    // An entry for a different target must be ignored.
    secondObserver?.emit([{ target: firstNode, isIntersecting: true }]);
    expect(getByTestId('status').textContent).toBe('false:none');

    // Intersecting the second element updates state and freezes again.
    secondObserver?.emit([{ target: secondNode, isIntersecting: true }]);
    expect(getByTestId('status').textContent).toBe('true:entry');
    expect(secondObserver?.disconnected).toBe(true);

    // Detaching the ref clears the stale entry.
    rerender(
      createElement(IntersectionProbe, { once: true, targetKey: 'second', attached: false }),
    );
    expect(getByTestId('status').textContent).toBe('false:none');
  });

  it('does nothing without IntersectionObserver', () => {
    restorers.push(overrideProperty(window, 'IntersectionObserver', undefined));
    restorers.push(overrideProperty(globalThis, 'IntersectionObserver', undefined));
    const { getByTestId } = render(createElement(IntersectionProbe, {}));
    expect(getByTestId('target').textContent).toBe('false:none');
  });
});

function ClickOutsideProbe({
  onOutside,
  enabled,
  multiple,
}: {
  onOutside: (event: PointerEvent) => void;
  enabled?: boolean;
  multiple?: boolean;
}) {
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLDivElement>(null);
  const refs: RefObject<Element | null> | Array<RefObject<Element | null>> = multiple
    ? [first, second]
    : first;
  useClickOutside(refs, onOutside, { enabled });
  return (
    <div>
      <div ref={first} data-testid="first">
        <span>x</span>
      </div>
      <div ref={second} data-testid="second" />
      <div data-testid="outside" />
    </div>
  );
}

describe('useClickOutside', () => {
  it('fires only for presses outside the referenced element', () => {
    const onOutside = vi.fn();
    const { getByTestId } = render(createElement(ClickOutsideProbe, { onOutside }));
    fireEvent.pointerDown(getByTestId('first').firstChild as Element);
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerDown(getByTestId('second'));
    fireEvent.pointerDown(getByTestId('outside'));
    expect(onOutside).toHaveBeenCalledTimes(2);
  });

  it('accepts several refs and can be disabled', () => {
    const onOutside = vi.fn();
    const { getByTestId, rerender } = render(
      createElement(ClickOutsideProbe, { onOutside, multiple: true }),
    );
    fireEvent.pointerDown(getByTestId('second'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerDown(getByTestId('outside'));
    expect(onOutside).toHaveBeenCalledTimes(1);

    rerender(createElement(ClickOutsideProbe, { onOutside, multiple: true, enabled: false }));
    fireEvent.pointerDown(getByTestId('outside'));
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('ignores events without a target', () => {
    const onOutside = vi.fn();
    render(createElement(ClickOutsideProbe, { onOutside }));
    const event = new Event('pointerdown');
    Object.defineProperty(event, 'target', { value: null });
    document.dispatchEvent(event);
    expect(onOutside).not.toHaveBeenCalled();
  });
});

describe('useEventListener', () => {
  it('listens on window by default and uses the latest handler', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ cb }) => useEventListener('resize', cb), {
      initialProps: { cb: first as (event: UIEvent) => void },
    });
    fireEvent(window, new Event('resize'));
    expect(first).toHaveBeenCalledTimes(1);
    rerender({ cb: second });
    fireEvent(window, new Event('resize'));
    expect(second).toHaveBeenCalledTimes(1);
    unmount();
    fireEvent(window, new Event('resize'));
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('supports element, ref, and document targets', () => {
    const element = document.createElement('button');
    document.body.append(element);
    const onElement = vi.fn();
    const onRef = vi.fn();
    const onDocument = vi.fn();
    const ref = { current: element };
    renderHook(() => {
      useEventListener('click', onElement, element);
      useEventListener('click', onRef, ref);
      useEventListener('visibilitychange', onDocument, document);
    });
    fireEvent.click(element);
    fireEvent(document, new Event('visibilitychange'));
    expect(onElement).toHaveBeenCalledTimes(1);
    expect(onRef).toHaveBeenCalledTimes(1);
    expect(onDocument).toHaveBeenCalledTimes(1);
    element.remove();
  });

  it('respects null targets, empty refs, enabled, and once', () => {
    const handler = vi.fn();
    const onceHandler = vi.fn();
    renderHook(() => {
      useEventListener('focus', handler, null);
      useEventListener('focus', handler, { current: null });
      useEventListener('focus', handler, undefined, { enabled: false });
      useEventListener('focus', onceHandler, undefined, { once: true, capture: true });
    });
    fireEvent(window, new Event('focus'));
    fireEvent(window, new Event('focus'));
    expect(handler).not.toHaveBeenCalled();
    expect(onceHandler).toHaveBeenCalledTimes(1);
  });

  it('ignores targets without addEventListener', () => {
    const handler = vi.fn();
    const fake = {} as EventTarget;
    expect(() => renderHook(() => useEventListener('x', handler, fake))).not.toThrow();
  });
});

describe('useDocumentVisibility', () => {
  it('tracks visibilitychange events', () => {
    let state: DocumentVisibilityState = 'visible';
    restorers.push(overrideGetter(document, 'visibilityState', () => state));
    const { result, unmount } = renderHook(() => useDocumentVisibility());
    expect(result.current).toBe('visible');
    state = 'hidden';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current).toBe('hidden');
    unmount();
  });
});

describe('useNetworkStatus', () => {
  it('tracks online and offline events', () => {
    let online = true;
    restorers.push(overrideGetter(navigator, 'onLine', () => online));
    const { result, unmount } = renderHook(() => useNetworkStatus());
    expect(result.current).toEqual({ online: true });
    const first = result.current;
    online = false;
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current).toEqual({ online: false });
    expect(result.current).not.toBe(first);
    online = true;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current.online).toBe(true);
    unmount();
  });
});
