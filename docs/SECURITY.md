# Security

Last updated: 2026-12-27. Read this before changing anything that runs learner code, listens on a
port, or serves content.

The sandbox described here is the hardened one built in the sandbox fix rounds. It is on `main`
(merged at `541b0a2`; the sandbox files are byte-identical to the fix-round-3 commit `fe6e037`). See
[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for what has been verified. Statements below
about flags, limits and tests describe that code, read from `packages/sandbox/src/index.ts`, `packages/sandbox/src/harness.mjs`
and `packages/sandbox/test/*.test.ts`.

Related: [ARCHITECTURE.md](ARCHITECTURE.md), [TESTING_STRATEGY.md](TESTING_STRATEGY.md),
[PRACTICE_ENVIRONMENTS.md](PRACTICE_ENVIRONMENTS.md).

## Trust boundary

- **One learner on their own machine.** The academy is a local learning tool, not a service. There
  are no accounts, no login, no remote users, no telemetry and no AI services.
- **The code that runs is the learner's own.** The threat the sandbox answers is a beginner's
  mistakes (endless loops, huge output, running out of memory) and a curious learner's experiments,
  not a hostile remote party. It also limits what a snippet pasted from somewhere else can do.
- **Learner code never runs in the API process.** Every run is a separate child process with
  Node's permission model switched on.
- **The academy binds to `127.0.0.1`** (loopback). No other computer on the network can reach it.
  In development (`npm run dev`) the Vite UI server sets no `host` in `apps/academy/vite.config.ts`,
  so it uses Vite's default, `localhost`; that is also a loopback name, but it is not literally the
  address `127.0.0.1` and may resolve to `::1`. It is not exposed to the network.

## Network binding and the API

- The server listens on `127.0.0.1` only (`apps/api/src/config.ts`, not configurable). The default
  port is `4400` (`ACADEMY_PORT`).
- The API has no authentication, because it is reachable only from the same machine. To stop other
  websites open in the learner's browser from using it, every `/api` request goes through the
  local-origin guard (`apps/api/src/local-origin.ts`):
  - `Host` must be `127.0.0.1` or `localhost` on an academy port, else `403 FORBIDDEN_HOST` (stops
    DNS rebinding).
  - Every method except `GET` and `HEAD` must have `Content-Type: application/json`, else
    `415 UNSUPPORTED_MEDIA_TYPE`, and any `Origin` header must be an academy origin, else
    `403 FORBIDDEN_ORIGIN`. Another site can send JSON only after a CORS preflight, which the API
    never approves.
- The API sends no CORS headers. The request body limit is 200 kB, and submitted code is limited to
  50 000 characters.
- Tests: `apps/api/test/local-origin.test.ts` (foreign Host, text/plain and form posts, no-cors
  fetches, same-origin and dev-proxy posts, port 80).
- Content is protected the same way as code: the browser receives only public shapes (no hint text,
  no solutions, no graders, no answer keys). Hints and solutions are revealed by the server on
  request. Exercises that only belong to an assessment are not served by the lesson exercise
  endpoints (`apps/api/test/lesson-exercise-gating.test.ts`). Assessment attempts do not send answers
  (`apps/api/test/assessments.test.ts`).
- The data is stored unencrypted in `data/academy.db`. It holds the learner's code, results and
  name.

## The sandbox

Package: `packages/sandbox`. It runs one learner program per child process and reports a
`SandboxOutcome`. **The child process plus Node's permission model is the security boundary. The
`vm` module inside the child is defence in depth, not the boundary.**

### Node flags

`buildNodeArgs(limits)` returns exactly these arguments, in this order, and the child is started with
`process.execPath` (the same Node that runs the server):

| Flag                                      | Why it is there                                                                                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--permission`                            | Turns on Node's permission model: everything is denied unless allowed                                                                                                                                                     |
| `--allow-fs-read=<harness.mjs>`           | The only file the child may read is the harness script itself                                                                                                                                                             |
| `--max-old-space-size=<memoryMb>`         | Caps V8's old-generation heap (default 64 MB)                                                                                                                                                                             |
| `--disallow-code-generation-from-strings` | `eval` and `new Function` throw `EvalError`                                                                                                                                                                               |
| `--frozen-intrinsics`                     | Freezes the host's built-in objects. **Load-bearing**: for the known open route in risk 3 below, and for any route not yet found, it is what stops learner code from changing the harness's prototypes and forging a pass |
| `--no-experimental-sqlite`                | `node:sqlite` is not covered by the permission model, so it is switched off by flag                                                                                                                                       |
| `--experimental-vm-modules`               | Only so Node calls the harness's `import()` refusal (so `import()` rejects with a learner-realm `TypeError`)                                                                                                              |
| `--no-warnings`                           | Keeps experimental-feature warnings off the child's stderr                                                                                                                                                                |
| `<harness.mjs>`                           | The script to run (always last)                                                                                                                                                                                           |

Never granted (a test asserts none of these appear): `--allow-fs-write`, `--allow-net`,
`--allow-child-process`, `--allow-worker`, `--allow-addons`. So the child cannot write files, open
network connections, start processes, start worker threads or load native addons.

The sandbox needs Node 26 for this flag set (`engines.node >= 26`). `--frozen-intrinsics` and
`--experimental-vm-modules` are experimental; a Node upgrade can change them, which is why the tests
below run the real flag list.

### Environment, working directory and stdio

- The environment is emptied: `env: {}` on macOS and Linux. On Windows only `SystemRoot` is passed,
  because Node cannot start without it. No parent environment variable (tokens, `PATH`, the academy's
  own settings) reaches learner code. (macOS adds `__CF_USER_TEXT_ENCODING` anyway; risk 13.)
- The working directory is the harness's folder. The child gets pipes for stdin, stdout and stderr;
  the code and limits arrive as one JSON message on stdin, and output leaves as newline-delimited
  JSON on stdout.

### Limits

| Limit               | Default                                     | Enforced by                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run time            | 3000 ms (`timeoutMs`)                       | The harness: vm `timeout` for synchronous code and a deadline timer for timers and promises. The parent: `SIGKILL` at `timeoutMs` + 2000 ms (startup grace) if the child has not finished                                                                                                            |
| Heap                | 64 MB (`memoryMb`)                          | `--max-old-space-size`. An out-of-memory exit (stderr mentions "heap out of memory" or "Reached heap limit") is reported as `memory-limit`                                                                                                                                                           |
| Output              | 100 000 bytes (`maxOutputBytes`)            | The harness counts each console call as its text bytes plus one newline byte, as a real stdout would print it, so an empty line costs 1 byte. It stops the run at the cap; the parent counts the same way again, truncates, and kills the child. Output beyond the cap is cut and `truncated` is set |
| Console entries     | 5 000 (`maxLogEntries`)                     | The harness and the parent each end the run with `output-limit` (and `truncated`) at the next console call, so the page that shows the output never receives more than 5 000 entries                                                                                                                 |
| Concurrency         | 2 child processes at once (`maxConcurrent`) | The parent queues further runs                                                                                                                                                                                                                                                                       |
| Submitted code size | 50 000 characters                           | The API's request schema                                                                                                                                                                                                                                                                             |
| Console line buffer | `6 x maxOutputBytes + 8 KiB`                | The parent stops a child that sends a single line longer than any legal message                                                                                                                                                                                                                      |
| Error text          | name 100, message 1000 characters           | The harness clips them, so a huge error message is not reported as `output-limit`                                                                                                                                                                                                                    |
| Child stderr kept   | first 10 000 characters                     | The parent keeps it only to recognise out-of-memory and to explain an unexpected exit                                                                                                                                                                                                                |

The ranges documented in `SandboxLimitsSchema` (`packages/shared/src/sandbox.ts`: timeout 100 to
10 000 ms, memory 16 to 512 MB, output 1 000 to 1 000 000 bytes, console entries 1 to 1 000 000)
are not checked at run time;
callers pass trusted values.

Outcomes: `ok`, `runtime-error` (name, message, line, column), `syntax-error`, `timeout`,
`memory-limit`, `output-limit`, `internal-error` (the sandbox failed, for example it could not start,
or the system is out of file handles; reported, never thrown).

### Code-generation ban

`--disallow-code-generation-from-strings` and the vm context option
`codeGeneration: { strings: false, wasm: false }` both apply. `eval(...)` and `new Function(...)`
(including the `this.constructor.constructor("return process")()` trick) throw `EvalError`; the
academy explains this to the learner ("`eval` and `new Function` are switched off in the academy sandbox for safety").

### The learner's `vm` realm

Learner code runs through `vm.Script` in a fresh context made with `vm.constants.DONT_CONTEXTIFY`,
so its global object, and every global it sees, belongs to the learner's own realm. What the learner
sees:

- Only `console` (`log`, `info`, `debug` to stdout; `error`, `warn` to stderr), `setTimeout`,
  `setInterval`, `clearTimeout`, `clearInterval`, `queueMicrotask`, `Proxy`, and the standard
  JavaScript built-ins. No `require`, `process` or `fetch` (a test prints `typeof` of each).
- No off-heap binary types, which `--max-old-space-size` cannot limit: `ArrayBuffer`,
  `SharedArrayBuffer`, `DataView`, `Atomics`, `WebAssembly` and every typed array (including
  `Float16Array` and the BigInt arrays) are deleted from the global scope.
- Console formatting runs with `customInspect: false`, so a learner-defined `[util.inspect.custom]`
  is not called.
- Timer and microtask callbacks are called through a trampoline built inside the learner realm, and
  thrown values are read inside it, so host code does not touch them directly.
- `Proxy` is wrapped so that every proxy handler gets argument lists and property descriptors copied
  into the learner realm before the learner's trap runs.
- Host functions handed to the realm validate their input and throw only errors made in the learner
  realm.
- `import()` is refused with a learner-realm `TypeError` ("Modules cannot be imported in the academy
  sandbox.").
- Before learner code runs, dangerous members of the host `process` are deleted: `getBuiltinModule`,
  `binding`, `_linkedBinding`, `dlopen`, `kill`, `_kill`, `_debugProcess`, `_debugEnd`, `execve`,
  `abort`, `chdir`, `setuid`, `setgid`, `seteuid`, `setegid`, `setgroups`, `initgroups`,
  `loadEnvFile`, `report`, `_getActiveHandles`, `_getActiveRequests`.

This is the "closed routes" list of risk 3. It is not proven complete.

### Output cap and process kill

- The harness enforces the output cap itself, so a tight loop of `console.log` cannot fill the
  child's memory before the parent notices: at the cap it sends the part that fits (its text plus
  the newline stay inside the cap), reports `output-limit`, and throws inside the learner's loop to
  stop it. Both caps apply: 100 000 bytes, where every console call costs its text plus one newline
  byte, and 5 000 console entries. Together they bound how much the harness queues and how big a
  run's logs can be, empty lines included (`while (true) console.log('')` ends as `output-limit`
  after 5 000 entries, in about a tenth of a second, instead of running to the timeout with about
  500 000 entries).
- The parent enforces it again and also kills: on output over the cap, on a single over-long line, and
  at `timeoutMs` + 2000 ms, it sends `SIGKILL` to the child and settles the run. The run's promise
  always resolves and never rejects, so a failed run cannot take the server down.
- Console output is queued and written from a fresh stack when the stack is nearly exhausted, so a
  runaway recursion still reports a `RangeError` instead of hanging (risk 10). The exception is a
  recursion that prints on every call: it reaches the 5 000-entry cap first (risk 12).

### How the sandbox is tested

All in `packages/sandbox/test` (69 tests: 17 in `permissions.test.ts`, 35 in
`sandbox.test.ts`, 17 in `output-cap.test.ts`), using real child processes.

| Guarantee                                                                                                 | Test (name or topic)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| fs read and write, child processes, workers, network, `node:sqlite` and the parent environment are denied | "denies fs, child processes, workers, network, sqlite files, and parent env" (runs the real flags with a probe; expects `ERR_ACCESS_DENIED` and that no SQLite file appears; also checks frozen intrinsics are on)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The flag list has the harness last and never grants write, net, child, worker or addons                   | "puts the harness path last and never grants write/net/child/worker/addons"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Each flag is accepted by this Node with no stderr noise                                                   | "freezes host intrinsics, disables node:sqlite, and lets the harness refuse import(), with flags this Node accepts"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Code generation from strings is blocked                                                                   | "blocks the Function-constructor escape" (an `EvalError`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A reviewed escape chain through host errors does not work                                                 | "blocks the reviewed escape chain, so no SQLite file is written and process.kill is never reached", and the same "without --frozen-intrinsics, including from the bare constructor global"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Learner code only sees its own realm                                                                      | "learner code only ever sees objects from its own realm" (inherited global names, 13 routes that call Proxy traps, thrown values, timer and microtask callbacks)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Host `process` capabilities are stripped                                                                  | "strips dangerous capabilities from the host process and keeps messaging working"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Harness functions never hand over a host error                                                            | "never hands learner code a host error from the harness's own functions, even from a stack overflow inside them" (covers the guarded timer, microtask and console functions; it does not exercise `refuseImport`, see risk 3); "throws errors from its own realm for bad timer, microtask, and console input"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `import()` is refused with a learner-realm error                                                          | "rejects import() with a learner-realm TypeError"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| A result cannot be forged by planting `toJSON` on `Object.prototype`                                      | "cannot forge a passing result through toJSON ... under the shipped flags"; the same without `--frozen-intrinsics` through the bare constructor, Proxy traps and the `import()` error; and "cannot forge through the known open route, host RangeErrors near the stack limit, under the shipped flags"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Timeout stops loops, endless timers, late timers, and a stuck event loop                                  | "stops a synchronous infinite loop", "stops a program whose timer never ends", "stops a timer that fires after the time limit, on the harness wall clock", "kills a child whose event loop is stuck, so the harness deadline cannot fire"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| The process is gone after a timeout                                                                       | "kills the child process after a timeout" (the pid no longer exists); "SIGKILLs a child that ignores its deadline and never answers" (signal is `SIGKILL`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Memory and output limits                                                                                  | "stops a program that uses too much memory" (`memory-limit`); "stops a program that prints too much" (`output-limit`, truncated, within the cap); "stops a child that floods stdout without newlines, before the parent buffers it all"; in `output-cap.test.ts`: "ends %s as output-limit, quickly, with a bounded log" (for `while (true) console.log('')` and `for (;;) console.log()`), "charges one byte for each empty line, end to end", "charges one byte for each empty line, parent side (a child that ignores the cap)", "lets a program fill the byte cap exactly, and stops it one line later", "lets 5000 console calls through", "stops at the 5001st console call with output-limit, and keeps the first 5000", "is enforced by the parent too, for a child that sends more than the limit", "is enforced by the harness itself: it reports output-limit and sends no more than the limit", "bounds empty lines logged close to the stack limit (no memory-limit, no lost output)" |
| Binary globals are removed and cannot be reached                                                          | "removes binary buffers, typed arrays, Atomics, and WebAssembly", "leaves no path to them through prototypes or properties of what remains", "cannot allocate large off-heap buffers"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Concurrency is limited to 2                                                                               | "never runs more children at once than maxConcurrent" (with a control run that proves the measurement sees overlap)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Startup failures do not crash the server                                                                  | "resolves internal-error, without crashing, when the system is out of file handles", "resolves internal-error when spawn throws"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Stack overflows still report and still print                                                              | "reports infinite recursion that prints as a RangeError, well before the time limit", "keeps printing after a stack overflow that the program catches", "keeps output working when a stack overflow lands anywhere inside console.log" (these three lift the entry cap with `maxLogEntries`, because they print at every depth; "ends as output-limit at the default cap, before the stack overflows (about 10 000 calls in)" pins the default, risk 12)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Learner programs still behave normally                                                                    | "captures console.log output in order", "formats values like Node does", "waits for timers and promises", "keeps Proxy working for ordinary handlers", and error reporting tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

Content is also run through the real sandbox by `npm run content:check`, which executes every
reference solution and every starter. The browser-level behaviour (an endless loop and a syntax error
explained to the learner) is covered by `tests/e2e/feedback.spec.ts`.

## What the sandbox does NOT guarantee

This section is the residual-risk list from sandbox fix round 3, the final list for the milestone
(it replaces the round 1 and round 2 lists). If a later round changes it, replace everything between
the two comment markers and update [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

<!-- residual-risks:start (source: sandbox fix round 3, commit fe6e037, amended with the round-3 re-review's Minor findings M-1 to M-3 and the final wave's output-cap fix, items 10 and 12) -->

At a glance:

- CPU can be used until the timeout (plus 2 seconds).
- `vm` is not a security boundary, and one known route by which a host object can reach learner code
  is open (risk 3). Only `--frozen-intrinsics` stops it from forging a result.
- Nothing here protects against someone who already has access to the machine or the data folder.
- Grading can be tampered with locally. This is a learning tool, not an exam system.

The full list:

1. **Memory.**
   - `--max-old-space-size` caps only V8's old generation. Strings, arrays and objects count against
     it, including the harness's own output queue, and the binary types are gone.
   - Native allocations do not count: young generation, code space, compiled RegExps, Intl/ICU,
     Temporal internals.
   - There is no OS-level cap. Growth is bounded by the run time (hard kill at timeout + 2 s) and by
     process exit.
2. **CPU.** Up to timeout + 2 s per run, 2 concurrent by default. A callback that never returns, or
   microtask starvation, blocks the harness deadline, so only the parent's `SIGKILL` ends it.
3. **`vm` is not a boundary.**
   - **Closed routes.** The vm layer closes these routes by which host objects could reach learner
     code:
     - the global object belongs to the learner's realm (`DONT_CONTEXTIFY`);
     - timer and microtask callbacks run through an in-realm trampoline;
     - thrown values are read in the learner's realm;
     - an academy Proxy handler copies calling-realm argument lists and descriptors;
     - `import()` is refused with a learner-realm error;
     - the guarded host functions (console, timers, microtasks) throw only learner-realm errors.

     Tests show no host object through these routes, with and without `--frozen-intrinsics`. One
     exception to "host functions throw only learner-realm errors" is known: `refuseImport` (the
     `import()` refusal) is itself a host function, so a stack overflow at its entry hands learner
     code a host `RangeError` (re-review M-1).

   - **Direct calls that remain.** Harness code still calls learner functions directly while it
     formats console output (getters, `toString`, `toJSON`, `Symbol.toPrimitive`,
     `Symbol.hasInstance`, `Error.prepareStackTrace`), and Node's `vm` reads `stack` from C++. Plain
     functions get no host objects that way; Proxy traps get copies.
   - **Known open route.** Near the stack limit, Node's own host callbacks overflow and throw a
     host-realm `RangeError` into learner code. Two places do this:
     - stack-trace formatting when learner code reads `err.stack` (or reads it after
       `Error.captureStackTrace`): about 31 of 360 depths in the reviewer's sweep;
     - the `import()` machinery: about 11 to 12 synchronous throws and 3 rejections per sweep in the
       implementer's.

     Most of this route cannot be closed by the harness, because the frames are Node's. One slice
     could be: the call into `refuseImport` is a harness frame, and moving that function into the
     learner realm would turn its host `RangeError` into a learner-realm one (re-review M-1; not
     done). Without `--frozen-intrinsics` it
     forges a pass (3 of 3 runs). With the flag, the plant is blocked, and a test checks that.

   - The list is not proven complete.
   - If learner code ever reached the host `process`, it would get:
     - `stdout` and `stdin`, enough to forge the result messages and so the grade;
     - `exit` and `reallyExit`, `emitWarning`, `on` and `emit`, and
       `setUncaughtExceptionCaptureCallback`;
     - `cwd`, `argv` and `env`.

     The permission model would still block fs, network, child processes, workers, addons, WASI and
     the inspector.
4. **Gaps in the permission model itself** (found with a probe using the same flags and a full
   `process`):
   - `process.kill(ppid, 0)`, and signals to any of the user's processes, are allowed;
   - `process._debugProcess` is allowed, and can open another Node's inspector;
   - the `node:os` user name, home directory and hostname are readable;
   - `process.cwd()` is readable.

   In the harness these exist only on the stripped `process`. `node:sqlite` is off only through
   `--no-experimental-sqlite`. Any future built-in that does its own I/O outside the permission model
   would be a new gap, so keep the `engines` pin and the denial tests.

5. **`--frozen-intrinsics` is experimental and load-bearing, for a known route.**
   - For the open route in item 3, frozen host intrinsics are the only thing stopping learner code
     from changing the harness's prototypes, and that forges results (item 6b). The flag is also the
     backstop for any route not yet found.
   - Its list may lag new V8 intrinsics, and not every reachable host object is guaranteed frozen:
     the reviewer found an unfrozen Node error prototype, reachable only through the now-closed
     `import()` error, and (re-review M-2) the open route reaches an unfrozen host function, the host
     realm's error `stack` accessor. Under the shipped flags learner code can add properties to it
     and redefine its `name` or prototype; no forge was found, because V8 calls it natively and no
     host code reads properties of it. Node prints "Frozen intristics is an experimental feature" without
     `--no-warnings`.
   - Keep the flag. Do not drop it without a replacement, for example the harness freezing the host
     intrinsics reachable from host errors itself.
6. **Grading integrity.**
   - (a) Learner code can change its own realm's globals, for example `console.log`, and fake the vm
     timeout code (`throw { code: 'ERR_SCRIPT_EXECUTION_TIMEOUT' }`). Also, an unhandled rejection
     raised near the stack limit can be dropped by Node (the child's stderr shows
     `Exception in PromiseRejectCallback … RangeError`), so the run can end `ok`. All of these only
     mislabel the learner's own run. Likewise (re-review M-3), a handled `import()` called
     repeatedly inside a runaway recursion near the stack limit can end `runtime-error`
     ("Modules cannot be imported in the academy sandbox."), because one of Node's host promises
     is left unhandled and reaches the harness's `unhandledRejection` handler.
   - (b) Given a host object and no `--frozen-intrinsics`, a learner can forge a pass.
     `Object.defineProperty(<host Object.prototype>, 'toJSON', { get() { if (this && this.t === 'done') return () => ({ t: 'done', kind: 'ok' }) } })`
     rewrites the harness's `done` message. For the routes item 3 closes, both item 3 and item 5
     block this. For the known open route, only item 5 does. There are tests for both cases.
7. **Information leak.** No custom `prepareStackTrace` is needed: `console.log(new Error('e'))` or
   `err.stack` prints host frames with the absolute harness path, for example
   `at file:///Users/<user>/playwright-learn/.../packages/sandbox/src/harness.mjs:471:12`, plus
   `node:vm`, `node:internal/timers` and `academy-setup.js` frames. That reveals the install path and
   the OS user name. A `CallSite`'s `getFileName()` does the same.
8. **Under file-handle exhaustion** every run returns `internal-error`, with no crash and no retry.
9. **A blocking timer callback.** If a learner timer callback blocks after the harness has sent
   `done`, the parent kills the child at timeout + 2 s and reports `timeout`.
10. **Output path.**
    - Console output is written immediately only while at least 64 KB of stack is left. Nearer the
      limit it is queued and written once the stack unwinds, so lines logged near the limit just
      before the event loop blocks are lost (the run ends as `timeout`).
    - Queued lines count toward the output cap like any other (text plus one newline byte, and one
      of the 5 000 entries), so the queue is bounded too: empty lines printed in a loop near the
      stack limit end as `output-limit` after 5 000 entries. They used to grow the queue until the
      heap ran out (`memory-limit` with no logs).
    - 64 KB covers V8's 40 KB lazy-compile reserve plus the write path. A future Node that needs
      more could bring the stuck stream back; the recursion and overflow-sweep tests would catch it.
    - The check costs about 2.7 microseconds per console call.
11. **`Proxy` fidelity (not a security issue).**
    - Traps receive copies of argument lists and descriptors.
    - `console.log('%o', proxy)` shows the academy's handler.
    - `String(Proxy)` is `function () { [native code] }`.
    - A non-callable trap throws `Function.prototype.apply was called on 5, which is a number and not a function`
      instead of V8's `'5' returned for property 'get' of object '#<Object>' is not a function`
      (deferred).
12. **The output caps stop a runaway recursion that prints before the stack overflows.**
    - The output cap counts one newline byte per console call and there is a 5 000-entry cap, so
      empty lines are no longer free (they used to bypass the 100 000-byte cap).
    - The price: a program that prints on every call of a runaway recursion (for example
      `function countDown(n) { console.log(n); countDown(n - 1); }`) reaches 5 000 entries before the
      stack overflows (about 10 000 calls deep on the machine tested), so it ends as `output-limit`,
      not as `RangeError: Maximum call stack size exceeded`. A recursion that does not print, or
      prints less, still reports the `RangeError`. A test pins this ("ends as output-limit at the
      default cap, before the stack overflows (about 10 000 calls in)"). The limit is
      `DEFAULT_LIMITS.maxLogEntries`; raising it above the stack depth restores the `RangeError`
      for that program and allows larger logs.
13. **macOS environment key.** On macOS the child's `process.env` still contains
    `__CF_USER_TEXT_ENCODING` even though `env: {}` is passed (deferred).
14. **`--experimental-vm-modules` is enabled**, only so that Node calls the harness's `import()`
    refusal. It also exposes `vm.SourceTextModule` and `vm.SyntheticModule` on the host `vm` module,
    which learner code cannot reach. It is experimental; if a Node version changes how
    `importModuleDynamically` is handled, the import tests will catch it.

<!-- residual-risks:end -->

### Other limits of the design

- **Anyone with access to the machine** can read the repository, the sandbox, the answer keys
  (`packages/curriculum/content/**/grading.ts`) and the database, and can edit them. The academy does
  not defend against its own user and does not try to be an exam system.
- **The academy API itself has no authentication.** It relies on the loopback binding and the
  local-origin guard. Another program running as the same user on the same machine can call it.
- The learner can read the reference solutions in the source files. The unlock policy exists to
  encourage trying, not to keep secrets.

## Dependency install scripts

`npm install` runs, through `postinstall`, `prisma generate`, and some dependencies have their own
install scripts. npm 11 blocks dependency install scripts unless they are approved in the root
`package.json`:

```json
"allowScripts": { "prisma": true, "@prisma/engines": true, "better-sqlite3": true, "fsevents": false }
```

| Package           | Allowed | Why                                                                                                                                             |
| ----------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma`          | yes     | The Prisma command line is needed to generate the client and run migrations                                                                     |
| `@prisma/engines` | yes     | Fetches the engine binaries that Prisma needs. In restricted developer environments the Prisma CLI needs network access to `binaries.prisma.sh` |
| `better-sqlite3`  | yes     | A native module: its install step fetches a prebuilt binary, or builds one from source                                                          |
| `fsevents`        | no      | An optional macOS file-watching add-on used by development tools; the academy does not need it                                                  |

Adding a dependency that needs an install script means a deliberate edit to `allowScripts` and a
review of that package. Lock-file changes (`package-lock.json`) are reviewed like code.

## What the academy does not do

No telemetry, no analytics, no CDN or other runtime requests to the internet (the editor and its
workers are bundled locally), no AI services, no accounts. Nothing in the code needs the internet at
run time. That the app works with the network switched off has not been verified in a browser (see
[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)).

## Reporting a problem

- For a bug or a question, open an issue in the project repository.
- For a way to escape the sandbox, to read or change files outside what the academy should touch, or
  to reach the API from another website: do not publish details first. Contact the maintainer
  privately, with the steps to reproduce, the Node version (`node -v`), your operating system, and
  the commit (`git log -1`).
- If you change the sandbox flags, the harness, the local-origin guard or the allowed install
  scripts, update this document and the matching tests in the same change.
