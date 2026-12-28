// Runs INSIDE the locked-down child process (see index.ts for the flags).
// Protocol: reads one JSON request from stdin:
//   { code: string, timeoutMs: number, maxOutputBytes: number, maxLogEntries: number }.
// Writes newline-delimited JSON to stdout:
//   {"t":"log","s":"stdout"|"stderr","x":"text"}      one per console call, in order
//   {"t":"done","kind":"ok"|"runtime-error"|"syntax-error"|"timeout"|"output-limit","error"?:{...}}
// The output cap is enforced HERE (not only in the parent): pipe writes are asynchronous on some
// platforms, and near the stack limit messages wait in a queue (see send), so a tight synchronous
// console.log loop would otherwise buffer unbounded output in this process and die of memory
// exhaustion before the parent sees a byte.
// vm gives learner code a clean global scope. It is NOT the security boundary; the process and
// Node's permission model are. It is still kept tight, as defence in depth:
// - the global object belongs to the learner's realm (DONT_CONTEXTIFY), and every global learner
//   code sees is created inside that realm (see contextSetup);
// - timer and microtask callbacks are called through a trampoline in that realm, and thrown
//   values are read there;
// - harness code still calls learner functions directly while formatting console output
//   (getters, toString, toJSON, Symbol.toPrimitive, Symbol.hasInstance, Error.prepareStackTrace),
//   and Node's vm reads `stack` from C++. Plain functions get no host objects that way; Proxy
//   traps would get argument lists and descriptors made in the calling realm, so every Proxy gets
//   a handler from the learner's realm that copies them first;
// - import() rejects with an error from the learner's realm (refuseImport below), except when a
//   stack overflow lands at refuseImport's own entry (see the known open route);
// - the host functions behind console, timers and microtasks (wrapped by `guard` in contextSetup)
//   validate their input and throw only errors from the learner's realm, so learner input does
//   not trigger host warnings or host exceptions, and a host RangeError from a stack overflow
//   inside them is replaced by one from the learner's realm. refuseImport is not one of these
//   functions: Node calls it directly and it is not wrapped;
// - the host `process` loses its dangerous capabilities before learner code runs.
// KNOWN OPEN ROUTE: near the stack limit, host code can overflow and throw a RangeError from the
// host realm into learner code: Node's own callbacks (stack-trace formatting when learner code
// reads `err.stack`, the import() machinery) and the harness's own refuseImport, which is itself a
// host function (a stack overflow at its entry hands learner code a host RangeError; it is not
// moved into the learner realm, see docs/SECURITY.md risk 3). Most of these frames are Node's, out
// of the harness's reach. So --frozen-intrinsics (index.ts) is load-bearing: for that route, and
// for any route not yet found, it is what stops learner code from changing the harness's
// prototypes (for example adding toJSON to Object.prototype to rewrite the done message).
import { formatWithOptions } from 'node:util';
import vm from 'node:vm';

const FILE = 'learner.js';
const LOCATION = new RegExp(`${FILE.replace('.', '\\.')}:(\\d+)(?::(\\d+))?`);
const MAX_NAME_LENGTH = 100;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_DELAY_MS = 2 ** 31 - 1;
const STACK_OVERFLOW = 'Maximum call stack size exceeded';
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

// A stack overflow inside the stream's write path leaves the stream waiting for a write callback
// that never comes: every later write, `done` included, then stays buffered until the process
// exits. A console call can run at the bottom of a runaway recursion, so a message is written
// straight away only while plenty of stack is left (so output printed before a hang still
// arrives). Otherwise it waits in a queue that is written from a fresh stack.
const pending = [];
let flushScheduled = false;
let exitAfterFlush = false;
function flush() {
  flushScheduled = false;
  if (pending.length === 0) return;
  const text = pending.join('');
  pending.length = 0;
  stdout.write(text, exitAfterFlush ? () => process.exit(0) : undefined);
}
function scheduleFlush() {
  if (flushScheduled) return;
  process.nextTick(flush);
  // Only after nextTick succeeded: a stack overflow inside it must not stop later attempts.
  flushScheduled = true;
}
// Calling a function with this many arguments needs 64 KB of stack in any V8 tier (8 bytes each),
// and throws a RangeError where that is not left. V8 will not compile a function on its first call
// with less than 40 KB of stack left; that is where the stream got stuck in testing (the
// `writecb` setter called from `onwrite`, after the data was written). 64 KB covers that reserve
// plus the write path's frames.
const STACK_ROOM = new Array(8192).fill(0);
const noop = () => {};
function writeOut() {
  let room = false;
  try {
    Reflect.apply(noop, undefined, STACK_ROOM);
    room = true;
  } catch {
    // Not enough stack: leave the queue for a fresh stack.
  }
  if (room) flush();
  else scheduleFlush();
}
function send(message) {
  pending.push(JSON.stringify(message) + '\n');
  writeOut();
}

