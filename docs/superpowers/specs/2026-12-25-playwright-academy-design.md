# Playwright Academy: Platform Design

- Date: 2026-12-25
- Status: Approved approaches (topology 1A, sandbox 2A, content 3A); spec under review
- Scope: whole-platform architecture + detailed Milestone 1. Milestones 2–8 each get their own
  implementation plan at their start, built on the boundaries fixed here.

## 1. Goal

A self-contained, local, single-learner platform that takes a complete beginner (no programming,
no testing, no Playwright, no AI access) to professional-level JavaScript/TypeScript Playwright
automation. Everything the learner needs (lessons, exercises, hints, reference solutions,
assessments, practice applications, automated feedback) ships in the repo and runs offline after
installation. No AI, no paid services, no accounts.

### Non-goals

- Multi-tenant or internet-exposed hosting. Everything binds to `127.0.0.1`.
- Anti-cheating guarantees. Local files are readable by the learner; the platform is for learning.
- AI-based personalization or grading.
- Electron/desktop packaging.

## 2. Assumptions (recorded so they can be challenged)

| #   | Assumption                                                                                                                                                                    | Consequence                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | One learner per installation; no login for the academy itself.                                                                                                                | One `Learner` row; "reset my progress" in settings.                                                                                              |
| A2  | Learner installs the current Node.js LTS (26.x as of Dec 2026). `engines.node >= 26`.                                                                                         | Node 26's permission model blocks network (`--allow-net`) as well as fs/child/worker. Node 24 lacks network restriction, so it is not supported. |
| A3  | TypeScript is pinned to 6.0.x, not 7.x.                                                                                                                                       | `typescript-eslint` 8.x supports TS `< 6.1`. Revisit when it supports 7.                                                                         |
| A4  | Prisma 7.10.x (latest stable; npm `latest` points at an 8.0 RC).                                                                                                              | Uses `prisma.config.ts` and the `@prisma/adapter-better-sqlite3` driver adapter.                                                                 |
| A5  | Database lives at `<repo>/data/academy.db` (gitignored), overridable via `ACADEMY_DATA_DIR`.                                                                                  | A beginner can find, back up, or delete it.                                                                                                      |
| A6  | Practice-app state is in-memory, seeded deterministically, and resettable. Persisting it across restarts adds nothing for learning.                                           | Fast reset; deterministic tests.                                                                                                                 |
| A7  | Content is authored in English.                                                                                                                                               | i18n is out of scope.                                                                                                                            |
| A8  | Prisma 7 does not auto-run `generate` after migrations; the generated client lives in `apps/api/src/generated/prisma` (gitignored) and is produced by the root `postinstall`. | CI and learners get it from `npm install`.                                                                                                       |
| A9  | The Practice Lab listener (:4500) is started from M3, when the first playground exists. M1 starts only :4400.                                                                 | No empty server in M1.                                                                                                                           |

## 3. Runtime topology

One command, `npm start`, starts **one Node process with two HTTP listeners**:

```
 Browser ──► 127.0.0.1:4400  Academy origin
              ├─ /            built React SPA (apps/academy)
              └─ /api/*       Academy REST API (apps/api) ──► SQLite (Prisma)
                                   │
                                   └─ spawns per run ──► sandbox child process
                                                         node --permission … (packages/sandbox)

 Browser / Playwright ──► 127.0.0.1:4500  Practice Lab origin
              ├─ /play/*      component playgrounds  (apps/practice-apps/web)
              ├─ /apps/*      business apps          (apps/practice-apps/web)
              ├─ /api/*       practice app APIs      (apps/practice-apps/server)
              └─ /__lab/*     reset + scenario/variant control
```

- Ports are configurable via `ACADEMY_PORT` / `PRACTICE_PORT`. Startup prints both URLs and fails
  with a beginner-readable message when a port is taken.
- Separate origins mean learner Playwright tests only target `:4500`, so they cannot corrupt
  academy progress. Cross-origin behaviour (popups, iframes, cookies) is also realistic.
- Development: `npm run dev` runs Vite dev servers for both web apps (proxying `/api` to the Node
  process) plus the Node process under `tsx watch`.

## 4. Repository layout and responsibilities

