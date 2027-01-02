import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(root, 'dist');
mkdirSync(distDir, { recursive: true });

for (const file of ['tokens.css', 'tailwind.css', 'legacy-aliases.css']) {
  copyFileSync(resolve(root, 'src', file), resolve(distDir, file));
}
