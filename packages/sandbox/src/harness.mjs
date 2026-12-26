// Runs INSIDE the locked-down child process (see index.ts for the flags).
// Protocol: reads one JSON request from stdin: { code: string, timeoutMs: number, maxOutputBytes: number }.
// Writes newline-delimited JSON to stdout:
//   {"t":"log","s":"stdout"|"stderr","x":"text"}      one per console call, streamed immediately
//   {"t":"done","kind":"ok"|"runtime-error"|"syntax-error"|"timeout"|"output-limit","error"?:{...}}
// The output cap is enforced HERE (not only in the parent): pipe writes are asynchronous on some
// platforms, so a tight synchronous console.log loop would otherwise buffer unbounded output in
// this process and die of memory exhaustion before the parent sees a byte.
// vm gives learner code a clean global scope. It is NOT the security boundary; the process and
// Node's permission model are. It is still kept tight, as defence in depth:
// - every global learner code sees is created inside its own realm (see contextSetup), so no host
//   object, function, prototype or error ever reaches it;
// - host-side functions validate their input and throw only errors from the learner's realm, so
//   learner input never triggers host warnings or host exceptions;
// - the host `process` loses its dangerous capabilities before learner code runs.
import { formatWithOptions } from 'node:util';
import vm from 'node:vm';

const FILE = 'learner.js';
const LOCATION = new RegExp(`${FILE.replace('.', '\\.')}:(\\d+)(?::(\\d+))?`);
const MAX_NAME_LENGTH = 100;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_DELAY_MS = 2 ** 31 - 1;
// Binary data lives outside the JS heap, so --max-old-space-size does not limit it. Beginners do
// not need any of these.
const OFF_HEAP_GLOBALS = [
  'ArrayBuffer',
  'SharedArrayBuffer',
  'DataView',
  'Atomics',
  'WebAssembly',
  'Int8Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Int16Array',
  'Uint16Array',
  'Int32Array',
  'Uint32Array',
  'Float16Array',
  'Float32Array',
  'Float64Array',
  'BigInt64Array',
  'BigUint64Array',
];
// Host `process` capabilities that reach the OS, other modules or raw handles. The harness needs
// none of them once stdin is read.
const PROCESS_CAPABILITIES = [
  'getBuiltinModule',
  'binding',
  '_linkedBinding',
  'dlopen',
  'kill',
  '_kill',
  '_debugProcess',
  '_debugEnd',
  'execve',
  'abort',
  'chdir',
  'setuid',
  'setgid',
  'seteuid',
  'setegid',
  'setgroups',
  'initgroups',
  'loadEnvFile',
  'report',
  '_getActiveHandles',
  '_getActiveRequests',
];

const stdout = process.stdout;
let finished = false;

function send(message, after) {
  stdout.write(JSON.stringify(message) + '\n', after);
}

function attempt(read, fallback) {
  try {
    return read();
  } catch {
    return fallback;
  }
}

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);

/** Text for any thrown value. Its toString, getters or proxy traps may throw. */
function describe(value) {
  try {
    return String(value);
  } catch {
    return attempt(() => Object.prototype.toString.call(value), '[object Object]');
  }
}