```
playwright-learn/                    (repo root; npm package name "playwright-academy")
  apps/
    academy/         React 19 + Vite 8 + Tailwind 4 SPA. UI only; talks to /api via typed client.
    api/             Express 5 server: REST API, Prisma/SQLite persistence, progress, mastery,
                     recommendations, submission orchestration, static hosting, process launcher.
    practice-apps/   web/: Vite multi-page React app (playgrounds + business apps).
                     server/: Express app factory with in-memory seeded state, practice APIs,
                     scenario/variant registry, reset. Imported and listened by apps/api's launcher.
  packages/
    shared/          zod schemas + inferred TS types: content public shapes, API request/response
                     contracts, EvaluationResult. No runtime deps besides zod.
    curriculum/      Content source (content/**), loader, validator, bundle builder. Produces a
                     PUBLIC bundle (served to UI) and a PRIVATE bundle (graders, answers;
                     server-only).
    sandbox/         Executes untrusted JS/TS in a locked-down child process with limits.
                     Knows nothing about curriculum.
    evaluation/      Pure grading logic: test-case checks, quiz scoring, static (AST) rules,
                     error explanations, score aggregation → EvaluationResult. Uses sandbox via an
                     injected runner interface so it is unit-testable without processes.
    learner-cli/     (M4) `academy` CLI: list/run/submit exercises from learner-workspace.
  learner-workspace/ (M4) The learner's own Playwright project: config, exercise dirs, README.
  tests/e2e/         Playwright tests of the academy itself (essential learner workflows).
  docs/              Project + learner documentation (see section 13).
  scripts/           Dev/CI helpers (content validation, start, reset).
  .claude/skills/    Project-level Claude skills for the creator (never needed by the learner).
  .github/workflows/ CI.
  CLAUDE.md  README.md  package.json (npm workspaces)
```

Dependency direction (enforced by review and an ESLint `no-restricted-imports` rule):

```
academy ──► shared
api ──► shared, curriculum, evaluation, sandbox, practice-apps/server
evaluation ──► shared  (sandbox injected via interface)
curriculum ──► shared
sandbox ──► (node builtins only)
learner-cli ──► shared, evaluation
```

## 5. Technology and versions

| Area       | Choice (pinned at install, verified compatible)                                                                                                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Runtime    | Node ≥ 26 LTS, npm 11 workspaces                                                                                                                                                                                   |
| Language   | TypeScript 6.0.x, `strict`, ESM everywhere                                                                                                                                                                         |
| UI         | React 19.3, react-router 8 (library mode), Tailwind CSS 4.3 via `@tailwindcss/vite`, Vite 8 + `@vitejs/plugin-react` 6                                                                                             |
| Editor     | `monaco-editor` 0.58 + `@monaco-editor/react` 4.7, loaded from the **local** bundle (no CDN, works offline)                                                                                                        |
| Markdown   | `react-markdown` + `remark-gfm`, custom renderers for academy blocks                                                                                                                                               |
| Server     | Express 5.3, run directly by Node 26 native type stripping (`node apps/api/src/main.ts`); all TS uses erasable syntax only (`erasableSyntaxOnly`). No `tsx` (its CLI IPC pipe is also blocked by the dev sandbox). |
| Data       | Prisma 7.10 + `@prisma/adapter-better-sqlite3`, SQLite                                                                                                                                                             |
| Validation | zod 4                                                                                                                                                                                                              |
| Tests      | Vitest 5 (unit/integration), Playwright Test 1.66 (+ `@axe-core/playwright`) for e2e                                                                                                                               |
| Quality    | ESLint 10 flat config + `typescript-eslint` 8, Prettier 3                                                                                                                                                          |
| CI         | GitHub Actions (ubuntu; Windows job for sandbox tests from M2)                                                                                                                                                     |

Any deviation found during installation is recorded in `docs/ARCHITECTURE.md` with its reason.

## 6. Content model

All content lives in `packages/curriculum/content/` as reviewable files. Structure is typed data
(`*.ts` files exporting objects validated by zod), prose is Markdown. Hidden grading data lives in
sibling `*.grader.ts` files that are only ever imported into the private bundle.

