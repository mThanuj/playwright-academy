// Runs INSIDE the locked-down child process (see index.ts for the flags).
// Protocol: reads one JSON request from stdin: { code: string, timeoutMs: number, maxOutputBytes: number }.
// Writes newline-delimited JSON to stdout:
//   {"t":"log","s":"stdout"|"stderr","x":"text"}      one per console call, streamed immediately
//   {"t":"done","kind":"ok"|"runtime-error"|"syntax-error"|"timeout"|"output-limit","error"?:{...}}
// The output cap is enforced HERE (not only in the parent): pipe writes are asynchronous on some
// platforms, so a tight synchronous console.log loop would otherwise buffer unbounded output in
// this process and die of memory exhaustion before the parent sees a byte.
// vm gives learner code a clean global scope. It is NOT the security boundary; the process and
// Node's permission model are.
import { formatWithOptions } from 'node:util';
import vm from 'node:vm';

const FILE = 'learner.js';
let finished = false;

function send(message, after) {
  process.stdout.write(JSON.stringify(message) + '\n', after);
}

function errorInfo(value) {
  const isObject = typeof value === 'object' && value !== null;
  const name = isObject && typeof value.name === 'string' ? value.name : 'Error';
  const message = isObject && typeof value.message === 'string' ? value.message : String(value);
  const stack = isObject && typeof value.stack === 'string' ? value.stack : '';
  const match = stack.match(new RegExp(`${FILE.replace('.', '\\.')}:(\\d+)(?::(\\d+))?`));
  const info = { name, message };
  if (match) {
    info.line = Number(match[1]);
    if (match[2]) info.column = Number(match[2]);
  }
  return info;
}

function finish(kind, error) {
  if (finished) return;
  finished = true;
  const message = error ? { t: 'done', kind, error } : { t: 'done', kind };
  send(message, () => process.exit(0));
}

process.on('uncaughtException', (err) => finish('runtime-error', errorInfo(err)));
process.on('unhandledRejection', (reason) => finish('runtime-error', errorInfo(reason)));

let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;
const { code, timeoutMs, maxOutputBytes } = JSON.parse(input);

const format = (args) => formatWithOptions({ colors: false, depth: 4 }, ...args);
let outputBytes = 0;
const logTo =
  (stream) =>
  (...args) => {
    if (finished) return;
    const text = format(args);
    const size = Buffer.byteLength(text);
    if (outputBytes + size > maxOutputBytes) {
      const remaining = maxOutputBytes - outputBytes;
      if (remaining > 0)
        send({ t: 'log', s: stream, x: Buffer.from(text).subarray(0, remaining).toString() });
      outputBytes = maxOutputBytes;
      finish('output-limit');
      // Stop the learner's synchronous loop: throwing is caught by runInContext below.
      throw new Error('ACADEMY_OUTPUT_LIMIT');
    }
    outputBytes += size;
    send({ t: 'log', s: stream, x: text });
  };

let activeTimers = 0;
const handles = new Map();
let nextId = 1;
function addTimer(repeat, fn, ms, args) {
  const id = nextId++;
  activeTimers++;
  const run = () => {
    if (!repeat) {
      handles.delete(id);
      activeTimers--;
    }
    if (typeof fn === 'function') fn(...args);
  };
  handles.set(id, repeat ? setInterval(run, ms) : setTimeout(run, ms));
  return id;
}
function clearTimer(id) {
  const handle = handles.get(id);
  if (handle === undefined) return;
  clearTimeout(handle);
  clearInterval(handle);
  handles.delete(id);
  activeTimers--;
}

const context = vm.createContext(
  {
    console: {
      log: logTo('stdout'),
      info: logTo('stdout'),
      debug: logTo('stdout'),
      error: logTo('stderr'),
      warn: logTo('stderr'),
    },
    setTimeout: (fn, ms, ...args) => addTimer(false, fn, ms, args),
    setInterval: (fn, ms, ...args) => addTimer(true, fn, ms, args),
    clearTimeout: clearTimer,
    clearInterval: clearTimer,
    queueMicrotask: (fn) => queueMicrotask(fn),
  },
  { codeGeneration: { strings: false, wasm: false } },
);

let script;
try {
  script = new vm.Script(code, { filename: FILE });
} catch (err) {
  finish('syntax-error', errorInfo(err));
}

if (script) {
  try {
    script.runInContext(context, { timeout: timeoutMs });
  } catch (err) {
    if (err && err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') finish('timeout');
    else if (!finished) finish('runtime-error', errorInfo(err));
  }
  // Wait for promises and timers started by the learner. A timer that never stops is ended by the
  // parent's wall-clock timeout.
  while (!finished) {
    await new Promise((resolve) => setImmediate(resolve));
    if (activeTimers === 0) {
      await new Promise((resolve) => setImmediate(resolve));
      if (activeTimers === 0) finish('ok');
    } else {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}