// Called from the uncaughtException handler, so it must never throw, whatever learner code threw.
function errorInfo(value) {
  const isObject = typeof value === 'object' && value !== null;
  const read = (key) => (isObject ? attempt(() => value[key], undefined) : undefined);
  const name = read('name');
  const message = read('message');
  const stack = read('stack');
  const info = {
    name: clip(typeof name === 'string' ? name : 'Error', MAX_NAME_LENGTH),
    message: clip(typeof message === 'string' ? message : describe(value), MAX_MESSAGE_LENGTH),
  };
  const match = typeof stack === 'string' ? stack.match(LOCATION) : null;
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

for (const name of PROCESS_CAPABILITIES) delete process[name];

/**
 * Compiled from its source text and run INSIDE the learner's realm, never called here. Every
 * object and function it creates belongs to that realm; the host functions it receives stay
 * hidden in closures. It returns that realm's error constructors, captured before learner code
 * can replace the globals. The source is compiled as a sloppy script, hence 'use strict': stack
 * trace call sites never expose the receiver or function of a strict frame.
 */
function contextSetup(host, offHeapGlobals) {
  'use strict';
  for (const name of offHeapGlobals) delete globalThis[name];
  const { apply, getPrototypeOf } = Reflect;
  const { Error, RangeError, TypeError } = globalThis;
  const ErrorPrototype = Error.prototype;
  const TypeErrorPrototype = TypeError.prototype;
  // Host functions throw only errors made from this realm's constructors, on purpose. A stack
  // overflow inside a host frame still produces a host RangeError: replace anything else, so no
  // host object ever reaches learner code. Only host code throws here, so there are no proxies.
  // Everything used at call time is captured above: learner code may replace the globals.
  const guard =
    (fn) =>
    (...args) => {
      try {
        return apply(fn, undefined, args);
      } catch (e) {
        const prototype = typeof e === 'object' && e !== null ? getPrototypeOf(e) : undefined;
        if (prototype === ErrorPrototype || prototype === TypeErrorPrototype) throw e;
        const message = typeof e?.message === 'string' ? e.message : 'Internal sandbox error';
        throw e?.name === 'RangeError' ? new RangeError(message) : new Error(message);
      }
    };
  const [log, addTimer, clearTimer, enqueue] = [
    host.log,
    host.addTimer,
    host.clearTimer,
    host.enqueue,
  ].map(guard);
  globalThis.console = {
    log: (...args) => log('stdout', args),
    info: (...args) => log('stdout', args),
    debug: (...args) => log('stdout', args),
    error: (...args) => log('stderr', args),
    warn: (...args) => log('stderr', args),
  };
  globalThis.setTimeout = (fn, ms, ...args) => addTimer(false, fn, ms, args);
  globalThis.setInterval = (fn, ms, ...args) => addTimer(true, fn, ms, args);
  globalThis.clearTimeout = (id) => clearTimer(id);
  globalThis.clearInterval = (id) => clearTimer(id);
  globalThis.queueMicrotask = (fn) => enqueue(fn);
  return { Error, TypeError };
}

/** Node's wording, without turning learner values into text (that could run learner code). */
function received(value) {
  if (value === null || value === undefined) return String(value);
  return typeof value === 'object' ? 'an object' : `type ${typeof value}`;
}

const format = (args) =>
  formatWithOptions({ colors: false, depth: 4, customInspect: false }, ...args);
let outputBytes = 0;
function log(stream, args) {
  if (finished) return;
  let text;
  try {
    text = format(args);
  } catch (err) {
    // For example '%j' with a BigInt (a host error), or a learner toString that throws. Always
    // throw a fresh error from the learner's realm instead.
    const message = attempt(() => {
      const reason = err.message;
      return typeof reason === 'string' ? reason : undefined;
    }, undefined);
    throw new realm.TypeError(
      clip(
        `console could not print this value: ${message ?? 'unknown reason'}`,
        MAX_MESSAGE_LENGTH,
      ),
    );
  }
  const size = Buffer.byteLength(text);
  if (outputBytes + size > maxOutputBytes) {
    const remaining = maxOutputBytes - outputBytes;
    if (remaining > 0)
      send({ t: 'log', s: stream, x: Buffer.from(text).subarray(0, remaining).toString() });
    outputBytes = maxOutputBytes;
    finish('output-limit');
    // Stop the learner's synchronous loop: throwing is caught by runInContext below.
    throw new realm.Error('ACADEMY_OUTPUT_LIMIT');
  }
  outputBytes += size;
  send({ t: 'log', s: stream, x: text });
}

/** Host timers warn (and read `process` properties) on delays outside [1, 2^31-1]. */
function clampDelay(ms) {
  if (typeof ms !== 'number' || Number.isNaN(ms)) return 0;
  return Math.min(Math.max(Math.trunc(ms), 0), MAX_DELAY_MS);
}

let activeTimers = 0;
const handles = new Map();
let nextId = 1;
function addTimer(repeat, fn, ms, args) {
  if (typeof fn !== 'function')
    throw new realm.TypeError(
      `The "callback" argument must be of type function. Received ${received(fn)}`,
    );
  const id = nextId++;
  const run = () => {
    if (!repeat) {
      handles.delete(id);
      activeTimers--;
    }
    Reflect.apply(fn, undefined, args);
  };
  const delay = clampDelay(ms);
  handles.set(id, repeat ? setInterval(run, delay) : setTimeout(run, delay));
  activeTimers++;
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
function enqueue(fn) {
  if (typeof fn !== 'function')
    throw new realm.TypeError(
      `The "callback" argument must be of type function. Received ${received(fn)}`,
    );
  queueMicrotask(() => Reflect.apply(fn, undefined, []));
}

const context = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
const setup = new vm.Script(`(${contextSetup})`, { filename: 'academy-setup.js' });
const realm = setup.runInContext(context)({ log, addTimer, clearTimer, enqueue }, OFF_HEAP_GLOBALS);

let script;
try {
  script = new vm.Script(code, { filename: FILE });
} catch (err) {
  finish('syntax-error', errorInfo(err));
}

if (script) {
  const deadline = performance.now() + timeoutMs;
  try {
    script.runInContext(context, { timeout: timeoutMs });
  } catch (err) {
    // vm creates this error in the learner's realm. Reading `code` may run a learner getter or
    // proxy trap, so it is guarded; a learner faking the code only mislabels their own run.
    const timedOut = attempt(() => err?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT', false);
    if (timedOut) finish('timeout');
    else if (!finished) finish('runtime-error', errorInfo(err));
  }
  // The time limit covers timers and promises too. A callback that never returns blocks this
  // timer as well; the parent's wall-clock kill ends that case.
  setTimeout(
    () => finish('timeout'),
    Math.min(Math.max(deadline - performance.now(), 0), MAX_DELAY_MS),
  );
  // Wait for promises and timers started by the learner.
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