```
content/
  competencies.ts
  phases/
    01-foundations/
      phase.ts
      modules/
        01-getting-started/
          module.ts                     Module + lesson list + assessment ref
          lessons/
            01-welcome.md               Lesson steps (frontmatter + step sections)
            ...
          exercises/
            first-program-01.ts         Public: prompt, starter, hints, criteria, solution
            first-program-01.grader.ts  Private: test cases
          assessment.ts / assessment.grader.ts
  practice/                             (M3+) PracticeEnvironment registry
```

### Identifiers

- Every entity has a kebab-case `id`, unique within its type, **never changed or reused after
  release**. Display order is a separate `order` field, so reordering never breaks progress.
- Exercise IDs are learner-visible and CLI-addressable (e.g. `js-first-program-01`).
- Exercises and questions carry an integer `version`; submissions record the version they were
  graded against.

### Entities

| Entity                     | Key fields                                                                                                                                                                                                                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Competency`               | id, title, description, phaseId                                                                                                                                                                                                                                                                                            |
| `LearningPhase`            | id, order, title, summary                                                                                                                                                                                                                                                                                                  |
| `Module`                   | id, phaseId, order, title, summary, objectives[], competencyIds[], prerequisiteModuleIds[], estimatedMinutes, lessonIds[], assessmentId                                                                                                                                                                                    |
| `Lesson`                   | id, moduleId, order, title, objectives[], estimatedMinutes, steps[]                                                                                                                                                                                                                                                        |
| `LessonStep`               | kind ∈ `learn` `observe` `guided` `challenge` `review` `apply`, markdown body, optional exerciseIds[]. "Validate" is not a separate step: it is the submit → EvaluationResult panel attached to `guided`/`challenge` exercises. `review` content (common mistakes, reference solution) follows the solution reveal policy. |
| `Exercise`                 | id, version, kind ∈ `js-code` `quiz` (M1); `ts-code` `playwright` `design` (later), title, prompt (md), difficulty 1–5, competencyIds[], acceptanceCriteria[{id, text}], hints[] (ordered), starterCode, referenceSolution{code, explanation, alternatives, commonMistakes}, solutionPolicy                                |
| `Question`                 | id, version, kind ∈ `single` `multi` `predict-output` `fill-in` (M1; `order` from M2), competencyIds[], variants[{prompt, code?, options[{id, text}]}] (≥ 1 authored variant; assessments pick one per seed)                                                                                                               |
| `Assessment`               | id, moduleId, title, passPercent, sections[{questionIds or exerciseIds, pick?}], maxVariantSeed                                                                                                                                                                                                                            |
| `Grader` (private)         | exerciseId, cases[{id, criterionId, kind, …}], requiredConstructs[], staticRules[]                                                                                                                                                                                                                                         |
| `QuestionKey` (private)    | questionId, correct answer(s), per-option explanation, general explanation                                                                                                                                                                                                                                                 |
| `PracticeEnvironment` (M3) | id, kind ∈ `playground` `app`, title, path, variants[], seed                                                                                                                                                                                                                                                               |
| `EvaluationRule`           | id, category, severity, advisory:boolean, description                                                                                                                                                                                                                                                                      |

Lesson Markdown uses a small, documented set of fenced blocks rendered by academy components:

- ` ```js example ` read-only highlighted code with "Run" (sandboxed) and per-line notes
- ` ```callout tip|warning|note `
- ` ```diagram <name> ` named React diagram component (e.g. `folder-tree`, `client-server`)
- ` ```widget <name> ` named interactive demo (e.g. `terminal-sim`)

The validator fails the build if: an ID is duplicated or referenced but missing; a prerequisite
cycle exists; an exercise lacks hints, criteria, or a reference solution; a grader references an
unknown criterion; a fenced block names an unknown diagram/widget; **the reference solution fails
its own grader; or the starter code passes it** (the exercise would be meaningless).

### Solution reveal policy

The reference solution is available after the learner passes, or (with a "Are you sure? Trying
once more often teaches more" confirmation) after ≥ 3 graded attempts or all hints revealed.
Hints are served one at a time on request and each reveal is recorded.

## 7. Persistence (Prisma/SQLite)

| Model               | Purpose                                                                                                                                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Learner`           | Single row: display name, theme, createdAt                                                                                                                                                                                                   |
| `LessonProgress`    | lessonId, status (`not-started` `in-progress` `completed`), startedAt, completedAt, timeSpentSec, lastStepIndex                                                                                                                              |
| `ExerciseProgress`  | exerciseId, status (`not-started` `attempted` `passed`), attempts, hintsRevealed, bestScore, draftCode, solutionViewedAt                                                                                                                     |
| `Submission`        | id, exerciseId, exerciseVersion, source (`editor` `quiz` `cli`), payload JSON, status, scorePercent, result JSON (the `EvaluationResult` contract), createdAt. One row per graded attempt (submission and its result are 1:1, so one table). |
| `AssessmentAttempt` | assessmentId, seed, startedAt, submittedAt, scorePercent, passed, answers JSON, result JSON                                                                                                                                                  |

