# Third-Party Notices

`@hopeui/ai` is licensed under the MIT License (see `LICENSE`).

## Core Runtime Dependencies

All core runtime dependencies of `@hopeui/ai` are licensed under the MIT License:

- `@hopeui/core`: MIT License (first-party, zero external dependencies)
- `@ag-ui/core`: MIT License
- `eventsource-parser`: MIT License
- `fast-json-patch`: MIT License
- `hast-util-to-jsx-runtime`: MIT License
- `react-markdown`: MIT License
- `rehype-sanitize`: MIT License
- `remark-gfm`: MIT License
- `shiki`: MIT License
- `untruncate-json`: MIT License

## Optional Math Peer Dependencies

If you opt into math rendering by installing the optional peer dependencies `remark-math` (MIT), `rehype-katex` (MIT), and `katex` (MIT), `rehype-katex` transitively depends on `entities` (via `hast-util-from-html` -> `parse5`), which is licensed under the BSD-2-Clause License. Consumers who enable optional math rendering must retain the copyright notice and license terms below in redistributions.

### entities (BSD-2-Clause)

- Package: `entities` (transitive optional peer dependency via `rehype-katex`)
- License: BSD-2-Clause

```text
Copyright (c) Felix Böhm
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS,
EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
