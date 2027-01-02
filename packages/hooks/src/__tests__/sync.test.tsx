import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IDLE_BROADCAST_INTERVAL_MS,
  IDLE_SYNC_CHANNEL,
  useBroadcastChannel,
  useClipboard,
  useIdle,
  useIdleLogout,
  useUnsavedChanges,
  type UseIdleLogoutOptions,
} from '../index.js';
import { MockBroadcastChannel, overrideProperty } from './helpers.js';

const restorers: Array<() => void> = [];

function stubBroadcastChannel(value: unknown): void {
  restorers.push(overrideProperty(globalThis, 'BroadcastChannel', value));
  restorers.push(overrideProperty(window, 'BroadcastChannel', value));
}

beforeEach(() => {
  MockBroadcastChannel.reset();
  stubBroadcastChannel(MockBroadcastChannel);
});

afterEach(() => {
  vi.useRealTimers();
  while (restorers.length > 0) {
    restorers.pop()?.();
  }
});

describe('useBroadcastChannel', () => {
  it('delivers messages to other subscribers but not to the sender', () => {
    const onA = vi.fn();
    const onB = vi.fn();
    const a = renderHook(() => useBroadcastChannel<string>('chat', onA));
    renderHook(() => useBroadcastChannel<string>('chat', onB));
    let ok = false;
    act(() => {
      ok = a.result.current.post('hello');
    });
    expect(ok).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledWith('hello', expect.any(MessageEvent));
  });

  it('closes the channel on unmount and when the name changes', () => {
    const { rerender, unmount } = renderHook(({ name }) => useBroadcastChannel(name), {
      initialProps: { name: 'one' as string | null },
    });
    expect(MockBroadcastChannel.open('one')).toHaveLength(1);
    rerender({ name: 'two' });
    expect(MockBroadcastChannel.open('one')).toHaveLength(0);
    expect(MockBroadcastChannel.open('two')).toHaveLength(1);
    rerender({ name: null });
    expect(MockBroadcastChannel.open('two')).toHaveLength(0);
    unmount();
  });

  it('degrades gracefully when the channel is unavailable or failing', () => {
    const disabled = renderHook(() => useBroadcastChannel(null));
    expect(disabled.result.current.post('x')).toBe(false);

    const working = renderHook(() => useBroadcastChannel('fail'));
    MockBroadcastChannel.failPost = true;
    expect(working.result.current.post('x')).toBe(false);
    MockBroadcastChannel.failPost = false;
    working.unmount();

    stubBroadcastChannel(undefined);
    const missing = renderHook(() => useBroadcastChannel('none'));
    expect(missing.result.current.post('x')).toBe(false);

    stubBroadcastChannel(
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    const throwing = renderHook(() => useBroadcastChannel('blocked'));
    expect(throwing.result.current.post('x')).toBe(false);
  });
});

describe('useClipboard', () => {
  it('copies text and resets the copied flag after the timeout', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    restorers.push(overrideProperty(navigator, 'clipboard', { writeText }));
    const { result, unmount } = renderHook(() => useClipboard({ resetAfterMs: 500 }));
    let ok = false;
    await act(async () => {
      ok = await result.current.copy('secret-free text');
    });
    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith('secret-free text');
    expect(result.current.copied).toBe(true);
    act(() => vi.advanceTimersByTime(500));
    expect(result.current.copied).toBe(false);

    await act(async () => {
      await result.current.copy('again');
    });
    act(() => result.current.reset());
    expect(result.current.copied).toBe(false);
    expect(result.current.error).toBeNull();
    unmount();
  });

  it('reports failures without throwing', async () => {
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error('denied'))
      .mockRejectedValueOnce('plain failure');
    restorers.push(overrideProperty(navigator, 'clipboard', { writeText }));
    const { result } = renderHook(() => useClipboard());
    let ok = true;
    await act(async () => {
      ok = await result.current.copy('x');
    });
    expect(ok).toBe(false);
    expect(result.current.error?.message).toBe('denied');
    await act(async () => {
      await result.current.copy('y');
    });
    expect(result.current.error?.message).toBe('plain failure');
    expect(result.current.copied).toBe(false);
  });

  it('reports a missing Clipboard API', async () => {
    restorers.push(overrideProperty(navigator, 'clipboard', undefined));
    const { result } = renderHook(() => useClipboard());
    let ok = true;
    await act(async () => {
      ok = await result.current.copy('x');
    });
    expect(ok).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it('ignores pending copy settlement after unmount without leaking timers', async () => {
    vi.useFakeTimers();
    let resolveFirst!: () => void;
    let rejectSecond!: (reason?: unknown) => void;
    const writeText = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectSecond = reject;
          }),
      );
    restorers.push(overrideProperty(navigator, 'clipboard', { writeText }));

    const first = renderHook(() => useClipboard({ resetAfterMs: 500 }));
    const firstCopy = first.result.current.copy('unmount-resolve');
    first.unmount();
    resolveFirst();
    await expect(firstCopy).resolves.toBe(true);
    expect(vi.getTimerCount()).toBe(0);

    const second = renderHook(() => useClipboard({ resetAfterMs: 500 }));
    const secondCopy = second.result.current.copy('unmount-reject');
    second.unmount();
    rejectSecond(new Error('late error'));
    await expect(secondCopy).resolves.toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    restorers.push(overrideProperty(navigator, 'clipboard', undefined));
    const missing = renderHook(() => useClipboard());
    const copyAfterUnmount = missing.result.current.copy;
    missing.unmount();
    await expect(copyAfterUnmount('after-unmount')).resolves.toBe(false);
  });

  it('ignores stale concurrent copy calls and reset cancellations', async () => {
    vi.useFakeTimers();
    let rejectSlow!: (reason?: unknown) => void;
    let resolveFast!: () => void;
    let resolveCancelled!: () => void;
    const writeText = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectSlow = reject;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveFast = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveCancelled = resolve;
          }),
      );
    restorers.push(overrideProperty(navigator, 'clipboard', { writeText }));

    const { result, unmount } = renderHook(() => useClipboard({ resetAfterMs: 500 }));
    let slowPromise!: Promise<boolean>;
    let fastPromise!: Promise<boolean>;
    act(() => {
      slowPromise = result.current.copy('first');
      fastPromise = result.current.copy('second');
    });

    await act(async () => {
      resolveFast();
      await expect(fastPromise).resolves.toBe(true);
    });
    expect(result.current.copied).toBe(true);
    expect(result.current.error).toBeNull();

    // Stale rejection from the earlier call must not overwrite the newer successful copy.
    await act(async () => {
      rejectSlow(new Error('stale failure'));
      await expect(slowPromise).resolves.toBe(false);
    });
    expect(result.current.copied).toBe(true);
    expect(result.current.error).toBeNull();

    // Calling reset() while a copy is pending prevents the late resolution from flipping copied.
    let cancelledPromise!: Promise<boolean>;
    act(() => {
      cancelledPromise = result.current.copy('third');
      result.current.reset();
    });
    await act(async () => {
      resolveCancelled();
      await expect(cancelledPromise).resolves.toBe(true);
    });
    expect(result.current.copied).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    unmount();
  });
});