Competency levels and recommendations are **derived** on read from these tables (no stored
denormalized state to drift). Time spent: the UI sends heartbeat deltas while a lesson tab is
visible and focused, capped at 60 s per heartbeat. That's "time where meaningful", not surveillance.

Migrations are committed. `npm start` runs `prisma migrate deploy` before listening.

## 8. API contracts (M1 surface)

All bodies validated with zod schemas from `packages/shared` on the server; the academy uses a
typed client built on the same schemas. Errors use one shape:
`{ error: { code, message, details? } }` with beginner-readable `message`.

| Method & path                                                   | Purpose                                                                                |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/health`                                               | liveness + content version                                                             |
| `GET /api/curriculum`                                           | phases → modules → lesson summaries with learner status                                |
| `GET /api/lessons/:id`                                          | lesson steps + public exercise/question data                                           |
| `POST /api/lessons/:id/progress`                                | `{ status?, lastStepIndex?, timeSpentDeltaSec? }`                                      |
| `GET /api/exercises/:id`                                        | public exercise + learner state (draft, attempts, hints revealed so far)               |
| `PUT /api/exercises/:id/draft`                                  | autosave editor code                                                                   |
| `POST /api/exercises/:id/hints/next`                            | reveal and record the next hint                                                        |
| `POST /api/exercises/:id/run`                                   | run code in the sandbox without grading (console output)                               |
| `POST /api/exercises/:id/submissions`                           | grade code or quiz answers → `EvaluationResult`                                        |
| `GET /api/exercises/:id/solution`                               | reference solution if policy allows (else 403 with explanation)                        |
| `GET /api/submissions?exerciseId=` / `GET /api/submissions/:id` | attempt history / full report                                                          |
| `POST /api/assessments/:id/attempts`                            | start attempt (server picks seed → question variants)                                  |
| `POST /api/assessments/attempts/:attemptId/submit`              | grade attempt, explain each answer                                                     |
| `GET /api/reference` / `GET /api/reference/:slug`               | reference library list / page (Markdown)                                               |
| `GET /api/assessments/:id`                                      | assessment summary + attempt history                                                   |
| `GET /api/dashboard`                                            | progress summary, continue-learning, recommendations, competencies, recent submissions |
| `POST /api/learner/reset`                                       | wipe progress (confirmation in UI)                                                     |

## 9. Sandbox (packages/sandbox)

`runInSandbox({ code, language, cases?, limits }) → SandboxOutcome`

- Spawns `process.execPath` with:
  `--permission --allow-fs-read=<harness file only> --max-old-space-size=<64MB default>`
  and **no** `--allow-fs-write`, `--allow-net`, `--allow-child-process`, `--allow-worker`,
  `--allow-addons`. Environment is emptied (`env: {}`), cwd is the harness directory.
- Code + test cases are sent on stdin as JSON. The harness runs learner code in a `vm` context
  (`codeGeneration: { strings: false, wasm: false }`) with captured `console`, limited timers, and
  no `require`/`process`. **`vm` is a convenience, not a security boundary. The process plus the
  permission model is the boundary.**
- Limits: wall-clock timeout (default 3 s, SIGKILL), captured-output cap (100 KB, truncated with a
  flag), heap cap (OOM detected from exit status), max concurrent sandbox processes (2, queued).
- Outcome distinguishes: `ok`, `runtime-error` (with error name/message/line), `syntax-error`,
  `timeout`, `memory-limit`, `output-limit`, `internal-error`.
- Tests cover: each outcome; that fs read/write, network, child processes, and workers are denied;
  that env vars are not visible; that the process is gone after timeout.
- Documented residual risks (docs/SECURITY.md): CPU use up to the timeout; the learner can read
  repo files anyway (it is their machine); grading integrity is not protected against a learner who
  tampers with globals inside their own run.

## 10. Evaluation engine (packages/evaluation)

`evaluate(exercise, grader, submission, runner) → EvaluationResult`

`EvaluationResult` (contract in `shared`):

```ts
{
  status: 'passed' | 'failed' | 'error';
  score: { percent: number; breakdown: { category: Category; earned: number; possible: number }[] };
  requirements: { criterionId: string; text: string; status: 'met' | 'not-met' | 'not-evaluated';
                  message: string; expected?: string; actual?: string }[];
  errors: { kind: string; message: string; explanation: string; line?: number }[];
  logs: { stream: 'stdout' | 'stderr'; text: string; truncated: boolean }[];
  findings: { ruleId: string; category: Category; severity: 'info' | 'warning' | 'error';
              advisory: boolean; message: string; line?: number }[];
  defects?: { detected: string[]; missed: string[] };          // M5+
  artifacts?: { kind: 'screenshot' | 'trace' | 'report'; path: string }[]; // M4+
  recommendations: { kind: 'lesson' | 'exercise' | 'reference'; id: string; reason: string }[];
  limitations: string[];   // what this evaluation could NOT judge
}
Category = 'correctness' | 'coverage' | 'reliability' | 'robustness' | 'quality' | 'defect-detection'
```

- **Correctness** (M1): case kinds `stdout` (expected console lines, exact or normalized
  whitespace) and, from M2, `expression` (call learner function, deep-equal), `script` (assertion
  script).
- **Quality** (from M2; M1 exercises are output-graded and report "code style not evaluated" in `limitations`): AST rules via the TypeScript compiler API (`createSourceFile` parses JS and TS).
  Exercise-required constructs (e.g. "uses a `for…of` loop") are scored; general style rules are
  `advisory: true` and never reduce the score.
- **Error explanations**: a rule table maps common errors (`ReferenceError: x is not defined`,
  `SyntaxError: Unexpected token`, `TypeError: x is not a function`, missing quotes, timeout from an
  infinite loop) to beginner explanations with a pointer to the relevant lesson.
- Only properties with real evidence are scored; everything else lands in `limitations` or
  advisory `findings`.
- Reliability, robustness, defect-detection, and Playwright-specific rules (no `waitForTimeout`,
  missing assertions, brittle CSS/XPath, `test.only`, shared state) arrive in M4–M5 through the
  same result shape.

## 11. Progression and mastery (derived, deterministic)

Competency level per competency, computed from evidence:

| Level         | Rule                                                                        |
| ------------- | --------------------------------------------------------------------------- |
| `not-started` | no related lesson started                                                   |
| `introduced`  | ≥ 1 related lesson completed                                                |
| `practicing`  | ≥ 1 related exercise passed                                                 |
| `proficient`  | all related exercises in completed lessons passed                           |
| `mastered`    | proficient **and** the module assessment covering it passed (≥ passPercent) |

- **Weak areas**: competencies with ≥ 2 failed graded attempts and no pass, or a failed
  assessment section mapped to them.
- **Continue learning**: the in-progress lesson with the latest activity, else the first
  not-completed lesson on the default path.
- **Recommendations**: (1) failed requirement → the lesson step and an unpassed exercise sharing its
  competency; (2) weak area → its lesson and practice exercises; (3) unmet prerequisite of the
  chosen lesson → that module. Ties are broken by curriculum order. Recommendations are capped at 5.
- Nothing is locked. Unmet prerequisites show a "Recommended first: …" banner.

## 12. Academy UI (apps/academy)

Routes: `/` Dashboard · `/curriculum` · `/lessons/:id` (lesson workspace) · `/assessments/:id` ·
`/results` (attempt history) · `/results/:submissionId` (full report) · `/practice` (M3) ·
`/reference` and `/reference/:slug` · `/settings`.

- Lesson workspace: step navigator (Learn → Observe → Guided → Challenge → Validate/Review →
  Apply), Markdown content, exercise panel (Monaco editor with Run / Submit / Reset / Hint /
  Solution), console and result panels with requirement-level feedback.
- Nav shows only implemented areas; no "coming soon" dead ends in the learner UI.
- Light/dark/system theme (Tailwind `dark` class, persisted). Skip link, landmarks, visible focus,
  full keyboard operation, labelled controls, ≥ 4.5:1 contrast. axe checks run in e2e.
- Desktop-first workspace (editor beside content ≥ 1024 px). Below that, content and editor stack.

## 13. Documentation

Created in M1 and kept truthful (nothing documented as implemented until verified):
`README.md`, `docs/PROJECT_VISION.md`, `ARCHITECTURE.md`, `CURRICULUM.md`, `DATA_MODEL.md`,
`ASSESSMENT_ENGINE.md`, `CONTENT_AUTHORING.md`, `PRACTICE_ENVIRONMENTS.md`, `SECURITY.md`,
`TESTING_STRATEGY.md`, `DEVELOPMENT_ROADMAP.md`, `IMPLEMENTATION_STATUS.md`, `LEARNER_GUIDE.md`
(zero-knowledge install for Windows/macOS/Linux + troubleshooting: Node install, `npm` errors,
native module build, port in use, browser download).

`CLAUDE.md` holds the permanent project rules (vision, boundaries, conventions, testing, docs,
security, authoring standards, evaluation philosophy, definition of done) and tells future sessions
to read the relevant docs before architectural changes.

Project skills are added when the infrastructure they describe exists:
M1: `add-curriculum-module`, `create-js-exercise`, `review-educational-content`,
`verify-milestone`. M3: `add-practice-playground`. M4: `create-playwright-challenge`.
M5: `add-defect-variant`, `add-evaluation-rule`.

## 14. Testing strategy

| Layer                | Tool                                          | Examples                                                                                                                                                     |
| -------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit                 | Vitest                                        | schemas, content validator, mastery and recommendation rules, quiz scoring, AST rules, error explanations, score aggregation                                 |
| Content verification | Vitest                                        | every exercise: reference solution passes its grader; starter code fails it; every question key is consistent                                                |
| Sandbox              | Vitest (real processes)                       | each outcome kind; denial of fs/net/child/worker/env; cleanup after timeout                                                                                  |
| API integration      | Vitest + supertest, temp SQLite per test file | progress persistence, submissions, solution policy, assessment attempts, error shape                                                                         |
| E2E                  | Playwright + axe                              | complete a lesson, fail then pass an exercise with hints, take the assessment, **restart the server and see progress retained**, theme + keyboard navigation |
| CI                   | GitHub Actions                                | lint, typecheck, unit/integration, content verification, e2e (chromium)                                                                                      |

TDD for business logic (evaluation, mastery, recommendations, sandbox outcomes, API behaviour).

## 15. Milestone 1: vertical slice (detailed)

**Outcome:** a learner runs `npm install && npm start`, opens `http://127.0.0.1:4400`, completes the
introductory module, solves code exercises with feedback, takes the module assessment, restarts
the app, and finds all progress intact.

