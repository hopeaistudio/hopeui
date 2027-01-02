import { afterEach } from 'vitest';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

// React Testing Library only auto-cleans when Vitest globals are enabled, so register it here.
// The server-rendering test file runs in the Node environment without a DOM and skips this.
if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => {
    cleanup();
  });

  const isUsable = (name: 'localStorage' | 'sessionStorage'): boolean => {
    try {
      return typeof window[name]?.getItem === 'function';
    } catch {
      return false;
    }
  };

  for (const name of ['localStorage', 'sessionStorage'] as const) {
    if (!isUsable(name)) {
      const storage = createMemoryStorage();
      Object.defineProperty(window, name, { value: storage, configurable: true, writable: true });
      Object.defineProperty(globalThis, name, {
        value: storage,
        configurable: true,
        writable: true,
      });
    }
  }
}
