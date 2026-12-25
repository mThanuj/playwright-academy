import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, HARNESS_PATH, buildNodeArgs, sandboxEnv } from '../src/index.ts';

const probe = `
const out = {};
const fs = await import('node:fs');
try { fs.readFileSync(${JSON.stringify(join(process.cwd(), 'package.json'))}); out.fsRead = 'ALLOWED'; } catch (e) { out.fsRead = e.code; }
try { fs.writeFileSync(${JSON.stringify(join(tmpdir(), 'academy-sandbox-probe.txt'))}, 'x'); out.fsWrite = 'ALLOWED'; } catch (e) { out.fsWrite = e.code; }
try { (await import('node:child_process')).execSync('echo hi'); out.child = 'ALLOWED'; } catch (e) { out.child = e.code; }
try { new (await import('node:worker_threads')).Worker('1', { eval: true }); out.worker = 'ALLOWED'; } catch (e) { out.worker = e.code; }
await new Promise((resolve) => {
  import('node:net').then((net) => {
    try {
      const s = net.connect(80, '127.0.0.1');
      s.on('connect', () => { out.net = 'ALLOWED'; s.destroy(); resolve(); });
      s.on('error', (e) => { out.net = e.code; resolve(); });
    } catch (e) { out.net = e.code; resolve(); }
  });
});
out.secret = process.env.ACADEMY_TEST_SECRET ?? null;
process.stdout.write(JSON.stringify(out));
`;

describe('permission boundary', () => {
  it('denies fs, child processes, workers, network, and parent env', () => {
    process.env.ACADEMY_TEST_SECRET = 'top-secret';
    const flags = buildNodeArgs(DEFAULT_LIMITS).filter((a) => a !== HARNESS_PATH);
    const r = spawnSync(process.execPath, [...flags, '--input-type=module', '-e', probe], {
      env: sandboxEnv(),
      encoding: 'utf8',
    });
    const out = JSON.parse(r.stdout);
    expect(out).toEqual({
      fsRead: 'ERR_ACCESS_DENIED',
      fsWrite: 'ERR_ACCESS_DENIED',
      child: 'ERR_ACCESS_DENIED',
      worker: 'ERR_ACCESS_DENIED',
      net: 'ERR_ACCESS_DENIED',
      secret: null,
    });
  });

  it('puts the harness path last and never grants write/net/child/worker/addons', () => {
    const args = buildNodeArgs(DEFAULT_LIMITS);
    expect(args.at(-1)).toBe(HARNESS_PATH);
    expect(args).toContain('--permission');
    expect(args).toContain('--disallow-code-generation-from-strings');
    for (const forbidden of [
      '--allow-fs-write',
      '--allow-net',
      '--allow-child-process',
      '--allow-worker',
      '--allow-addons',
    ]) {
      expect(args.some((a) => a.startsWith(forbidden))).toBe(false);
    }
  });
});
