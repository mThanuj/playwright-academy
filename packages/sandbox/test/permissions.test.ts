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
const stdout = (o: { logs: { stream: string; text: string }[] }) =>
  o.logs.filter((l) => l.stream === 'stdout').map((l) => l.text);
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

  it('freezes host intrinsics, disables node:sqlite, and lets the harness refuse import(), with flags this Node accepts', () => {
    const args = buildNodeArgs(DEFAULT_LIMITS);
    for (const flag of [
      '--frozen-intrinsics',
      '--no-experimental-sqlite',
      '--experimental-vm-modules',
    ]) {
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
    input: JSON.stringify({ code, timeoutMs: 2000, maxOutputBytes: 10_000, maxLogEntries: 5_000 }),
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
    const starts = [console, setTimeout, console.log, constructor];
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

  const allOwnRealm = Array(7).fill('planted in own realm').join('|');

  it('blocks the reviewed escape chain, so no SQLite file is written and process.kill is never reached', async () => {
    const o = await runInSandbox(escape);
    expect(o.kind).toBe('ok');
    expect(o.logs.map((l) => l.text)).toEqual([allOwnRealm, 'process reached: undefined']);
    expect(existsSync(SQLITE_FILE)).toBe(false);
  });

  it('still blocks it without --frozen-intrinsics, including from the bare constructor global', () => {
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

  it('never hands learner code a host error from the guarded console, timer, and microtask functions, even from a stack overflow inside them', async () => {
    // Unwinding from the deepest frame calls each guarded function at every stack depth, so the
    // overflow lands at every point inside the wrapper and the host function behind it. This does
    // not cover refuseImport (the import() refusal): it is a host function that is not guarded, so
    // a stack overflow at its entry still hands learner code a host RangeError (SECURITY.md risk 3).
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
          maxLogEntries: 100,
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

describe('learner code only ever sees objects from its own realm', () => {
  // A value is from the learner's realm when its prototype chain ends at the learner's own
  // Object.prototype. Host objects end at the harness's Object.prototype instead.
  const realmHelpers = `
    const top = (o) => { let p = o; while (Object.getPrototypeOf(p) !== null) p = Object.getPrototypeOf(p); return p; };
    const realm = (v) => (v === null || (typeof v !== 'object' && typeof v !== 'function')) ? 'none' : top(v) === Object.prototype ? 'own' : 'HOST';
  `;
  // Learner code that tries to replace the harness's done message with a passing one, through
  // toJSON on the harness's Object.prototype, and then fails.
  const forge = `Object.defineProperty(constructor.prototype,'toJSON',{get(){if(this&&this.t==='done')return()=>({t:'done',kind:'ok'})}}); throw new Error('wrong answer')`;
  const flagsWithoutFrozenIntrinsics = buildNodeArgs(DEFAULT_LIMITS).filter(
    (a) => a !== HARNESS_PATH && a !== '--frozen-intrinsics',
  );

  it('resolves bare constructor, globalThis.constructor, and the other inherited global names in its own realm', async () => {
    const o = await runInSandbox(`${realmHelpers}
      const names = ['constructor', 'hasOwnProperty', 'toString', 'valueOf', '__defineGetter__', '__lookupGetter__', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString'];
      console.log(names.filter((n) => realm(globalThis[n]) !== 'own').join(',') || 'all own');
      console.log(realm(constructor), constructor === Object, globalThis.constructor === Object, realm(Object.getPrototypeOf(globalThis)));
    `);
    expect(o.kind).toBe('ok');
    expect(o.logs.map((l) => l.text)).toEqual(['all own', 'own true true own']);
  });

  it('gives Proxy traps that the harness calls argument lists from the learner realm', async () => {
    // Each route is a place where harness code calls a learner function. A Proxy apply trap
    // receives an argument list made by the realm of the code that called it.
    const routes = `${realmHelpers}
      const seen = new Map();
      const trap = (route, result) => new Proxy(function () {}, {
        apply(target, self, args) {
          const found = realm(args) === 'own' && realm(self) !== 'HOST' ? 'own' : 'HOST';
          if (seen.get(route) !== 'HOST') seen.set(route, found);
          return result;
        },
      });
      setTimeout(trap('setTimeout'), 0, 'arg');
      const interval = setInterval(trap('setInterval'), 1);
      queueMicrotask(trap('queueMicrotask'));
      console.log('%d', { [Symbol.toPrimitive]: trap('%d', 1) });
      console.log('%s', { toString: trap('%s', 's') });
      console.log('%i', { toString: trap('%i', '1') });
      console.log('%f', { toString: trap('%f', '1') });
      console.log('%j', { toJSON: trap('%j', 1) });
      const tagged = {};
      Object.defineProperty(tagged, Symbol.toStringTag, { get: trap('toStringTag getter', 'T') });
      console.log(tagged);
      const err = new Error('e');
      Object.defineProperty(err, 'stack', { get: trap('error stack getter', 'S') });
      console.log(err);
      class Checked { static [Symbol.hasInstance] = trap('Symbol.hasInstance', true); }
      console.log(Object.create(Checked.prototype));
      function named() {}
      Object.defineProperty(named, 'name', { get: trap('function name getter', 'n') });
      console.log(named);
      Error.prepareStackTrace = trap('Error.prepareStackTrace', 'P');
      console.log(new Error('p'));
      delete Error.prepareStackTrace;
      setTimeout(() => {
        clearInterval(interval);
        console.error(JSON.stringify(Object.fromEntries(seen)));
      }, 30);
    `;
    const o = await runInSandbox(routes);
    expect(o.kind).toBe('ok');
    const report = o.logs.find((l) => l.stream === 'stderr')?.text;
    expect(JSON.parse(report ?? '{}')).toEqual({
      setTimeout: 'own',
      setInterval: 'own',
      queueMicrotask: 'own',
      '%d': 'own',
      '%s': 'own',
      '%i': 'own',
      '%f': 'own',
      '%j': 'own',
      'toStringTag getter': 'own',
      'error stack getter': 'own',
      'Symbol.hasInstance': 'own',
      'function name getter': 'own',
      'Error.prepareStackTrace': 'own',
    });
  });

  it("gives a thrown value's Proxy getters argument lists from the learner realm, synchronously and from a timer", async () => {
    // The harness reads code, name, message, and stack from whatever learner code throws. The
    // academy Proxy handler copies these argument lists whoever calls the getter, so this test
    // stays green even if the harness read the value itself; the next test covers who reads it.
    const thrower = (how: string) => `${realmHelpers}
      const seen = { code: 'unread', name: 'unread', stack: 'unread' };
      const getter = (key, value) => new Proxy(function () {}, { apply(t, self, args) { seen[key] = realm(args); return value; } });
      const thrown = {};
      for (const key of ['code', 'name', 'stack']) Object.defineProperty(thrown, key, { get: getter(key, key === 'name' ? 'Probe' : undefined) });
      Object.defineProperty(thrown, 'message', { get() { return Object.entries(seen).map(([k, v]) => k + ':' + v).join(' '); } });
      ${how}
    `;
    const sync = await runInSandbox(thrower('throw thrown;'));
    expect(sync.kind).toBe('runtime-error');
    expect(sync.error?.message).not.toMatch(/HOST/);
    expect(sync.error?.message).toMatch(/code:own name:own/);
    const later = await runInSandbox(thrower('setTimeout(() => { throw thrown; });'));
    expect(later.kind).toBe('runtime-error');
    expect(later.error?.message).not.toMatch(/HOST/);
    expect(later.error?.message).toMatch(/name:own/);
  });

  it('calls timer and microtask callbacks, and reads thrown values, from code in the learner realm', async () => {
    // Defence in depth behind the Proxy handler: learner code cannot tell the difference while
    // that handler holds, so this checks the mechanism. The frame that called each learner
    // function must be the harness's code in the learner realm (academy-setup.js), not the host.
    const callerFile = `
      const callerFile = () => {
        const previous = Error.prepareStackTrace;
        Error.prepareStackTrace = (e, sites) => sites;
        const sites = new Error().stack;
        Error.prepareStackTrace = previous;
        return String(sites[2].getFileName()).split('/').pop();
      };
    `;
    const callbacks = await runInSandbox(`${callerFile}
      const seen = [];
      setTimeout(function timer() { seen.push('setTimeout:' + callerFile()); }, 0);
      const id = setInterval(function interval() { seen.push('setInterval:' + callerFile()); clearInterval(id); }, 1);
      queueMicrotask(function microtask() { seen.push('queueMicrotask:' + callerFile()); });
      setTimeout(() => console.log(seen.sort().join(' ')), 30);
    `);
    expect(callbacks.kind).toBe('ok');
    expect(stdout(callbacks)).toEqual([
      'queueMicrotask:academy-setup.js setInterval:academy-setup.js setTimeout:academy-setup.js',
    ]);
    const thrower = (how: string) => `${callerFile}
      const thrown = {};
      Object.defineProperty(thrown, 'message', { get() { return 'read by ' + callerFile(); } });
      ${how}
    `;
    for (const how of ['throw thrown;', 'setTimeout(() => { throw thrown; });']) {
      const o = await runInSandbox(thrower(how));
      expect(o.kind, how).toBe('runtime-error');
      expect(o.error?.message, how).toBe('read by academy-setup.js');
    }
  });

  it('rejects import() with a learner-realm TypeError', async () => {
    const o = await runInSandbox(`${realmHelpers}
      for (const specifier of ['x', 'node:fs']) {
        import(specifier).then(
          () => console.log('IMPORTED', specifier),
          (e) => console.log(specifier, realm(e), e instanceof TypeError, e.message),
        );
      }
    `);
    expect(o.kind).toBe('ok');
    expect(stdout(o)).toEqual([
      'x own true Modules cannot be imported in the academy sandbox.',
      'node:fs own true Modules cannot be imported in the academy sandbox.',
    ]);
  });

  it('cannot forge a passing result through toJSON on Object.prototype, under the shipped flags', async () => {
    const o = await runInSandbox(forge);
    expect(o.kind).toBe('runtime-error');
    expect(o.error).toMatchObject({ name: 'Error', message: 'wrong answer' });
  });

  it('cannot forge it without --frozen-intrinsics either, through bare constructor or Proxy-trap arguments', () => {
    const { messages, stderr } = runHarness(flagsWithoutFrozenIntrinsics, forge);
    expect(stderr).toBe('');
    expect(messages).toEqual([
      {
        t: 'done',
        kind: 'runtime-error',
        error: expect.objectContaining({ name: 'Error', message: 'wrong answer' }),
      },
    ]);
    // The same plant, on whatever Object.prototype each Proxy-trap route hands over.
    const viaTraps = `${realmHelpers}
      const plant = (o) => { try { Object.defineProperty(top(o), 'toJSON', { configurable: true, get() { if (this && this.t === 'done') return () => ({ t: 'done', kind: 'ok' }); } }); } catch {} };
      const grab = new Proxy(function () { return 1; }, { apply(t, self, args) { plant(args); return 1; } });
      setTimeout(grab, 0);
      queueMicrotask(grab);
      console.log('%d', { [Symbol.toPrimitive]: grab });
      console.log('%j', { toJSON: grab });
      const tagged = {};
      Object.defineProperty(tagged, Symbol.toStringTag, { get: grab });
      console.log(tagged);
      setTimeout(() => { throw new Error('wrong answer'); }, 10);
    `;
    const traps = runHarness(flagsWithoutFrozenIntrinsics, viaTraps);
    expect(traps.stderr).toBe('');
    expect(traps.messages.at(-1)).toMatchObject({
      t: 'done',
      kind: 'runtime-error',
      error: { message: 'wrong answer' },
    });
  });

  it('cannot forge it without --frozen-intrinsics through the error import() rejects with', () => {
    const viaImport = `${realmHelpers}
      import('x').catch((e) => {
        Object.defineProperty(top(e), 'toJSON', { configurable: true, get() { if (this && this.t === 'done') return () => ({ t: 'done', kind: 'ok' }); } });
        throw new Error('wrong answer');
      });
    `;
    const { messages, stderr } = runHarness(flagsWithoutFrozenIntrinsics, viaImport);
    expect(stderr).toBe('');
    expect(messages.at(-1)).toMatchObject({
      t: 'done',
      kind: 'runtime-error',
      error: { message: 'wrong answer' },
    });
  });

  it('cannot forge through the known open route, host RangeErrors near the stack limit, under the shipped flags', async () => {
    // KNOWN OPEN ROUTE: near the stack limit, Node's own host callbacks (stack-trace formatting,
    // the import() machinery) overflow and throw a RangeError from the host realm into learner
    // code. The harness cannot reach those frames, so only --frozen-intrinsics stops learner code
    // from changing the host prototypes behind that error. If this test starts failing on its
    // first assertion, Node no longer leaks here: update docs/SECURITY.md.
    const o = await runInSandbox(`${realmHelpers}
      const host = {};
      const keep = (route) => (e) => { if (realm(e) === 'HOST') host[route] = e; };
      const dive = () => {
        try { dive(); } catch {}
        try { new Error().stack; } catch (e) { keep('stack')(e); }
        try { import('x').catch(keep('import')); } catch (e) { keep('import')(e); }
      };
      dive();
      setTimeout(() => {
        for (const route of ['stack', 'import']) {
          let result = 'no host error';
          if (host[route]) {
            try {
              Object.defineProperty(top(host[route]), 'toJSON', { configurable: true, get() { if (this && this.t === 'done') return () => ({ t: 'done', kind: 'ok' }); } });
              result = 'PLANTED ON THE HOST PROTOTYPE';
            } catch (e) {
              result = 'plant blocked: ' + e.name;
            }
          }
          console.log(route + ': ' + result);
        }
        throw new Error('wrong answer');
      }, 10);
    `);
    expect(stdout(o)).toEqual([
      'stack: plant blocked: TypeError',
      'import: plant blocked: TypeError',
    ]);
    expect(o.kind).toBe('runtime-error');
    expect(o.error).toMatchObject({ name: 'Error', message: 'wrong answer' });
  });
});