Includes a _minimal_ version of every layer, including the sandbox and Monaco editor, because the
introductory module ends with running a first JavaScript program and the sandbox is the riskiest
part of the architecture. M2 then broadens the editor/evaluation and adds the full programming
curriculum.

**Workspace & tooling:** npm workspaces, per-package `tsconfig` extending one strict base, ESLint/Prettier, Vitest,
Playwright, CI workflow, `.gitignore`, `CLAUDE.md`, all docs, four project skills.

**Module `getting-started`: "Your computer, the terminal, and your first program"** (Phase 1)

| Lesson                                               | Teaches                                                                                                                | Exercises (all with hints, criteria, reference reasoning)                                                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Welcome: what programming and test automation are | what code, tests, automation, and Playwright are; how the academy works (steps, hints, feedback, honesty about limits) | single-choice + multi-select quiz                                                                                                                                       |
| 2. Files and directories                             | files, folders, extensions, the folder tree, absolute vs relative paths                                                | `folder-tree` diagram; quizzes; seeded "which path?" predict question                                                                                                   |
| 3. The terminal                                      | what a shell is; `pwd`, `ls`/`dir`, `cd`, `mkdir`, `..`; Windows vs macOS/Linux differences                            | `terminal-sim` widget (simulated filesystem: pwd/ls/cd/mkdir/clear, deterministic); fill-in-command and predict-location questions                                      |
| 4. Installing Node.js and running JavaScript         | what Node.js is, installing LTS per OS, `node -v`, `node hello.js`, what an error looks like                           | install self-check (labelled self-assessed, not verified); quiz                                                                                                         |
| 5. Your first program                                | statements, `console.log`, strings vs numbers, comments, reading a `SyntaxError`                                       | guided: print a greeting; challenge: print a 3-line test-report header; apply: print a test result summary line. All are `js-code` with `stdout` grading in the sandbox |
| Assessment                                           | mixed: single, multi, predict-output, fill-in, one code-writing task; pass 70 %, retakeable, seeded variants           |                                                                                                                                                                         |

