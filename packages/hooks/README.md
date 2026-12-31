# @hopeui/hooks

SSR-safe React 19 hooks for state, timing, DOM, storage, and cross-tab idle session management.

- Zero CSS; the only runtime dependency is `@hopeui/core` (MIT) and `react >=19` is the only peer dependency.
- Every hook is safe to render on the server: browser APIs are only touched inside effects, event handlers, or `useSyncExternalStore` subscriptions, and every subscription is cleaned up.
- The root entry, every subpath barrel, and every hook module ship with a leading `'use client'` directive, so the package works across React Server Component boundaries.
- Every hook is available from the root entry and from its own subpath, for example `@hopeui/hooks/use-idle-logout`.

## Installation

```bash
npm install @hopeui/hooks@^0.2.0
```

## Usage

```tsx
import { useDisclosure, useHotkeys } from '@hopeui/hooks';
// or import a single hook from its subpath:
import { useStorageState } from '@hopeui/hooks/use-storage-state';

function SearchLauncher() {
  const { isOpen, open, close } = useDisclosure();
  useHotkeys('mod+k', open);
  useHotkeys('escape', close, { enabled: isOpen });
  return isOpen ? <SearchDialog onClose={close} /> : null;
}

const isDensity = (value: unknown): value is 'compact' | 'default' =>
  value === 'compact' || value === 'default';

function DensityToggle() {
  const [density, setDensity] = useStorageState('app-density', 'default', {
    validate: isDensity,
  });
  return (
    <button onClick={() => setDensity(density === 'compact' ? 'default' : 'compact')}>
      {density}
    </button>
  );
}
```

## Hooks

| Group           | Hooks                                                                                                                                                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| State           | `useControllableState`, `useDisclosure`, `useToggle`, `usePrevious`, `useLatest`, `useEventCallback`, `useIsomorphicLayoutEffect`, `useIsClient`                                                                                  |
| Time            | `useDebouncedValue`, `useDebouncedCallback`, `useThrottledCallback`, `useInterval`, `useTimeout`                                                                                                                                  |
| Environment/DOM | `useMediaQuery`, `usePrefersReducedMotion`, `usePrefersColorScheme`, `useIsMobile`, `useElementSize`, `useIntersectionObserver`, `useClickOutside`, `useEventListener`, `useHotkeys`, `useDocumentVisibility`, `useNetworkStatus` |
| Storage/sync    | `useStorageState`, `useBroadcastChannel`, `useClipboard`, `useUnsavedChanges`, `useIdle`, `useIdleLogout`                                                                                                                         |

Subpaths use the kebab-case hook name: `@hopeui/hooks/use-controllable-state`, `@hopeui/hooks/use-media-query`, and so on.

## Server rendering and hydration

Hooks that read browser state (`useMediaQuery`, `useIsMobile`, `useDocumentVisibility`, `useNetworkStatus`, `useStorageState`, `useIsClient`, and others) are built on `useSyncExternalStore`. The server render and the hydration render return a documented fallback, and the real value is applied right after hydration, so markup never mismatches.

## `useStorageState`

`useStorageState(key, initialValue, { storage, validate, serialize, deserialize })` persists non-sensitive values in `localStorage` (default) or `sessionStorage` and keeps instances in sync within and across tabs. Storage errors (privacy mode, disabled storage, quota exceeded), serialization errors, corrupted data, and values rejected by `validate` never throw; failed writes keep an in-memory fallback that clears automatically on the next successful write or cross-tab `storage` event. Never store credentials or tokens.

## `useHotkeys`

`useHotkeys(combo, handler, { enabled = true, preventDefault = true, ignoreInputs = true })` registers a `keydown` shortcut on `window`. Combos join modifiers and one key with `+`, for example `mod+k`, `shift+/`, or `escape`. `mod` is the Command key on Apple platforms and Control elsewhere. By default, key presses inside `input`, `textarea`, `select`, and content-editable elements are ignored.

## `useIdleLogout`

```tsx
import { useIdleLogout } from '@hopeui/hooks/use-idle-logout';

function SessionGuard({ signOut }: { signOut: () => void }) {
  const { isWarning, reset } = useIdleLogout({
    timeoutMs: 15 * 60_000,
    warningMs: 60_000,
    onWarn: (remainingMs) => console.info(`Signing out in ${remainingMs / 1000}s`),
    onLogout: signOut,
  });
  return isWarning ? <button onClick={reset}>Stay signed in</button> : null;
}
```

- Activity in any tab (pointer, keyboard, wheel, touch, scroll) is broadcast as `{ type: 'ACTIVITY', ts }` on the `hopeui-idle-sync` `BroadcastChannel` (configurable with `channelName`) and resets the timers of every tab.
- `onWarn(warningMs)` fires after `timeoutMs - warningMs` of inactivity across all tabs; `onLogout()` fires after `timeoutMs`.
- Without `BroadcastChannel`, the hook silently degrades to a single-tab timer.
- The hook never touches credentials; ending the session is entirely up to `onLogout`.

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
