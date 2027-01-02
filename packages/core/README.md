# @hopeui/core

Framework-free foundation shared by every HopeUI package. It has zero runtime dependencies and no React dependency.

## Installation

```bash
npm install @hopeui/core@^0.3.0
```

## Coded errors

Every HopeUI runtime error is a `HopeUIError` with a stable `code` such as `HUI-TOK-ACCENT-001` and optional `details`.

```ts
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { createAccentTheme } from '@hopeui/tokens/accent';

try {
  createAccentTheme('not-a-color', { id: 'brand' });
} catch (error) {
  if (isHopeUIError(error, 'HUI-TOK-ACCENT-001')) {
    // Handle the invalid color input.
  }
}

const customError = new HopeUIError('HUI-APP-CONFIG-001', 'Invalid configuration', {
  field: 'endpoint',
});
```

Prefer `isHopeUIError(value, code?)` over `instanceof`: it recognizes errors created by any copy of this package.

## SSR-safe environment guards

| Function                                  | Returns                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `getWindow()`                             | `window`, or `null` outside the browser                                                  |
| `getDocument()`                           | `document`, or `null` outside the browser                                                |
| `canUseDOM()`                             | `true` when both `window` and `document` exist                                           |
| `getStorage(kind?: 'local' \| 'session')` | `localStorage` (default) / `sessionStorage`, or `null` when unavailable or access throws |

Call these from effects, event handlers, or subscriptions, never during render.

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
