import { spawn, spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { SandboxLimitsSchema } from '@academy/shared';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIMITS,
  HARNESS_PATH,
  createSandbox,
  runInSandbox,
  sandboxEnv,
} from '../src/index.ts';

// The output cap counts what a real stdout would print: each console call costs its text plus one
// newline byte, so empty lines are not free. A second cap bounds the number of console entries,
// so the page that shows them never receives more than a screenful. The harness and the parent
// each enforce both and must agree.

const stdout = (o: { logs: { text: string }[] }) => o.logs.map((l) => l.text);

/**
 * A fake child that ignores every limit: it sends the given console lines, then a normal `done`,
 * and exits. Whatever the parent decides about it, the parent decides alone.
 */
function ignoringChild(lines: string[], repeat = 1) {
  const log = (x: string) => JSON.stringify({ t: 'log', s: 'stdout', x }) + '\n';
  const done = JSON.stringify({ t: 'done', kind: 'ok' }) + '\n';
  const payload = `${JSON.stringify(lines.map(log).join(''))}.repeat(${repeat}) + ${JSON.stringify(done)}`;
  const script = `process.stdout.write(${payload}, () => process.exit(0));`;
  return createSandbox({
    spawn: (command, _args, options) => spawn(command, ['-e', script], options),
  });
}

/** Runs the harness on its own, with the shipped permission flags, and reads what it sends. */
function runHarness(code: string, limits: { maxOutputBytes?: number; maxLogEntries?: number }) {
  const flags = ['--permission', `--allow-fs-read=${HARNESS_PATH}`, '--no-warnings'];
  const r = spawnSync(process.execPath, [...flags, HARNESS_PATH], {
    cwd: dirname(HARNESS_PATH),
    env: sandboxEnv(),
    encoding: 'utf8',
    input: JSON.stringify({ code, timeoutMs: 2000, maxOutputBytes: 100_000, ...limits }),
  });
  const messages = r.stdout
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { t: string; kind?: string });
  return { logs: messages.filter((m) => m.t === 'log'), last: messages.at(-1) };
}

describe('output cap: empty lines count', () => {
  it('has a log-entry cap of 5000 next to the 100 000 byte cap', () => {
    expect(DEFAULT_LIMITS.maxOutputBytes).toBe(100_000);
    expect(DEFAULT_LIMITS.maxLogEntries).toBe(5_000);
    // The defaults stay inside the schema's documented ranges.
    expect(SandboxLimitsSchema.safeParse(DEFAULT_LIMITS).success).toBe(true);
  });

  it.each(["while (true) console.log('')", 'for (;;) console.log()'])(
    'ends %s as output-limit, quickly, with a bounded log',
    async (code) => {
      const o = await runInSandbox(code);
      expect(o.kind).toBe('output-limit');
      expect(o.truncated).toBe(true);
      expect(o.logs.length).toBeLessThanOrEqual(5_000);
      // The cap ends the run, not the 3000 ms timeout.
      expect(o.durationMs).toBeLessThan(2_000);
    },
  );

  it('charges one byte for each empty line, end to end', async () => {
    // Only the byte cap is in play here: the entry cap is lifted far above it.
    const o = await runInSandbox("while (true) console.log('')", {
      maxOutputBytes: 1_000,
      maxLogEntries: 1_000_000,
    });
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.logs).toHaveLength(1_000);
  });

  it('charges one byte for each empty line, parent side (a child that ignores the cap)', async () => {
    const o = await ignoringChild([''], 1_500).run('', {
      maxOutputBytes: 1_000,
      maxLogEntries: 1_000_000,
    });
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.logs).toHaveLength(1_000);
  });

  it('cuts a line that does not fit, parent side, to the same size', async () => {
    const o = await ignoringChild(['a', 'x'.repeat(5_000)]).run('', { maxOutputBytes: 1_000 });
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.logs.map((l) => l.text.length)).toEqual([1, 997]);
  });

  it('lets a program fill the byte cap exactly, and stops it one line later', async () => {
    // 'a' plus its newline is 2 bytes: 500 lines are exactly 1000 bytes.
    const limits = { maxOutputBytes: 1_000, maxLogEntries: 1_000_000 };
    const fits = await runInSandbox("for (let i = 0; i < 500; i++) console.log('a')", limits);
    expect(fits.kind).toBe('ok');
    expect(fits.truncated).toBe(false);
    expect(fits.logs).toHaveLength(500);
    const over = await runInSandbox("for (let i = 0; i < 501; i++) console.log('a')", limits);
    expect(over.kind).toBe('output-limit');
    expect(over.truncated).toBe(true);
    expect(over.logs).toHaveLength(500);
  });

  it('cuts a line that does not fit so that its text plus newline stay inside the cap', async () => {
    const o = await runInSandbox("console.log('a'); console.log('x'.repeat(5000))", {
      maxOutputBytes: 1_000,
    });
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.logs.map((l) => l.text.length)).toEqual([1, 997]);
    // 'a\n' is 2 bytes, then 997 text bytes and their newline: exactly 1000.
  });
});

