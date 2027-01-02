// @vitest-environment node
import { createElement, useRef, type ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import * as hooks from '../index.js';

const noop = () => {};

function Probe({ value }: { value: unknown }): ReactElement {
  return createElement('output', null, JSON.stringify(value ?? null));
}

/** One server-render case per exported hook; every hook runs inside a real component. */
const cases: Record<string, () => ReactElement> = {
  useControllableState: () => {
    function C() {
      const [value] = hooks.useControllableState({ defaultValue: 'a' });
      return createElement(Probe, { value });
    }
    return createElement(C);
  },
  useDisclosure: () => {
    function C() {
      return createElement(Probe, { value: hooks.useDisclosure({ defaultOpen: true }).isOpen });
    }
    return createElement(C);
  },
  useToggle: () => {
    function C() {
      return createElement(Probe, { value: hooks.useToggle(true)[0] });
    }
    return createElement(C);
  },
  usePrevious: () => {
    function C() {
      return createElement(Probe, { value: hooks.usePrevious(1) });
    }
    return createElement(C);
  },
  useLatest: () => {
    function C() {
      const ref = hooks.useLatest(5);
      return createElement(Probe, { value: typeof ref });
    }
    return createElement(C);
  },
  useEventCallback: () => {
    function C() {
      const fn = hooks.useEventCallback(() => 1);
      return createElement(Probe, { value: typeof fn });
    }
    return createElement(C);
  },
  useIsomorphicLayoutEffect: () => {
    function C() {
      hooks.useIsomorphicLayoutEffect(() => {
        throw new Error('must not run on the server');
      }, []);
      return createElement(Probe, { value: 'ok' });
    }
    return createElement(C);
  },
  useIsClient: () => {
    function C() {
      return createElement(Probe, { value: hooks.useIsClient() });
    }
    return createElement(C);
  },
  useDebouncedValue: () => {
    function C() {
      return createElement(Probe, { value: hooks.useDebouncedValue('x', 100) });
    }
    return createElement(C);
  },
  useDebouncedCallback: () => {
    function C() {
      const fn = hooks.useDebouncedCallback(noop, 100);
      return createElement(Probe, { value: fn.isPending() });
    }
    return createElement(C);
  },
  useThrottledCallback: () => {
    function C() {
      const fn = hooks.useThrottledCallback(noop, 100);
      return createElement(Probe, { value: typeof fn.cancel });
    }
    return createElement(C);
  },
  useInterval: () => {
    function C() {
      hooks.useInterval(noop, 10);
      return createElement(Probe, { value: 'ok' });
    }
    return createElement(C);
  },
  useTimeout: () => {
    function C() {
      const { clear } = hooks.useTimeout(noop, 10);
      return createElement(Probe, { value: typeof clear });
    }
    return createElement(C);
  },
  useMediaQuery: () => {
    function C() {
      return createElement(Probe, { value: hooks.useMediaQuery('(min-width: 1px)', true) });
    }
    return createElement(C);
  },
  usePrefersReducedMotion: () => {
    function C() {
      return createElement(Probe, { value: hooks.usePrefersReducedMotion() });
    }
    return createElement(C);
  },
  usePrefersColorScheme: () => {
    function C() {
      return createElement(Probe, { value: hooks.usePrefersColorScheme() });
    }
    return createElement(C);
  },
  useIsMobile: () => {
    function C() {
      return createElement(Probe, { value: hooks.useIsMobile() });
    }
    return createElement(C);
  },
  useElementSize: () => {
    function C() {
      const { ref, width, height } = hooks.useElementSize<HTMLDivElement>();
      return createElement('div', { ref }, `${width}x${height}`);
    }
    return createElement(C);
  },
  useIntersectionObserver: () => {
    function C() {
      const { ref, isIntersecting } = hooks.useIntersectionObserver<HTMLDivElement>({
        threshold: [0, 1],
      });
      return createElement('div', { ref }, String(isIntersecting));
    }
    return createElement(C);
  },
  useClickOutside: () => {
    function C() {
      const ref = useRef<HTMLDivElement>(null);
      hooks.useClickOutside(ref, noop);
      return <div ref={ref}>ok</div>;
    }
    return createElement(C);
  },
  useEventListener: () => {
    function C() {
      const ref = useRef<HTMLDivElement>(null);
      hooks.useEventListener('resize', noop);
      hooks.useEventListener('click', noop, ref);
      return <div ref={ref}>ok</div>;
    }
    return createElement(C);
  },
  useHotkeys: () => {
    function C() {
      hooks.useHotkeys('mod+k', noop);
      return createElement(Probe, { value: 'ok' });
    }
    return createElement(C);
  },
  useDocumentVisibility: () => {
    function C() {
      return createElement(Probe, { value: hooks.useDocumentVisibility() });
    }
    return createElement(C);
  },
  useNetworkStatus: () => {
    function C() {
      return createElement(Probe, { value: hooks.useNetworkStatus() });
    }
    return createElement(C);
  },
  useStorageState: () => {
    function C() {
      const [value] = hooks.useStorageState('ssr-key', { count: 1 });
      return createElement(Probe, { value });
    }
    return createElement(C);
  },
  useBroadcastChannel: () => {
    function C() {
      const { post } = hooks.useBroadcastChannel<string>('ssr-channel', noop);
      return createElement(Probe, { value: typeof post });
    }
    return createElement(C);
  },
  useClipboard: () => {
    function C() {
      return createElement(Probe, { value: hooks.useClipboard().copied });
    }
    return createElement(C);
  },
  useUnsavedChanges: () => {
    function C() {
      hooks.useUnsavedChanges(true);
      return createElement(Probe, { value: 'ok' });
    }
    return createElement(C);
  },
  useIdle: () => {
    function C() {
      return createElement(Probe, { value: hooks.useIdle(1000) });
    }
    return createElement(C);
  },
  useIdleLogout: () => {
    function C() {
      const { isWarning } = hooks.useIdleLogout({
        timeoutMs: 1000,
        warningMs: 100,
        onWarn: noop,
        onLogout: noop,
      });
      return createElement(Probe, { value: isWarning });
    }
    return createElement(C);
  },
};

const exportedHookNames = Object.keys(hooks)
  .filter((name) => /^use[A-Z]/.test(name))
  .sort();

describe('server rendering without a DOM', () => {
  it('runs in an environment without window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('covers all 30 exported hooks', () => {
    expect(exportedHookNames).toHaveLength(30);
    expect(Object.keys(cases).sort()).toEqual(exportedHookNames);
  });

  it.each(Object.entries(cases))(
    '%s renders to string without throwing or emitting React useLayoutEffect warnings',
    (_name, render) => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        expect(() => renderToString(render())).not.toThrow();
        expect(errorSpy).not.toHaveBeenCalled();
      } finally {
        errorSpy.mockRestore();
      }
    },
  );

  it('returns server snapshots for environment hooks', () => {
    expect(renderToString(cases.useIsClient())).toContain('false');
    expect(renderToString(cases.useMediaQuery())).toContain('true');
    expect(renderToString(cases.usePrefersColorScheme())).toContain('light');
    expect(renderToString(cases.useDocumentVisibility())).toContain('visible');
    expect(renderToString(cases.useNetworkStatus())).toContain('online');
    expect(renderToString(cases.useStorageState())).toContain('count');
  });

  it.each(exportedHookNames)('subpath entry for %s imports in Node', async (name) => {
    const slug = name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
    const entry = (await import(`../entries/${slug}.ts`)) as Record<string, unknown>;
    expect(typeof entry[name]).toBe('function');
  });
});
