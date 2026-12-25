// Development: API (auto-restart on change) + Vite dev server with /api proxy.
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = [
  spawn(process.execPath, ['--watch', 'apps/api/src/main.ts'], {
    stdio: 'inherit',
    env: { ...process.env, ACADEMY_DEV: '1' },
  }),
  spawn(npm, ['run', 'dev', '-w', '@academy/academy'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }),
];
console.log('\nDev servers starting: UI http://127.0.0.1:5173 (API on :4400)\n');
const stop = () => {
  for (const c of children) c.kill('SIGTERM');
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const c of children) c.on('exit', (code) => code && code !== 0 && stop());
