// SPDX-License-Identifier: MIT
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts', 'src/entries/**/*.ts'],
  format: 'esm',
  platform: 'neutral',
  unbundle: true,
  clean: true,
  outDir: 'dist',
  deps: {
    neverBundle: [
      'react',
      'react-dom',
      /^react\//,
      'remark-math',
      'rehype-katex',
      'katex',
      'mermaid',
      /^mermaid\//,
      '@ag-ui/client',
      /^@ag-ui\/client\//,
      '@modelcontextprotocol/ext-apps',
      /^@modelcontextprotocol\/ext-apps\//,
    ],
  },
  dts: { generator: 'tsgo', tsgo: { moduleUrl: import.meta.resolve('@typescript/native') } },
  suppressWarnings: /MODULE_LEVEL_DIRECTIVE/,
  failOnWarn: true,
});
