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
      'react-hook-form',
      '@hookform/resolvers',
      /^@hookform\/resolvers\//,
      'zod',
      /^zod\//,
    ],
  },
  dts: { generator: 'tsgo', tsgo: { moduleUrl: import.meta.resolve('@typescript/native') } },
  suppressWarnings: /MODULE_LEVEL_DIRECTIVE/,
  failOnWarn: true,
});