describe('useUnsavedChanges', () => {
  it('blocks unload only while there are unsaved changes', () => {
    const { rerender, unmount } = renderHook(({ dirty }) => useUnsavedChanges(dirty), {
      initialProps: { dirty: true },
    });
    const blocked = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(blocked);
    expect(blocked.defaultPrevented).toBe(true);

    rerender({ dirty: false });
    const allowed = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(allowed);
    expect(allowed.defaultPrevented).toBe(false);
    unmount();
  });
});

describe('useIdle', () => {
  it('becomes idle after the timeout and resets on activity', () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useIdle(1000));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(true);
    act(() => {
      window.dispatchEvent(new Event('keydown'));
    });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(999));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    unmount();
  });

  it('supports custom events and an initial idle state', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useIdle(500, { events: ['custom-activity'], initialIdle: true }),
    );
    expect(result.current).toBe(true);
    act(() => {
      window.dispatchEvent(new Event('custom-activity'));
    });
    expect(result.current).toBe(false);
    act(() => {
      window.dispatchEvent(new Event('keydown'));
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toBe(true);
  });
});

function renderIdleLogout(overrides: Partial<UseIdleLogoutOptions> = {}) {
  const onWarn = vi.fn();
  const onLogout = vi.fn();
  const view = renderHook(
    (props: Partial<UseIdleLogoutOptions>) =>
      useIdleLogout({ timeoutMs: 10_000, warningMs: 2_000, onWarn, onLogout, ...props }),
    { initialProps: overrides },
  );
  return { onWarn, onLogout, ...view };
}

