import { act } from '@testing-library/react';

/** Controller for the fake `window.matchMedia` installed by {@link installMatchMedia}. */
export interface MatchMediaController {
  setMatches: (query: string, matches: boolean) => void;
  restore: () => void;
}

/** Installs a controllable `window.matchMedia` implementation. */
export function installMatchMedia(initial: Record<string, boolean> = {}): MatchMediaController {
  const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  const state = new Map<string, boolean>(Object.entries(initial));
  const listeners = new Map<string, Set<() => void>>();

  const matchMedia = (query: string): MediaQueryList =>
    ({
      get matches() {
        return state.get(query) ?? false;
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: () => void) => {
        const set = listeners.get(query) ?? new Set();
        set.add(listener);
        listeners.set(query, set);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        listeners.get(query)?.delete(listener);
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    }) as unknown as MediaQueryList;

  Object.defineProperty(window, 'matchMedia', {
    value: matchMedia,
    configurable: true,
    writable: true,
  });

  return {
    setMatches(query, matches) {
      state.set(query, matches);
      act(() => {
        for (const listener of listeners.get(query) ?? []) {
          listener();
        }
      });
    },
    restore() {
      if (original) {
        Object.defineProperty(window, 'matchMedia', original);
      } else {
        delete (window as { matchMedia?: unknown }).matchMedia;
      }
    },
  };
}

/** In-memory, synchronous `BroadcastChannel` replacement shared by every instance in the test. */
export class MockBroadcastChannel {
  static readonly instances = new Set<MockBroadcastChannel>();
  static readonly posted: Array<{ name: string; message: unknown }> = [];
  static failPost = false;

  readonly name: string;
  onmessage: ((event: MessageEvent) => void) | null = null;
  closed = false;

  constructor(name: string) {
    this.name = name;
    MockBroadcastChannel.instances.add(this);
  }

  static reset(): void {
    MockBroadcastChannel.instances.clear();
    MockBroadcastChannel.posted.length = 0;
    MockBroadcastChannel.failPost = false;
  }

  static open(name: string): MockBroadcastChannel[] {
    return [...MockBroadcastChannel.instances].filter((c) => c.name === name && !c.closed);
  }

  postMessage(message: unknown): void {
    if (this.closed || MockBroadcastChannel.failPost) {
      throw new Error('InvalidStateError');
    }
    MockBroadcastChannel.posted.push({ name: this.name, message });
    for (const other of MockBroadcastChannel.open(this.name)) {
      if (other !== this) {
        other.onmessage?.(new MessageEvent('message', { data: message }));
      }
    }
  }

  close(): void {
    this.closed = true;
    MockBroadcastChannel.instances.delete(this);
  }

  addEventListener(): void {}

  removeEventListener(): void {}
}

/** Defines (or overrides) a configurable property and returns a function that restores it. */
export function overrideProperty(target: object, key: string, value: unknown): () => void {
  const original = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { value, configurable: true, writable: true });
  return () => {
    if (original) {
      Object.defineProperty(target, key, original);
    } else {
      delete (target as Record<string, unknown>)[key];
    }
  };
}

/** Defines a configurable getter and returns a function that restores the original property. */
export function overrideGetter(target: object, key: string, get: () => unknown): () => void {
  const original = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { get, configurable: true });
  return () => {
    if (original) {
      Object.defineProperty(target, key, original);
    } else {
      delete (target as Record<string, unknown>)[key];
    }
  };
}