describe('output cap: number of console entries', () => {
  it('lets 5000 console calls through', async () => {
    const o = await runInSandbox("for (let i = 0; i < 5000; i++) console.log('')");
    expect(o.kind).toBe('ok');
    expect(o.truncated).toBe(false);
    expect(o.logs).toHaveLength(5_000);
  });

  it('stops at the 5001st console call with output-limit, and keeps the first 5000', async () => {
    const o = await runInSandbox("for (let i = 0; i < 5001; i++) console.log('')");
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.logs).toHaveLength(5_000);
  });

  it('counts console.error and console.warn too', async () => {
    const o = await runInSandbox(
      "for (let i = 0; i < 2500; i++) { console.log('o'); console.error('e'); } console.warn('w')",
    );
    expect(o.kind).toBe('output-limit');
    expect(o.logs).toHaveLength(5_000);
  });

  it('is enforced by the parent too, for a child that sends more than the limit', async () => {
    const ok = await ignoringChild([''], 5_000).run('');
    expect(ok.kind).toBe('ok');
    expect(ok.logs).toHaveLength(5_000);
    const over = await ignoringChild([''], 5_001).run('');
    expect(over.kind).toBe('output-limit');
    expect(over.truncated).toBe(true);
    expect(over.logs).toHaveLength(5_000);
  });

  it('can be set per run', async () => {
    const o = await runInSandbox('for (let i = 0; i < 20; i++) console.log(i)', {
      maxLogEntries: 10,
    });
    expect(o.kind).toBe('output-limit');
    expect(stdout(o)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  });

  it('is enforced by the harness itself: it reports output-limit and sends no more than the limit', () => {
    const entries = runHarness("while (true) console.log('')", { maxLogEntries: 50 });
    expect(entries.logs).toHaveLength(50);
    expect(entries.last).toEqual({ t: 'done', kind: 'output-limit' });
    // Bytes: each empty line costs its newline.
    const bytes = runHarness("while (true) console.log('')", {
      maxOutputBytes: 1_000,
      maxLogEntries: 1_000_000,
    });
    expect(bytes.logs).toHaveLength(1_000);
    expect(bytes.last).toEqual({ t: 'done', kind: 'output-limit' });
  });
});

describe('output cap: a recursion that prints on every call', () => {
  it('ends as output-limit at the default cap, before the stack overflows (about 10 000 calls in)', async () => {
    // A known trade-off of the 5000-entry cap: this program would otherwise end with a RangeError.
    // If the cap is ever raised above the stack depth, this test and docs/SECURITY.md change with it.
    const o = await runInSandbox(
      'function countDown(n) { console.log(n); countDown(n - 1); }\ncountDown(3);',
    );
    expect(o.kind).toBe('output-limit');
    expect(o.truncated).toBe(true);
    expect(o.logs).toHaveLength(5_000);
    expect(stdout(o).slice(0, 3)).toEqual(['3', '2', '1']);
  });
});

describe('output cap: normal programs are unaffected', () => {
  it('keeps a multi-line program, blank lines and all, as ok', async () => {
    const o = await runInSandbox(`
      console.log('first');
      console.log('');
      console.log('third', 3);
      console.error('oops');
      console.log();
    `);
    expect(o.kind).toBe('ok');
    expect(o.truncated).toBe(false);
    expect(o.logs).toEqual([
      { stream: 'stdout', text: 'first' },
      { stream: 'stdout', text: '' },
      { stream: 'stdout', text: 'third 3' },
      { stream: 'stderr', text: 'oops' },
      { stream: 'stdout', text: '' },
    ]);
  });
});

describe('output cap: near the stack limit', () => {
  it('bounds empty lines logged close to the stack limit (no memory-limit, no lost output)', async () => {
    // Within 64 KB of the stack limit the harness queues output. Empty lines used to grow that
    // queue until the heap ran out; now the queue is bounded by the cap.
    const o = await runInSandbox(`
      let max = 0;
      const probe = (n) => { max = n; try { probe(n + 1); } catch {} };
      probe(0);
      const near = (n) => {
        if (n < max - 400) return near(n + 1);
        while (true) console.log('');
      };
      near(0);
    `);
    // How close `near` gets to the limit depends on the platform's frame sizes. Where the margin
    // is enough, the cap ends the run (macOS). Where console.log itself overflows the stack, the
    // learner gets a RangeError from their own realm (Linux CI). Either is a clean, fast end; the
    // old failure was memory-limit with every line lost.
    expect(o.kind).not.toBe('memory-limit');
    expect(o.kind).not.toBe('timeout');
    if (o.kind === 'output-limit') {
      expect(o.truncated).toBe(true);
      expect(o.logs.length).toBeGreaterThan(0);
    } else {
      expect(o.kind).toBe('runtime-error');
      expect(o.error?.name).toBe('RangeError');
    }
    expect(o.logs.length).toBeLessThanOrEqual(5_000);
    expect(o.durationMs).toBeLessThan(3_000);
  });
});