function activity(eventName = 'pointerdown'): void {
  act(() => {
    window.dispatchEvent(new Event(eventName));
  });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('useIdleLogout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('warns warningMs before the timeout and logs out at the timeout', () => {
    const { result, onWarn, onLogout } = renderIdleLogout();
    advance(7_999);
    expect(onWarn).not.toHaveBeenCalled();
    advance(1);
    expect(onWarn).toHaveBeenCalledWith(2_000);
    expect(result.current.isWarning).toBe(true);
    advance(1_999);
    expect(onLogout).not.toHaveBeenCalled();
    advance(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(result.current.isWarning).toBe(false);
  });

  it('ends the warning on activity and stays inert after logout', () => {
    const { result, onWarn, onLogout } = renderIdleLogout();
    advance(8_000);
    expect(result.current.isWarning).toBe(true);
    activity();
    expect(result.current.isWarning).toBe(false);
    advance(9_999);
    expect(onLogout).not.toHaveBeenCalled();
    advance(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onWarn).toHaveBeenCalledTimes(2);

    activity();
    act(() => result.current.reset());
    advance(20_000);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('broadcasts activity and lets any tab reset the timers of all tabs', () => {
    const tabA = renderIdleLogout({ events: ['activity-a'] });
    const tabB = renderIdleLogout({ events: ['activity-b'] });
    expect(MockBroadcastChannel.open(IDLE_SYNC_CHANNEL)).toHaveLength(2);

    advance(8_000);
    expect(tabA.onWarn).toHaveBeenCalledTimes(1);
    expect(tabB.onWarn).toHaveBeenCalledTimes(1);
    expect(tabB.result.current.isWarning).toBe(true);

    activity('activity-a');
    expect(MockBroadcastChannel.posted).toHaveLength(1);
    const [{ name, message }] = MockBroadcastChannel.posted;
    expect(name).toBe(IDLE_SYNC_CHANNEL);
    expect(message).toEqual({ type: 'ACTIVITY', ts: expect.any(Number) });
    expect(tabB.result.current.isWarning).toBe(false);

    advance(9_000);
    expect(tabA.onLogout).not.toHaveBeenCalled();
    expect(tabB.onLogout).not.toHaveBeenCalled();

    activity('activity-b');
    advance(9_999);
    expect(tabA.onLogout).not.toHaveBeenCalled();
    expect(tabB.onLogout).not.toHaveBeenCalled();
    advance(1);
    expect(tabA.onLogout).toHaveBeenCalledTimes(1);
    expect(tabB.onLogout).toHaveBeenCalledTimes(1);
  });

  it('throttles broadcasts to one leading and one trailing message per interval', () => {
    renderIdleLogout({ events: ['activity-a'] });
    const listener = new MockBroadcastChannel(IDLE_SYNC_CHANNEL);
    const received = vi.fn();
    listener.onmessage = received;
    activity('activity-a');
    activity('activity-a');
    activity('activity-a');
    expect(received).toHaveBeenCalledTimes(1);
    advance(IDLE_BROADCAST_INTERVAL_MS);
    expect(received).toHaveBeenCalledTimes(2);
    advance(IDLE_BROADCAST_INTERVAL_MS);
    activity('activity-a');
    expect(received).toHaveBeenCalledTimes(3);
  });

  it('ignores unrelated messages on the channel', () => {
    const { onLogout } = renderIdleLogout();
    const intruder = new MockBroadcastChannel(IDLE_SYNC_CHANNEL);
    advance(9_000);
    act(() => {
      intruder.postMessage({ type: 'LOGOUT', ts: Date.now() });
      intruder.postMessage({ type: 'ACTIVITY', ts: 'now' });
      intruder.postMessage(null);
    });
    advance(1_000);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('falls back to a local timer without BroadcastChannel', () => {
    stubBroadcastChannel(undefined);
    const { onLogout, result } = renderIdleLogout();
    advance(5_000);
    act(() => result.current.reset());
    advance(9_999);
    expect(onLogout).not.toHaveBeenCalled();
    advance(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('falls back to a local timer when the channel cannot be opened or posted to', () => {
    stubBroadcastChannel(
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    const blocked = renderIdleLogout();
    activity();
    advance(10_000);
    expect(blocked.onLogout).toHaveBeenCalledTimes(1);
    blocked.unmount();

    stubBroadcastChannel(MockBroadcastChannel);
    MockBroadcastChannel.failPost = true;
    const failing = renderIdleLogout();
    expect(() => activity()).not.toThrow();
    advance(10_000);
    expect(failing.onLogout).toHaveBeenCalledTimes(1);
  });

  it('keeps the timer local when channelName is null', () => {
    const { onLogout } = renderIdleLogout({ channelName: null });
    expect(MockBroadcastChannel.open(IDLE_SYNC_CHANNEL)).toHaveLength(0);
    activity();
    expect(MockBroadcastChannel.posted).toHaveLength(0);
    advance(10_000);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('uses a custom channel name', () => {
    renderIdleLogout({ channelName: 'custom-idle' });
    expect(MockBroadcastChannel.open('custom-idle')).toHaveLength(1);
  });

  it('does nothing when disabled, even with an invalid timeout', () => {
    const disabled = renderIdleLogout({ enabled: false });
    const disabledInvalid = renderIdleLogout({ enabled: false, timeoutMs: 0 });
    advance(60_000);
    for (const view of [disabled, disabledInvalid]) {
      expect(view.onLogout).not.toHaveBeenCalled();
      expect(view.onWarn).not.toHaveBeenCalled();
      act(() => view.result.current.reset());
    }
  });

  it.each([[0], [-1], [Number.NaN], [Number.POSITIVE_INFINITY]])(
    'throws HUI-UI-HOOK-001 for an invalid timeout (%s) while enabled',
    (timeoutMs) => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => renderIdleLogout({ timeoutMs })).toThrowError(
        expect.objectContaining({ code: 'HUI-UI-HOOK-001' }),
      );
      consoleError.mockRestore();
    },
  );

  it('clamps the warning window and supports disabling the warning', () => {
    const clamped = renderIdleLogout({ timeoutMs: 1_000, warningMs: 5_000 });
    advance(0);
    expect(clamped.onWarn).toHaveBeenCalledWith(1_000);
    clamped.unmount();

    const noWarning = renderIdleLogout({ warningMs: 0 });
    const invalidWarning = renderIdleLogout({ warningMs: Number.POSITIVE_INFINITY });
    advance(10_000);
    expect(noWarning.onWarn).not.toHaveBeenCalled();
    expect(noWarning.onLogout).toHaveBeenCalledTimes(1);
    expect(invalidWarning.onWarn).not.toHaveBeenCalled();
  });

  it('works without an onWarn callback and resets the warning when options change', () => {
    const onLogout = vi.fn();
    const { result, rerender } = renderHook(
      ({ timeoutMs }) => useIdleLogout({ timeoutMs, warningMs: 500, onLogout }),
      { initialProps: { timeoutMs: 1_000 } },
    );
    advance(500);
    expect(result.current.isWarning).toBe(true);
    rerender({ timeoutMs: 2_000 });
    expect(result.current.isWarning).toBe(false);
    advance(2_000);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('releases timers and the channel on unmount', () => {
    const { onLogout, unmount } = renderIdleLogout({ events: ['activity-a'] });
    activity('activity-a');
    activity('activity-a');
    unmount();
    expect(MockBroadcastChannel.open(IDLE_SYNC_CHANNEL)).toHaveLength(0);
    advance(60_000);
    expect(onLogout).not.toHaveBeenCalled();
    expect(MockBroadcastChannel.posted).toHaveLength(1);
  });
});
