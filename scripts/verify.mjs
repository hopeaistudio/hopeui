import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';

const steps = [
  'lint',
  'format:check',
  'typecheck',
  'test:coverage',
  'test:contrast',
  'build',
  'exports:check',
  'ssr:smoke',
  'test:consumer',
  'hygiene',
  'pack:audit',
];

for (const step of steps) {
  console.log(`\n==================== [verify] pnpm ${step} ====================`);
  if (isWin) {
    execFileSync('cmd.exe', ['/d', '/s', '/c', `pnpm ${step}`], {
      cwd: rootDir,
      stdio: 'inherit',
    });
  } else {
    execFileSync('pnpm', [step], {
      cwd: rootDir,
      stdio: 'inherit',
    });
  }
}

console.log('\n==================== [verify] ALL GATES PASSED ====================');