function attempt(read, fallback) {
  try {
    return read();
  } catch {
    return fallback;
  }
}

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);

/**
 * Must never throw, whatever learner code threw: it runs in the uncaughtException handler. The
 * value is read inside the learner's realm (realm.readThrown), so its getters, toString, and
 * proxy traps are called from there, not from harness code.
 */
function errorInfo(value) {
  const read = attempt(() => realm.readThrown(value), undefined);
  const text = (key) => {
    const v = attempt(() => read[key], undefined);
    return typeof v === 'string' ? v : undefined;
  };
  const stack = text('stack');
  const info = {
    name: clip(text('name') ?? 'Error', MAX_NAME_LENGTH),
    message: clip(text('message') ?? '[object Object]', MAX_MESSAGE_LENGTH),
  };
  const match = stack === undefined ? null : stack.match(LOCATION);
  if (match) {
    info.line = Number(match[1]);
    if (match[2]) info.column = Number(match[2]);
  }
  return info;
}

function finish(kind, error) {
  if (!finished) {
    // Queue first: if a stack overflow interrupts this, `finished` stays false and a later
    // finish() still reports the run.
    pending.push(JSON.stringify(error ? { t: 'done', kind, error } : { t: 'done', kind }) + '\n');
    finished = true;
    exitAfterFlush = true;
  }
  writeOut();
}

process.on('uncaughtException', (err) => finish('runtime-error', errorInfo(err)));
process.on('unhandledRejection', (reason) => finish('runtime-error', errorInfo(reason)));

let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;
const { code, timeoutMs, maxOutputBytes, maxLogEntries } = JSON.parse(input);

for (const name of PROCESS_CAPABILITIES) delete process[name];

/**
 * Compiled from its source text and run INSIDE the learner's realm, never called here. Every
 * object and function it creates belongs to that realm; the host functions it receives stay
 * hidden in closures. It returns helpers from that realm, built only from values captured before
 * learner code can replace the globals. The source is compiled as a sloppy script, hence
 * 'use strict': stack trace call sites never expose the receiver or function of a strict frame.
 */