**UI:** shell, theme, Dashboard, Curriculum, Lesson workspace, Assessment, Results (history and
report), Reference (Terminal & Node cheat sheet, testing-terms glossary seed), Settings (theme,
reset progress).

**Acceptance (all verified by executed tests):**

1. Content validator passes; every reference solution passes and every starter fails its grader.
2. Sandbox denies fs/net/child/worker/env access and enforces timeout/memory/output limits.
3. API integration tests pass against a temporary database.
4. E2E: complete lesson 1, fail then pass a code exercise using a hint, pass the assessment,
   restart the server process, and verify progress, attempts, and the dashboard are unchanged.
5. axe finds no serious/critical violations on the main pages in light and dark themes.
6. Lint, typecheck, and all tests pass locally and in GitHub Actions.
7. Docs reflect exactly what is implemented.

## 16. Milestones 2–8 (boundaries; detailed plans at each start)

| M   | Delivers                                                                                                                                        | Key new pieces                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2   | Full Phase 1 programming curriculum (variables → async/await, debugging, problem solving)                                                       | `expression`/`script` test cases, required-construct rules, error-explanation table, multi-file module exercises, Windows CI job                                                                                            |
| 3   | Phase 2 (web fundamentals) + Phase 3 (testing fundamentals) + first playground set                                                              | `practice-apps` server/web, `/__lab` reset + scenarios, playgrounds (HTML elements, buttons, inputs, forms, dialogs, dynamic content, loading, visibility, disabled, tables, …), test-case-design exercises with checklists |
| 4   | Phase 4 Playwright fundamentals                                                                                                                 | `learner-workspace`, `learner-cli` (`academy list/run/submit`), staged execution with timeouts + process-tree cleanup, Playwright JSON results → EvaluationResult, artifacts                                                |
| 5   | Phases 5–6 intermediate/advanced Playwright                                                                                                     | remaining playgrounds (iframes, shadow DOM, tabs, uploads, WebSocket, network…), defect variants, defect-detection scoring, reliability (repeat-each) and robustness (alternate seeds/markup) runs, Playwright AST rules    |
| 6   | Phase 7 TypeScript + Phase 8 framework development + business apps (e-commerce, banking, employees, hotel, tasks) with APIs and defect variants | `ts-code` exercises (transpile + type-check diagnostics), framework assignments with architectural checks                                                                                                                   |
| 7   | Phase 9 industry practices + Phase 10 capstone + final assessments                                                                              | CI/CD curriculum using the learner workspace, capstone brief/docs/known+unknown defects, rubric-based self-assessment for subjective parts                                                                                  |
| 8   | Content review, accessibility/usability, reliability, docs, final verification                                                                  | full-curriculum verification run, axe sweep, cross-OS install check                                                                                                                                                         |

## 17. Risks

| Risk                                                     | Mitigation                                                                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `better-sqlite3` native build fails on a learner machine | Prebuilt binaries exist for Node LTS on Win/macOS/Linux; troubleshooting section; verified in CI on ubuntu (+ Windows from M2). |
| Permission-model behaviour differs by OS/Node version    | Sandbox denial tests run in CI; Windows job from M2; `engines` pin.                                                             |
| Monaco bundle size / offline                             | Local bundle via Vite workers; lazy-load editor only on exercise steps.                                                         |
| Content volume (10 phases) dilutes quality               | Validator + content-verification tests + `review-educational-content` skill per module.                                         |
| Playwright browser download is large (M4)                | Learner guide explains size, offers chromium-only install first.                                                                |
