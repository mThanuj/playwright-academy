import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LIMITS,
  HARNESS_PATH,
  buildNodeArgs,
  runInSandbox,
  sandboxEnv,
} from '../src/index.ts';

const SQLITE_FILE = join(tmpdir(), `academy-sandbox-sqlite-probe-${process.pid}.db`);
const REPORT_FIXTURE = fileURLToPath(new URL('./fixtures/report-process.mjs', import.meta.url));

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
try {
  const sqlite = process.getBuiltinModule('node:sqlite');
  if (!sqlite) throw Object.assign(new Error('no sqlite'), { code: 'NO_SQLITE' });
  new sqlite.DatabaseSync(${JSON.stringify(SQLITE_FILE)}).exec('create table t(x)');
  out.sqlite = 'ALLOWED';
} catch (e) { out.sqlite = e.code; }
try { await import('node:sqlite'); out.sqliteImport = 'ALLOWED'; } catch (e) { out.sqliteImport = e.code; }
out.frozenIntrinsics = Object.isFrozen(Object.prototype) && Object.isFrozen(Error);
out.secret = process.env.ACADEMY_TEST_SECRET ?? null;
process.stdout.write(JSON.stringify(out));
`;

afterEach(() => rmSync(SQLITE_FILE, { force: true }));

describe('permission boundary', () => {
  it('denies fs, child processes, workers, network, sqlite files, and parent env', () => {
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
      sqlite: 'NO_SQLITE',
      sqliteImport: 'ERR_UNKNOWN_BUILTIN_MODULE',
      frozenIntrinsics: true,
      secret: null,
    });
    expect(existsSync(SQLITE_FILE)).toBe(false);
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

  it('freezes host intrinsics and disables node:sqlite with flags this Node accepts', () => {
    const args = buildNodeArgs(DEFAULT_LIMITS);
    for (const flag of ['--frozen-intrinsics', '--no-experimental-sqlite']) {
      expect(args).toContain(flag);
      expect(process.allowedNodeEnvironmentFlags.has(flag)).toBe(true);
    }
    const r = spawnSync(process.execPath, [...args.slice(0, -1), '-e', '0'], {
      env: sandboxEnv(),
      encoding: 'utf8',
    });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });
});

/** Runs the harness directly with the given flags; returns its NDJSON messages and stderr. */
function runHarness(flags: string[], code: string) {
  const r = spawnSync(process.execPath, [...flags, HARNESS_PATH], {
    cwd: dirname(HARNESS_PATH),
    env: sandboxEnv(),
    encoding: 'utf8',
    input: JSON.stringify({ code, timeoutMs: 2000, maxOutputBytes: 10_000 }),
  });
  const messages = r.stdout
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { t: string; x?: string; kind?: string });
  return { messages, stderr: r.stderr };
}

describe('learner code cannot reach the host process', () => {
  // The reviewed escape: a host-realm error leads to the host Object.prototype; a getter planted
  // there runs with `this === process` when a host timer warning reads process.noDeprecation.
  // Each start below is a value learner code gets from the harness. None may come from the host.
  const escape = `
    const notes = [];
    let proc;
    const starts = [console, setTimeout, console.log];
    for (const attempt of [() => queueMicrotask(1), () => setTimeout(1), () => console.log('%j', { a: 1n })]) {
      try { attempt(); } catch (e) { starts.push(e); }
    }
    for (const start of starts) {
      let p = start;
      while (Object.getPrototypeOf(p) !== null) p = Object.getPrototypeOf(p);
      try {
        Object.defineProperty(p, 'noDeprecation', {
          configurable: true,
          get() { if (this && typeof this.pid === 'number') proc = this; return false; },
        });
        notes.push(p === Object.prototype ? 'planted in own realm' : 'PLANTED IN HOST');
      } catch (e) {
        notes.push('blocked: ' + e.name);
      }
    }
    for (const ms of [2 ** 31, -1, NaN, Infinity]) clearTimeout(setTimeout(() => {}, ms));
    clearInterval(setInterval(() => {}, 2 ** 31));
    if (proc) {
      try {
        new (proc.getBuiltinModule('node:sqlite').DatabaseSync)(${JSON.stringify(SQLITE_FILE)}).exec('create table t(x)');
        notes.push('SQLITE FILE WRITTEN');
      } catch (e) { notes.push('sqlite: ' + e.message); }
      try { proc.kill(proc.ppid, 0); notes.push('PARENT SIGNALLED'); } catch (e) { notes.push('kill: ' + e.message); }
    }
    console.log(notes.join('|'));
    console.log('process reached:', typeof proc);
  `;

  const allOwnRealm = Array(6).fill('planted in own realm').join('|');

  it('blocks the reviewed escape chain, so no SQLite file is written and process.kill is never reached', async () => {
    const o = await runInSandbox(escape);
    expect(o.kind).toBe('ok');
    expect(o.logs.map((l) => l.text)).toEqual([allOwnRealm, 'process reached: undefined']);
    expect(existsSync(SQLITE_FILE)).toBe(false);
  });

  it('still blocks it without --frozen-intrinsics, because no host object reaches learner code', () => {
    const flags = buildNodeArgs(DEFAULT_LIMITS).filter(
      (a) => a !== HARNESS_PATH && a !== '--frozen-intrinsics',
    );
    const { messages, stderr } = runHarness(flags, escape);
    expect(stderr).toBe('');
    expect(messages).toEqual([
      { t: 'log', s: 'stdout', x: allOwnRealm },
      { t: 'log', s: 'stdout', x: 'process reached: undefined' },
      { t: 'done', kind: 'ok' },
    ]);
    expect(existsSync(SQLITE_FILE)).toBe(false);
  });

  it('never hands learner code a host error, even from a stack overflow inside a host function', async () => {
    // Unwinding from the deepest frame calls each harness function at every stack depth, so the
    // overflow lands at every point inside the wrapper and the host function behind it.
    const o = await runInSandbox(`
      const seen = new Set();
      let attempts = 0;
      const ownRealm = (e) => { let p = e; while (Object.getPrototypeOf(p) !== null) p = Object.getPrototypeOf(p); return p === Object.prototype; };
      const calls = [() => clearTimeout(0), () => setTimeout(1), () => queueMicrotask(1), () => console.log('%j', { a: 1n }), () => clearTimeout(setTimeout(() => {}, 1))];
      for (const call of calls) {
        const dive = () => {
          try { dive(); } catch {}
          attempts++;
          try { call(); } catch (e) { if (typeof e === 'object' && e !== null && !ownRealm(e)) seen.add(e.name); }
        };
        dive();
      }
      console.log(attempts > 1000 ? 'many attempts' : 'too few: ' + attempts, 'host errors:', [...seen].join(',') || 'none');
    `);
    expect(o.kind).toBe('ok');
    expect(o.logs.map((l) => l.text)).toEqual(['many attempts host errors: none']);
  });

  it('throws errors from its own realm for bad timer, microtask, and console input', async () => {
    const o = await runInSandbox(`
      const realms = [];
      for (const attempt of [
        () => queueMicrotask(1),
        () => setTimeout('not a function', 10),
        () => setInterval(null, 10),
        () => console.log('%j', { a: 1n }),
      ]) {
        try { attempt(); realms.push('no error'); } catch (e) { realms.push(e instanceof Error ? e.name : 'HOST ' + e.name); }
      }
      for (const ms of [Symbol(), { valueOf() { throw new Error('valueOf ran') } }, '10']) clearTimeout(setTimeout(() => {}, ms));
      console.log(realms.join(','));
    `);
    expect(o.kind).toBe('ok');
    expect(o.logs.map((l) => l.text)).toEqual(['TypeError,TypeError,TypeError,TypeError']);
  });

  it('strips dangerous capabilities from the host process and keeps messaging working', () => {
    const args = buildNodeArgs(DEFAULT_LIMITS);
    const r = spawnSync(
      process.execPath,
      [
        ...args.slice(0, -1),
        `--allow-fs-read=${REPORT_FIXTURE}`,
        '--import',
        pathToFileURL(REPORT_FIXTURE).href,
        HARNESS_PATH,
      ],
      {
        cwd: dirname(HARNESS_PATH),
        env: sandboxEnv(),
        encoding: 'utf8',
        input: JSON.stringify({
          code: 'console.log("still talking")',
          timeoutMs: 2000,
          maxOutputBytes: 1000,
        }),
      },
    );
    expect(
      r.stdout
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l)),
    ).toEqual([
      { t: 'log', s: 'stdout', x: 'still talking' },
      { t: 'done', kind: 'ok' },
    ]);
    const report = r.stderr.match(/^ACADEMY-PROCESS-REPORT (.*)$/m);
    expect(report).not.toBeNull();
    expect(JSON.parse(report![1]!)).toEqual({ before: expect.any(Array), left: [] });
    // The fixture really saw these capabilities before the harness removed them.
    expect(JSON.parse(report![1]!).before).toEqual(
      expect.arrayContaining(['getBuiltinModule', 'kill', '_kill', 'binding', 'dlopen']),
    );
  });
});
