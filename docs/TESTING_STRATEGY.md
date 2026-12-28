# Testing strategy

Last updated: 2026-12-27. This document says what is tested, with which tool, where the tests live,
how to run them, what CI does, and how to debug a failing end-to-end test. Nothing here claims a
test passed; results are recorded, with the command that produced them, in
[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

Related: [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md),
[ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md), [CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).

## Rules

- Write the test first for business logic (grading, mastery, recommendations, sandbox outcomes, API
  behaviour), watch it fail for the right reason, then make it pass.
- Never report a test as passing without running it and reading the result. Report skips as skips.
- Every exercise in the curriculum is verified by running it: `npm run content:check` executes each
  reference solution (must pass) and each starter (must fail) through the real sandbox, and checks
  that every answer key is accepted by the grader.
- Learner workflows are covered by end-to-end tests that drive a real browser against a real server.
- Tests must be deterministic (see [Determinism rules](#determinism-rules)).

## Layers

| Layer                | Tool                                                                 | What it proves                                                                                                                                                                                                                                                             | Where                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                 | Vitest                                                               | Pure logic: shared schemas, stdout checks, quiz grading and normalisation, error explanations, content validator and loader, Markdown parser, mastery and recommendation rules, solution policy, UI helpers (theme, formatting, terminal engine, assessment attempt state) | `packages/*/test`, `apps/academy/test`, `apps/api/test/mastery.test.ts`, `apps/api/test/solution-policy.test.ts`                              |
| Content verification | Vitest and `npm run content:check`                                   | The shipped curriculum loads and validates; every reference solution passes its grader; every starter fails it; every answer key is accepted                                                                                                                               | `packages/curriculum/test/default-content.test.ts`, `packages/curriculum/test/verify.test.ts`, `packages/curriculum/scripts/check-content.ts` |
| Sandbox              | Vitest, real child processes                                         | Each outcome kind; denial of fs, network, child processes, workers, `node:sqlite` and the environment; limits and process kill; learner realm isolation; the known open route is pinned by a test                                                                          | `packages/sandbox/test` (see [SECURITY.md](SECURITY.md#how-the-sandbox-is-tested))                                                            |
| API integration      | Vitest and `light-my-request`, a temporary SQLite file per test file | Routes, validation and the error envelope, progress persistence, submissions, solution policy, assessment attempts, local-origin guard, assessment-only exercise gating, dashboard and reset                                                                               | `apps/api/test`                                                                                                                               |
| Launcher             | Vitest, real child process and port                                  | `npm start`'s entry point migrates, serves `/api/health` on `127.0.0.1`, shuts down on `SIGTERM`, and explains a port that is already in use                                                                                                                               | `apps/api/test/launcher.test.ts`                                                                                                              |
| UI components        | Vitest (server-rendered markup, `react-dom/server`)                  | Labels and structure that the e2e tests locate elements by; no browser behaviour. Result fixtures are built by calling the real evaluation functions (`apps/academy/test/real-results.ts`), so they match what the server sends                                            | `apps/academy/test/*.test.tsx`                                                                                                                |
| End to end           | Playwright Test, `@axe-core/playwright` (Chromium)                   | The learner journey in a real browser, restart persistence, assessment, feedback for broken code, theme and settings, accessibility, keyboard skip link                                                                                                                    | `tests/e2e`                                                                                                                                   |
| Static checks        | ESLint, `tsc`, Prettier                                              | Style, types, import boundaries (`no-restricted-imports`), formatting                                                                                                                                                                                                      | whole repository                                                                                                                              |

### Notes on specific layers

- **API tests do not open a port.** `apps/api/test/request.ts` sends requests straight into the
  Express app with `light-my-request`. Each test file creates a temporary directory, applies the
  real migrations to a new SQLite file and uses `loadFixtureCurriculum()` (a small fixture curriculum
  exported from `@academy/curriculum/testing`). They accept a fake `CodeRunner` or the real sandbox,
  and an injectable clock and random source. Requests carry the `Host` header and JSON content type
  that the local-origin guard requires.
- **Launcher tests need a port.** They spawn `apps/api/src/main.ts` and listen on `127.0.0.1`. If the
  shell cannot bind a port (some restricted environments), the two launcher tests are skipped with a
  warning unless the environment variable `CI` is set. A skip is not a pass: check the output.
- **Content verification uses the real sandbox** (`createSandbox({ maxConcurrent: 4 })`), so it
  needs the ability to spawn Node child processes.
- **Fixture content.** `packages/curriculum/test/fixtures/content` is a deliberately tiny curriculum
  used to test the loader, validator and API without depending on shipped lessons.
- **UI tests** are not a substitute for e2e: they render to static markup. Typing, focus, Monaco and
  navigation are covered only by the e2e suite.

## Commands

All are run from the repository root.

| Command                                   | What it does                                                                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                | `vitest run`: every Vitest project (`shared`, `evaluation`, `sandbox`, `curriculum`, `academy`, `api`) once                              |
| `npm run test:watch`                      | Vitest in watch mode                                                                                                                     |
| `npx vitest run --project api`            | One project. The names are `shared`, `evaluation`, `sandbox`, `curriculum`, `academy`, `api`                                             |
| `npm run content:check`                   | Load and validate all content, then run every reference solution and starter in the sandbox; prints `Content OK (version …)` with counts |
| `npm run lint`                            | ESLint over the repository                                                                                                               |
| `npm run format:check` / `npm run format` | Prettier check / write                                                                                                                   |
| `npm run typecheck`                       | `tsc --noEmit` in every workspace                                                                                                        |
| `npm run build`                           | Build the web app (`vite build` in `apps/academy`)                                                                                       |
| `npm run test:e2e`                        | Build the web app, then run the Playwright suite (`playwright test -c tests/e2e/playwright.config.ts`)                                   |
| `npm run verify`                          | `lint`, `format:check`, `typecheck`, `test`, `content:check`, then `test:e2e`, in that order, stopping at the first failure              |

First time only, install the browser the e2e suite uses: `npx playwright install chromium` (CI uses
`npx playwright install --with-deps chromium` on Linux).

## End-to-end tests

Location: `tests/e2e` (Playwright Test 1.66, one `chromium` project using the Desktop Chrome profile).

| File                      | Covers                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `learner-journey.spec.ts` | A new learner completes a lesson, fails then passes an exercise using a hint, restarts the server, and finds progress unchanged |
| `assessment.spec.ts`      | Passing the module assessment, retaking and failing it, history kept                                                            |
| `feedback.spec.ts`        | Running a lesson example in the sandbox; an infinite loop and a syntax error explained in plain English                         |
| `settings.spec.ts`        | Theme choice persists across reloads; renaming and resetting progress                                                           |
| `accessibility.spec.ts`   | axe (serious and critical violations) on the main pages in light and dark themes; keyboard users can skip to the main content   |

How the suite runs the app (`tests/e2e/fixtures.ts`): the `academy` fixture starts the real
launcher (`node apps/api/src/main.ts`) as a child process with `ACADEMY_PORT` set to `4410 +
workerIndex` and `ACADEMY_DATA_DIR` set to a fresh temporary directory, waits for `/api/health`,
and stops it with `SIGTERM` (then `SIGKILL`) afterwards. `academy.restart()` stops and starts the
server on the same data directory, which is how restart persistence is tested through the real
launcher. The built web app must exist, which is why `npm run test:e2e` builds first. Answers for
correct submissions are read from the private content (`helpers.ts` loads the default curriculum), so
the tests do not hard-code answers.

Configuration (`tests/e2e/playwright.config.ts`): test timeout 90 s, assertion timeout 15 s, not fully
parallel, 2 workers locally and 1 in CI, 1 retry in CI, `forbidOnly` in CI; trace and screenshot are
kept only for failures; an HTML report is written to `tests/e2e/playwright-report`.

### Debugging a failing e2e test

1. Read the failure message and the attached **server log**: when a test fails, the fixture attaches
   everything the server printed as `server-log` (also in the HTML report).
2. Open the report: `npx playwright show-report tests/e2e/playwright-report`.
3. Open the **trace** (kept on failure) from `tests/e2e/test-results/<test>/trace.zip`:
   `npx playwright show-trace <path-to-trace.zip>`. It shows each action, the page at that moment,
   network calls and console messages.
4. Re-run one test on its own, visibly: after one `npm run build`, run
   `npx playwright test -c tests/e2e/playwright.config.ts learner-journey --headed`, or add `--debug`
   to step through.
5. If the server will not start, check that the port `4410 + workerIndex` is free and that
   `apps/academy/dist` exists.
6. In CI, download the `playwright-report` artifact (it contains the report and `test-results`,
   kept 14 days).

## CI

`.github/workflows/ci.yml` (GitHub Actions), on pushes to `main` and on pull requests; one job,
`verify`, on `ubuntu-latest`, 30-minute limit, concurrent runs on the same ref cancel each other:

1. Check out, set up Node 26 with the npm cache.
2. `npm ci`
3. `npm run lint`
4. `npm run format:check`
5. `npm run typecheck`
6. `npm test`
7. `npm run content:check`
8. `npx playwright install --with-deps chromium`
9. `npm run test:e2e`
10. On failure, upload `tests/e2e/playwright-report` and `tests/e2e/test-results` as the
    `playwright-report` artifact.

Planned: a Windows job for the sandbox tests from Milestone 2 (the permission model can behave
differently per operating system, so the denial tests must run on each supported OS).

## Determinism rules

- No test depends on the current time, the network, a fixed port (except the e2e port range
  `4410+`), the learner's real `data/` folder, or the order of other tests.
- API tests use a temporary database per file and an injectable clock (`now`) and random source
  (`random`); assessment variants are tested with a fixed seed.
- Grading is a pure function of the submission, the exercise and the sandbox outcome. Sandbox
  outcomes are tested with programs whose behaviour does not depend on machine speed (limits are set
  small in tests so they trigger quickly).
- Where a fake is used (a fake `CodeRunner`, a fake `spawn`), a test or comment says what real
  behaviour it stands for, and a real-process test covers the same behaviour.
- A test that cannot run in an environment must skip visibly (as the launcher tests do), never pass
  silently.
- Flaky tests are fixed or removed, not retried until green. (CI allows one e2e retry as a safety net
  for browser start-up, not as a way to hide a race.)
- Content changes do not need new tests, but they must keep `npm run content:check` green. If you
  change a grader or an answer key, the content version changes; that is expected.

## Adding tests

- New grading or mastery rule: a unit test beside the code first.
- New API route or changed behaviour: an integration test in `apps/api/test`, including the error
  cases and that nothing is recorded when a request is refused.
- New exercise: nothing to write; run `npm run content:check`.
- New learner workflow or UI behaviour that matters: an e2e test that uses accessible roles and
  labels (the same ones a learner using a keyboard or screen reader depends on).
- Anything that touches the sandbox: a test in `packages/sandbox/test`, and an update to
  [SECURITY.md](SECURITY.md).
