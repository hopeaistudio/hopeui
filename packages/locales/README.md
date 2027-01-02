# @hopeui/locales

Typed, standalone locale dictionaries (`en-US`, `zh-CN`) for HopeUI components.

## Install

```bash
pnpm add @hopeui/locales@^0.3.0
```

`@hopeui/locales` ships 244 synchronized keys across 27 namespaces covering `@hopeui/ui`, `@hopeui/shell`, and `@hopeui/ai` with self-contained `HopeLocaleMessages` and `HopeMessages` TypeScript declarations, and can be installed and type-checked without requiring `@hopeui/ui` as a peer dependency.

## Exports

- `@hopeui/locales` -- exports `enUS`, `zhCN`, and types `HopeLocaleMessages`, `HopeMessages`.
- `@hopeui/locales/en-US` -- tree-shakeable `enUS` dictionary subpath.
- `@hopeui/locales/zh-CN` -- tree-shakeable `zhCN` dictionary subpath.

## Usage

Import the root bundle or an individual locale subpath and pass it to `HopeProvider`:

```tsx
import { zhCN } from '@hopeui/locales/zh-CN';
import { HopeProvider } from '@hopeui/ui/provider';

export function App({ children }: { children: React.ReactNode }) {
  return (
    <HopeProvider locale="zh-CN" messages={zhCN}>
      {children}
    </HopeProvider>
  );
}
```

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
