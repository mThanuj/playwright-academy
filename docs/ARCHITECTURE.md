# Architecture

Last updated: 2026-12-27 (Milestone 1 code on `main` at `4752e96`, including the hardened sandbox
described in [SECURITY.md](SECURITY.md)). This document describes what is built. Anything not built yet is
labelled "planned" and points at the milestone that delivers it. The design intent is in the
[design spec](superpowers/specs/2026-12-25-playwright-academy-design.md); where the code differs
from the spec, the code is described here and the difference is listed in
[Deviations from the spec](#deviations-from-the-spec).

Related: [DATA_MODEL.md](DATA_MODEL.md), [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md),
[SECURITY.md](SECURITY.md), [TESTING_STRATEGY.md](TESTING_STRATEGY.md),
[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Topology

`npm start` builds the web app and then runs one Node process, which listens on one port.

```
 Browser ──► 127.0.0.1:4400  (ACADEMY_PORT)
              ├─ /            built React app (apps/academy/dist), with a fallback to index.html
              └─ /api/*       REST API (apps/api) ──► SQLite file  data/academy.db  (Prisma)
                                   │
                                   └─ per run, spawns ──► sandbox child process
                                                           node --permission … (packages/sandbox)

 Planned, Milestone 3 (not built): a second listener on 127.0.0.1:4500 for the practice lab.
 See PRACTICE_ENVIRONMENTS.md.
```

- The server binds `127.0.0.1` only (`host: '127.0.0.1'` in `apps/api/src/config.ts`; the value is
  not configurable).
- Defaults: port `4400` (`ACADEMY_PORT`), data directory `<repo>/data` (`ACADEMY_DATA_DIR`), database
  file `academy.db`. A port that is not a whole number from 1 to 65535 stops the start with a
  readable message. A port that is already taken stops it with the message "Port N is already in
  use" and an example of choosing another port.
- Learner code never runs in the API process. Each run is a separate child process (see
  [SECURITY.md](SECURITY.md)).

### Development topology

`npm run dev` (`scripts/dev.mjs`) starts two processes:

- `node --watch apps/api/src/main.ts` with `ACADEMY_DEV=1`. In this mode the API does not serve the
  built web app.
- The Vite dev server for `apps/academy` on port 5173 (`strictPort`). `vite.config.ts` sets no
  `host`, so Vite uses its default, `localhost` (a loopback name; `scripts/dev.mjs` prints
  `http://127.0.0.1:5173`). It proxies `/api` to `http://127.0.0.1:4400`.

The API's local-origin guard accepts requests addressed to either port (`devUiPort`, 5173).

## Packages and responsibilities

| Path                  | Package               | Responsibility                                                                                                                                                                                                                  |
| --------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/academy`        | `@academy/academy`    | React 19 + Vite 8 + Tailwind 4 single-page app. UI only. Talks to `/api` through a typed client that validates every response with the shared zod schemas. Monaco editor is bundled locally (no CDN).                           |
| `apps/api`            | `@academy/api`        | Express 5 server: REST routes, Prisma + SQLite persistence, progress, mastery and recommendations, submission orchestration, static hosting of the built web app, the launcher (`src/main.ts`), the local-origin guard.         |
| `packages/shared`     | `@academy/shared`     | zod schemas and inferred types: content shapes, API request/response contracts, `EvaluationResult`, sandbox types and the `CodeRunner` interface. Depends only on `zod`.                                                        |
| `packages/curriculum` | `@academy/curriculum` | Content source (`content/**`), Markdown lesson parser, loader, validator, public/private split, and the content verifier that runs reference solutions and starters in the sandbox. Produces one in-memory `Curriculum` object. |
| `packages/evaluation` | `@academy/evaluation` | Pure grading logic: stdout case checks, quiz grading, error explanations, score aggregation into `EvaluationResult`. The sandbox is injected through the `CodeRunner` interface, so it is unit-testable without processes.      |
| `packages/sandbox`    | `@academy/sandbox`    | Runs untrusted JavaScript in a locked-down child process with limits. Knows nothing about the curriculum. Imports only types from `@academy/shared`.                                                                            |
| `tests/e2e`           | (none)                | Playwright tests of the academy itself, run against a real server started with a temporary data directory.                                                                                                                      |
| `scripts`             | (none)                | `dev.mjs` (development runner).                                                                                                                                                                                                 |

Not built yet (planned): `apps/practice-apps` (M3), `packages/learner-cli` and `learner-workspace`
(M4). See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).

### Dependency direction

```
academy    ──► shared
api        ──► shared, curriculum, evaluation, sandbox
curriculum ──► shared, evaluation, sandbox
evaluation ──► shared
sandbox    ──► shared (types only)
shared     ──► zod
```

`curriculum` needs `evaluation` and `sandbox` only for `verifyCurriculum` (and its
`content:check` script), which runs content through the real grader. The `@academy/curriculum/testing`
export provides a small fixture curriculum for tests in other workspaces.

ESLint enforces the rules that matter most (`eslint.config.js`, `no-restricted-imports`):

- `apps/academy/src` may not import `@academy/api`, `sandbox`, `evaluation` or `curriculum`. The UI
  can only see shared contracts, so it cannot reach answers or graders.
- `packages/shared/src`, `packages/evaluation/src` and `packages/sandbox/src` may not import
  `@academy/api`, `curriculum` or `academy`.

The remaining edges are kept by review.

## Startup sequence (`apps/api/src/main.ts`)

1. `loadConfig()` reads `ACADEMY_PORT` and `ACADEMY_DATA_DIR`.
2. `loadDefaultCurriculum()` assembles, validates and loads all content. Any content error stops the
   start and lists every problem.
3. The data directory is created, and `runMigrations()` runs `prisma migrate deploy` (the Prisma CLI,
   run with `process.execPath`) against `data/academy.db`. This is safe on every start.
4. The Prisma client is created with the better-sqlite3 driver adapter, and the single `Learner`
   row is ensured.
5. If the web app has not been built (`apps/academy/dist/index.html` is missing) and
   `ACADEMY_DEV` is not `1`, a warning is printed.
6. The Express app is created with one shared sandbox (`createSandbox()`, at most 2 concurrent
   runs) and starts listening on `127.0.0.1`.
7. `SIGINT` and `SIGTERM` close the server, disconnect Prisma and exit (with a 3 second backstop).

Progress survives a restart because everything is in `data/academy.db`; nothing is kept in memory
except the loaded content.

## Request flows

### Lesson load

1. The browser opens `/lessons/:id`. The SPA fetches `GET /api/lessons/:id`.
2. The server looks the lesson up in the `Curriculum`, collects the exercise ids named by its
   `exercise` blocks, converts each to its public shape (`toPublicExercise`: no hints text, no
   solution, no grader), and adds the learner's `LessonProgress`, unmet prerequisite modules, and the
   previous and next lesson ids.
3. Each exercise block then fetches `GET /api/exercises/:id` for the learner's state (draft,
   attempts, revealed hints, solution availability). Quiz exercises also return their questions,
   resolved to one variant each with no answers.
4. The page reports progress with `POST /api/lessons/:id/progress` (status, last step) and sends
   time heartbeats (30 second beats, each at most 60 seconds, only while the tab is visible and
   focused).

### Code submission

1. The learner presses Submit. The client sends `POST /api/exercises/:id/submissions` with
   `{ "kind": "code", "code": "…" }` (and JSON content type).
2. The local-origin guard checks `Host`, `Origin` and `Content-Type`; the body is parsed (limit
   200 kB) and validated with the shared schema (code at most 50 000 characters).
3. `requireLessonExercise` looks the exercise up. Exercises that belong only to an assessment are
   answered as "not found".
4. `evaluateCodeSubmission` asks the injected `CodeRunner` (the sandbox) to run the code. The sandbox
   spawns a child process, collects the output and returns a `SandboxOutcome`. The evaluator checks
   the output against the grader cases and builds an `EvaluationResult`.
5. In one database transaction the server stores a `Submission` row (payload and full result as JSON)
   and updates `ExerciseProgress` (attempts, failed attempts, status, best score, draft).
6. The response (HTTP 201) carries the submission id, the result and the refreshed exercise state.
   The solution unlock policy is evaluated on every state read.

`POST /api/run` is the same path without grading or saving: it returns the console output and
explained errors only.

### Assessment

1. `POST /api/assessments/:id/attempts` picks a random seed on the server, stores an
   `AssessmentAttempt`, and returns one variant of each question (chosen from the seed) plus the
   code tasks. No answers are sent.
2. The learner answers and writes code, then `POST /api/assessments/attempts/:attemptId/submit` sends
   `{ answers, code }`. The server regenerates the same variants from the stored seed (ignoring any
   variant index the client claims), grades each question, runs each code task through the sandbox,
   scores, builds recommendations, and stores the answers and the full result on the attempt.
3. The attempt can be submitted only once (`ALREADY_SUBMITTED`); a second submit racing the first is
   caught by a conditional update.
4. Results are read back later with `GET /api/assessments/attempts/:attemptId`.

See [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md) for the scoring rules.

## Local-origin guard

Every request under `/api` first passes `localOriginGuard` (`apps/api/src/local-origin.ts`):

- `Host` must be `127.0.0.1` or `localhost` on the academy port or the dev UI port, otherwise
  `403 FORBIDDEN_HOST`. This blocks DNS rebinding.
- `GET` and `HEAD` then pass.
- For every other method, an `Origin` header (when the browser sends one) must be an academy origin,
  otherwise `403 FORBIDDEN_ORIGIN`; and `Content-Type` must be `application/json`, otherwise
  `415 UNSUPPORTED_MEDIA_TYPE`. A page on another origin can send JSON only after a CORS preflight,
  which this API never approves, so other pages (for example the practice lab, later) cannot change
  progress.

The typed client always sends `Content-Type: application/json` on non-GET requests, even with no
body.

## Errors

Every error response has one shape, and `message` is written for a beginner:

```json
{ "error": { "code": "NOT_FOUND", "message": "We couldn't find …", "details": [] } }
```

`details` is present only when there is something to add. Codes in use:

| Code                     | Status | Raised when                                                                    |
| ------------------------ | ------ | ------------------------------------------------------------------------------ |
| `FORBIDDEN_HOST`         | 403    | `Host` is not an academy address                                               |
| `FORBIDDEN_ORIGIN`       | 403    | A change request came from another website                                     |
| `UNSUPPORTED_MEDIA_TYPE` | 415    | A change request was not sent as JSON                                          |
| `INVALID_JSON`           | 400    | The body is not valid JSON                                                     |
| `TOO_LARGE`              | 413    | The body is over 200 kB                                                        |
| `VALIDATION_ERROR`       | 400    | The body failed its schema (`details` lists `path` and `message`)              |
| `NOT_FOUND`              | 404    | Unknown path, lesson, exercise, assessment, attempt or submission              |
| `NO_MORE_HINTS`          | 409    | Every hint has already been shown                                              |
| `WRONG_SUBMISSION_KIND`  | 400    | Code sent to a quiz or answers sent to a code exercise                         |
| `INVALID_ANSWER`         | 400    | A quiz answer names a variant that does not exist                              |
| `SOLUTION_LOCKED`        | 403    | The solution policy does not allow it yet                                      |
| `CONFIRMATION_REQUIRED`  | 409    | The solution needs `?confirm=true`                                             |
| `NOT_SUBMITTED`          | 409    | Results asked for an attempt that was never submitted (`details.assessmentId`) |
| `ALREADY_SUBMITTED`      | 409    | The attempt was already submitted                                              |
| `INTERNAL`               | 500    | Anything unexpected (the real error is logged to the server console)           |

## API endpoints

All paths are under `/api`. This table was written by reading `apps/api/src/routes/*.ts` (and the
router in `apps/api/src/app.ts`); a request to any other path under `/api` returns `404 NOT_FOUND`.
Request and response shapes are the schemas in `packages/shared/src/api.ts`.

| Method and path                                | Purpose                                                                                                                                           | Source file      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `GET /health`                                  | Liveness and content version (`{ status: "ok", contentVersion }`).                                                                                | `index.ts`       |
| `GET /curriculum`                              | Phases, modules and lesson summaries with learner status, assessment summary, unmet prerequisites.                                                | `curriculum.ts`  |
| `GET /lessons/:lessonId`                       | The lesson (steps and blocks), its public exercises, progress, prerequisites, neighbour lesson ids.                                               | `lessons.ts`     |
| `POST /lessons/:lessonId/progress`             | `{ status?, lastStepIndex?, timeSpentDeltaSec? }` (delta 0 to 60). Never downgrades a completed lesson.                                           | `lessons.ts`     |
| `GET /exercises/:exerciseId`                   | Public exercise, its questions (quizzes), and the learner's state. Lesson exercises only.                                                         | `exercises.ts`   |
| `PUT /exercises/:exerciseId/draft`             | Save editor code (`{ code }`).                                                                                                                    | `exercises.ts`   |
| `POST /exercises/:exerciseId/hints/next`       | Reveal and record the next hint. `409 NO_MORE_HINTS` after the last one. Code and quiz exercises.                                                 | `exercises.ts`   |
| `POST /run`                                    | Run code in the sandbox without grading (`{ code }`): outcome, logs, explained errors, duration.                                                  | `grading.ts`     |
| `POST /exercises/:exerciseId/submissions`      | Grade code (`{ kind: "code", code }`) or quiz answers (`{ kind: "quiz", answers }`). HTTP 201.                                                    | `grading.ts`     |
| `GET /exercises/:exerciseId/solution`          | The reference solution if the policy allows (`403 SOLUTION_LOCKED`; `409 CONFIRMATION_REQUIRED` unless `?confirm=true`). Code and quiz exercises. | `grading.ts`     |
| `GET /submissions`                             | Attempt history, newest first. Optional `?exerciseId=` and `?limit=` (1 to 100, default 20).                                                      | `grading.ts`     |
| `GET /submissions/:submissionId`               | One submission with its payload and full `EvaluationResult`.                                                                                      | `grading.ts`     |
| `GET /assessment-attempts`                     | The 20 most recent submitted assessment attempts.                                                                                                 | `grading.ts`     |
| `GET /assessments/:assessmentId`               | Assessment summary, all attempts, best percent, whether passed.                                                                                   | `grading.ts`     |
| `POST /assessments/:assessmentId/attempts`     | Start an attempt (server picks the seed and variants). HTTP 201.                                                                                  | `grading.ts`     |
| `POST /assessments/attempts/:attemptId/submit` | Grade the attempt (`{ answers, code }`) and explain every item.                                                                                   | `grading.ts`     |
| `GET /assessments/attempts/:attemptId`         | The stored result of a submitted attempt (`409 NOT_SUBMITTED` otherwise).                                                                         | `grading.ts`     |
| `GET /dashboard`                               | Overall progress, continue-learning, recommendations, competency levels, weak areas, recent submissions, upcoming assessments.                    | `progression.ts` |
| `GET /learner`                                 | The single learner (`{ name, createdAt }`).                                                                                                       | `progression.ts` |
| `PATCH /learner`                               | Rename (`{ name }`, 1 to 60 characters).                                                                                                          | `progression.ts` |
| `POST /learner/reset`                          | Delete all progress (`{ confirm: "RESET" }`). Keeps the learner row and name.                                                                     | `progression.ts` |
| `GET /reference`                               | Reference library list (slug, title, summary).                                                                                                    | `reference.ts`   |
| `GET /reference/:slug`                         | One reference page (Markdown).                                                                                                                    | `reference.ts`   |

Behaviour that applies to the exercise endpoints:

- Quizzes have ordered hints and a reference-solution reveal exactly like code exercises: the same
  endpoints, the same button labels in the UI, and the same unlock policy (see
  [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md#solution-policy)).
- The exercise endpoints (state, draft, hints, submissions, solution) treat an exercise that no lesson
  embeds (one that belongs only to an assessment) as not found. Such exercises are practised and
  graded only through their assessment. The content validator guarantees that an exercise in no
  lesson is in an assessment.
- Static files: `express.static` serves the built app (`index: false`, `maxAge: 1h`), and every
  `GET` outside `/api` falls back to `index.html` so that browser routes work after a reload.

## Web app (`apps/academy`)

Routes (React Router, library mode): `/` dashboard, `/curriculum`, `/lessons/:lessonId`,
`/assessments/:assessmentId`, `/results`, `/results/:submissionId`,
`/results/assessments/:attemptId`, `/reference`, `/reference/:slug`, `/settings`, and a not-found
page. There is no `/practice` route yet (M3).

- `src/api/client.ts` is the only place that calls `fetch`. Every response is parsed with its shared
  schema; a response that does not match is treated as an error.
- Result panels, run output and error states show feedback through `FeedbackText`
  (`src/components/FeedbackText.tsx`), which turns backtick code spans into `<code>` and renders
  everything else as plain text. Quiz results label the answer boxes "Correct answer" and "Your
  answer"; code results say "Expected" and "Your output".
- The lesson workspace places the editor beside the content. Lesson Markdown becomes blocks
  (`markdown`, `callout`, `example`, `diagram`, `widget`, `exercise`); the names allowed for
  diagrams and widgets live in `packages/shared/src/registry.ts` (today `folder-tree` and
  `terminal-sim`), so the validator and the UI cannot disagree.
- The theme (light, dark, system) is stored in the browser (`localStorage`, key `academy-theme`),
  not in the database.

## Runtime decisions and reasons

| Decision                                                                                         | Reason                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node 26 (`engines.node >= 26`, `.nvmrc` 26)                                                      | Node 26's permission model can deny network access (the sandbox relies on it); Node 24 cannot, so it is not supported. 26 is the current LTS line for learners as of December 2026.                                                                                                                                                              |
| Run TypeScript with Node's native type stripping, not `tsx`                                      | `node apps/api/src/main.ts` needs no extra tool, and `tsx`'s command line fails where its IPC pipe is blocked (some developer sandboxes). The price: only erasable syntax (no `enum`, `namespace`, constructor parameter properties or decorators) and explicit `.ts` extensions in imports. `erasableSyntaxOnly` makes the compiler enforce it. |
| ESM everywhere (`"type": "module"`)                                                              | One module system for Node, Vite and the tests; `import.meta.dirname` is used instead of `__dirname`.                                                                                                                                                                                                                                            |
| TypeScript pinned to `~6.0.3`                                                                    | `typescript-eslint` 8 supports TypeScript below 6.1. Revisit when it supports 7.                                                                                                                                                                                                                                                                 |
| Prisma pinned to exactly `7.10.1` (`prisma`, `@prisma/client`, `@prisma/adapter-better-sqlite3`) | The latest stable line when the project started (npm `latest` pointed at an 8.0 release candidate). The three packages must match.                                                                                                                                                                                                               |
| Prisma 7 with a driver adapter and `prisma.config.ts`                                            | Prisma 7 uses `@prisma/adapter-better-sqlite3` to talk to SQLite and reads its settings from `prisma.config.ts`. The launcher always passes an absolute `DATABASE_URL`.                                                                                                                                                                          |
| Generated Prisma client in `apps/api/src/generated/prisma` (gitignored)                          | Prisma 7 does not run `generate` automatically. The root `postinstall` script runs `npm run generate -w @academy/api`, so `npm install` produces it.                                                                                                                                                                                             |
| `prisma migrate deploy` on every start                                                           | Learners never run a migration command. Migrations are committed (`apps/api/prisma/migrations`).                                                                                                                                                                                                                                                 |
| npm `allowScripts` in the root `package.json`                                                    | npm 11 blocks dependency install scripts unless approved. The approved ones are `prisma`, `@prisma/engines` and `better-sqlite3` (native database module); `fsevents` is set to `false`. See [SECURITY.md](SECURITY.md#dependency-install-scripts).                                                                                              |
| SQLite through `better-sqlite3`                                                                  | A single file the learner can find, back up or delete. Prebuilt binaries exist for Node LTS on Windows, macOS and Linux; the learner guide has a troubleshooting section for builds that fall back to compiling.                                                                                                                                 |
| Content as TypeScript objects plus Markdown, validated by zod                                    | Reviewable in a pull request; every id and reference is checked at start-up and by `npm run content:check`.                                                                                                                                                                                                                                      |
| Monaco bundled from `node_modules`, workers loaded through Vite                                  | No CDN is used at runtime, so the editor does not need the internet (not yet verified in a browser with the network off). The editor chunk is large, so the Vite chunk size warning limit is raised.                                                                                                                                             |
| API route tests run in process (`light-my-request`), not on a socket                             | They run in environments that forbid listening on a port. Only the launcher tests and e2e need a real port. See [TESTING_STRATEGY.md](TESTING_STRATEGY.md).                                                                                                                                                                                      |
| The practice listener (`:4500`) starts in M3, not M1                                             | No empty server in M1. When it arrives it is a second origin so learner Playwright tests cannot touch academy progress. See [PRACTICE_ENVIRONMENTS.md](PRACTICE_ENVIRONMENTS.md).                                                                                                                                                                |

## Deviations from the spec

These are places where the code, which this document follows, differs from
`docs/superpowers/specs/2026-12-25-playwright-academy-design.md`.

| Topic                      | Spec                                                                | Code                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Run without grading        | `POST /api/exercises/:id/run`                                       | `POST /api/run` with `{ code }` (not tied to an exercise).                                                                                |
| Dev server                 | Node process under `tsx watch`                                      | `node --watch` (no `tsx`).                                                                                                                |
| Theme storage              | `Learner.theme` column                                              | Browser `localStorage`. The `Learner` model has only `id`, `name`, `createdAt`.                                                           |
| Content file layout        | Per-exercise files and `*.grader.ts` siblings                       | One `exercises.ts`, `questions.ts` and `grading.ts` per module; graders and answer keys are in `content/grading.ts`, imported separately. |
| Assessment definition      | `sections[{ questionIds or exerciseIds, pick? }]`, `maxVariantSeed` | `questionIds[]` and `exerciseIds[]` (every listed item is used); the seed is a random integer below 2^31.                                 |
| API test tool              | supertest                                                           | `light-my-request` (in-process).                                                                                                          |
| Sandbox dependencies       | Node built-ins only                                                 | Imports types from `@academy/shared` (the `CodeRunner` contract).                                                                         |
| Curriculum dependencies    | `shared` only                                                       | `shared`, `evaluation` and `sandbox` (content verification).                                                                              |
| Mastery level `introduced` | At least one related lesson completed                               | At least one related lesson started (in progress or completed). See [DATA_MODEL.md](DATA_MODEL.md#competency-levels).                     |
| Exercise progress          | No failed-attempt counter                                           | `ExerciseProgress.failedAttempts`, used for weak areas.                                                                                   |

## Known limitations

- A repository path that contains a dot-directory (for example a checkout under `.claude/worktrees`)
  breaks the web app: the page fallback uses `res.sendFile` with the absolute path, and Express's
  default dotfile handling refuses it. Checked in process with `light-my-request`: `/` and every
  browser route returned an error response (HTTP 500 from the generic error handler), while files
  under `/assets` were still served. Keep the repository in a path with no dot-directory. This is
  recorded in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md#known-limitations).
- Practice environments, the learner CLI and the learner workspace do not exist yet.