function contextSetup(host, offHeapGlobals) {
  'use strict';
  for (const name of offHeapGlobals) delete globalThis[name];
  const { apply, getPrototypeOf, defineProperty } = Reflect;
  const { Error, RangeError, TypeError, Proxy: NativeProxy, String } = globalThis;
  const { freeze, hasOwn } = Object;
  const arrayOf = Array.of;
  const objectToString = Object.prototype.toString;
  const nativeRevocable = NativeProxy.revocable;
  const ErrorPrototype = Error.prototype;
  const TypeErrorPrototype = TypeError.prototype;
  const RangeErrorPrototype = RangeError.prototype;

  // Host functions throw only errors made from this realm's constructors, on purpose. A stack
  // overflow inside a host frame still produces a host RangeError: replace anything else, so no
  // host error reaches learner code through these functions. Only host code throws here, so
  // there are no proxies.
  const guard =
    (fn) =>
    (...args) => {
      try {
        return apply(fn, undefined, args);
      } catch (e) {
        const prototype = typeof e === 'object' && e !== null ? getPrototypeOf(e) : undefined;
        if (
          prototype === ErrorPrototype ||
          prototype === TypeErrorPrototype ||
          prototype === RangeErrorPrototype
        )
          throw e;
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

  // A Proxy trap receives an argument list (apply, construct) or a property descriptor
  // (defineProperty) that V8 makes in the realm of the code that triggered the trap, harness
  // code included: console.log formatting, for example, reads getters and calls toString. So
  // every proxy gets a handler from this realm that copies those into this realm, then calls the
  // learner's trap, looked up at call time as V8 does. The handler is frozen and has no
  // prototype, so harness code that formats it (console.log '%o') never runs learner code on it.
  const DESCRIPTOR_KEYS = ['value', 'writable', 'get', 'set', 'enumerable', 'configurable'];
  const copyList = (list) => apply(arrayOf, undefined, list);
  const copyDescriptor = (descriptor) => {
    const copy = {};
    for (let i = 0; i < DESCRIPTOR_KEYS.length; i += 1) {
      const key = DESCRIPTOR_KEYS[i];
      if (hasOwn(descriptor, key))
        defineProperty(copy, key, {
          __proto__: null,
          value: descriptor[key],
          writable: true,
          enumerable: true,
          configurable: true,
        });
    }
    return copy;
  };
  const defaults = { __proto__: null };
  for (const name of [
    'getPrototypeOf',
    'setPrototypeOf',
    'isExtensible',
    'preventExtensions',
    'getOwnPropertyDescriptor',
    'defineProperty',
    'has',
    'get',
    'set',
    'deleteProperty',
    'ownKeys',
    'apply',
    'construct',
  ])
    defaults[name] = Reflect[name];
  const trapsFor = (handler) => {
    const trap = (name, args) => {
      const own = handler[name];
      return own === undefined || own === null
        ? apply(defaults[name], undefined, args)
        : apply(own, handler, args);
    };
    return freeze({
      __proto__: null,
      getPrototypeOf: (...args) => trap('getPrototypeOf', args),
      setPrototypeOf: (...args) => trap('setPrototypeOf', args),
      isExtensible: (...args) => trap('isExtensible', args),
      preventExtensions: (...args) => trap('preventExtensions', args),
      getOwnPropertyDescriptor: (...args) => trap('getOwnPropertyDescriptor', args),
      has: (...args) => trap('has', args),
      get: (...args) => trap('get', args),
      set: (...args) => trap('set', args),
      deleteProperty: (...args) => trap('deleteProperty', args),
      ownKeys: (...args) => trap('ownKeys', args),
      apply: (target, self, list) => trap('apply', [target, self, copyList(list)]),
      construct: (target, list, newTarget) =>
        trap('construct', [target, copyList(list), newTarget]),
      defineProperty: (target, key, descriptor) =>
        trap('defineProperty', [target, key, copyDescriptor(descriptor)]),
    });
  };
  // `new Proxy(...)` and `Proxy.revocable(...)` both validate with the real Proxy first, so bad
  // arguments get V8's own errors. The real constructor stays reachable only through this one,
  // which keeps its name, length, and missing prototype.
  NativeProxy.revocable = {
    revocable(target, handler) {
      new NativeProxy(target, handler);
      return apply(nativeRevocable, NativeProxy, [target, trapsFor(handler)]);
    },
  }.revocable;
  globalThis.Proxy = new NativeProxy(
    NativeProxy,
    freeze({
      __proto__: null,
      construct(_target, args) {
        // By index and length, so learner changes to Array.prototype play no part.
        const target = args.length > 0 ? args[0] : undefined;
        const handler = args.length > 1 ? args[1] : undefined;
        new NativeProxy(target, handler);
        return new NativeProxy(target, trapsFor(handler));
      },
    }),
  );

  /** Harness code calls learner callbacks through this, so V8 makes their call in this realm. */
  const call = (fn, args) => (args === undefined ? fn() : apply(fn, undefined, args));

  /**
   * Reads what learner code threw, from this realm. It catches everything, so it throws only when
   * the stack is already exhausted. Every field it returns is a string or undefined.
   */
  const readThrown = (value) => {
    const isObject = typeof value === 'object' && value !== null;
    const read = (key) => {
      if (!isObject) return undefined;
      try {
        const v = value[key];
        return typeof v === 'string' ? v : undefined;
      } catch {
        return undefined;
      }
    };
    const code = read('code');
    const name = read('name');
    let message = read('message');
    const stack = read('stack');
    if (message === undefined) {
      try {
        message = String(value);
      } catch {
        try {
          message = apply(objectToString, value, []);
        } catch {
          message = '[object Object]';
        }
      }
    }
    return { __proto__: null, code, name, message, stack };
  };

  return { __proto__: null, Error, RangeError, TypeError, call, readThrown };
}

/** Node's wording, without turning learner values into text (that could run learner code). */
function received(value) {
  if (value === null || value === undefined) return String(value);
  return typeof value === 'object' ? 'an object' : `type ${typeof value}`;
}

const format = (args) =>
  formatWithOptions({ colors: false, depth: 4, customInspect: false }, ...args);
// What the real stdout would print: each console call costs its text plus a newline, so an empty
// line costs one byte and the queue in `send` cannot grow past the cap. The parent counts the same.
const NEWLINE_BYTES = 1;
let outputBytes = 0;
let entries = 0;
function log(stream, args) {
  if (finished) return;
  let text;
  try {
    text = format(args);
  } catch (err) {
    // A stack overflow stays a RangeError, as in Node. readThrown never throws, so failing to
    // read the error means the stack is still exhausted. Anything else (for example '%j' with a
    // BigInt, or a learner toString that throws) becomes a fresh TypeError from the learner's
    // realm.
    const read = attempt(() => realm.readThrown(err), undefined);
    if (read === undefined || (read.name === 'RangeError' && read.message === STACK_OVERFLOW))
      throw new realm.RangeError(STACK_OVERFLOW);
    throw new realm.TypeError(
      clip(`console could not print this value: ${read.message}`, MAX_MESSAGE_LENGTH),
    );
  }
  const size = Buffer.byteLength(text) + NEWLINE_BYTES;
  if (entries >= maxLogEntries || outputBytes + size > maxOutputBytes) {
    // Keep the part of the line that fits, with its newline, inside the cap.
    const room = maxOutputBytes - outputBytes - NEWLINE_BYTES;
    if (entries < maxLogEntries && room > 0)
      send({ t: 'log', s: stream, x: Buffer.from(text).subarray(0, room).toString() });
    outputBytes = maxOutputBytes;
    finish('output-limit');
    // Stop the learner's synchronous loop: throwing is caught by runInContext below.
    throw new realm.Error('ACADEMY_OUTPUT_LIMIT');
  }
  outputBytes += size;
  entries += 1;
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
    realm.call(fn, args);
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
  queueMicrotask(() => realm.call(fn));
}

// DONT_CONTEXTIFY: the global object is an ordinary object of the learner's realm. A contextified
// `{}` would resolve inherited names (`constructor`, `hasOwnProperty`, ...) through the host
// `{}`'s prototype chain, to host objects.
const context = vm.createContext(vm.constants.DONT_CONTEXTIFY, {
  codeGeneration: { strings: false, wasm: false },
});
const setup = new vm.Script(`(${contextSetup})`, { filename: 'academy-setup.js' });
const realm = setup.runInContext(context)({ log, addTimer, clearTimer, enqueue }, OFF_HEAP_GLOBALS);

/**
 * Without this, import() rejects with Node's own host-realm TypeError. Beginners have no modules,
 * so it is refused with an error from the learner's realm. Node calls it only with
 * --experimental-vm-modules (index.ts). This is a host function, not one of the guarded ones: a
 * stack overflow at its entry hands learner code a host RangeError (docs/SECURITY.md risk 3).
 */
function refuseImport() {
  throw new realm.TypeError('Modules cannot be imported in the academy sandbox.');
}

let script;
try {
  script = new vm.Script(code, { filename: FILE, importModuleDynamically: refuseImport });
} catch (err) {
  finish('syntax-error', errorInfo(err));
}

if (script) {
  const deadline = performance.now() + timeoutMs;
  try {
    script.runInContext(context, { timeout: timeoutMs });
  } catch (err) {
    // Read inside the learner's realm; a learner faking the code only mislabels their own run.
    const timedOut = attempt(
      () => realm.readThrown(err).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT',
      false,
    );
    if (timedOut) finish('timeout');
    else if (!finished) finish('runtime-error', errorInfo(err));
  }
  // The learner's synchronous code has returned: write what it printed.
  scheduleFlush();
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
  // In case a stack overflow stopped finish() from scheduling the final write.
  scheduleFlush();
}
