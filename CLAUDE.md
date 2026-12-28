# Playwright Academy: project rules

## Vision

Playwright Academy is a free, local web app for one learner. It takes a complete beginner (no
programming, no testing, no Playwright, no AI access) to professional JavaScript/TypeScript
Playwright automation. Lessons, exercises, hints, solutions, assessments, and feedback ship in this
repo and run offline after install: no accounts, no AI services, no CDNs at runtime, no telemetry.
Teaching is integrated and mastery-based: nothing is locked, progress comes from evidence.

## Read before architectural changes

- `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/ASSESSMENT_ENGINE.md`, `docs/SECURITY.md`.
- `docs/superpowers/specs/2026-12-25-playwright-academy-design.md` (the design) and the current plan
  in `docs/superpowers/plans/`.
- Before writing content: `docs/CONTENT_AUTHORING.md`. Before judging status: `docs/IMPLEMENTATION_STATUS.md`
  and `docs/DEVELOPMENT_ROADMAP.md`.

## Folder responsibilities and dependency direction

- `apps/academy`: React 19 + Vite + Tailwind SPA. UI only; talks to `/api` through the typed client.
- `apps/api`: Express 5 server: REST API, Prisma/SQLite, progress, mastery, recommendations, grading
  orchestration, static hosting of the built SPA. Never executes learner code itself.
- `packages/shared`: zod schemas and inferred types (content, API contracts, `EvaluationResult`).
- `packages/curriculum`: content (`content/`), loader, validator, verifier. Builds public and private data.
- `packages/evaluation`: pure grading logic. It receives a `CodeRunner`; it never spawns processes.
- `packages/sandbox`: runs untrusted JavaScript in a locked-down child process.
- `tests/e2e`: Playwright tests of the academy. `scripts/`: dev helpers. `docs/`: documentation.
- Later milestones add `apps/practice-apps`, `packages/learner-cli`, `learner-workspace/`. Do not
  create them early.

Allowed imports (ESLint `no-restricted-imports` enforces the first two):

```
academy    -> shared
shared, evaluation, sandbox  must not import api, curriculum, or academy
api        -> shared, curriculum, evaluation, sandbox
curriculum -> shared, evaluation, sandbox   (verifier and content:check)
evaluation -> shared      sandbox -> shared (types only)
```

## Conventions

- ESM everywhere (`"type": "module"`). TypeScript 6.0 (pinned `~6.0.3`), `strict`.
- Erasable TypeScript syntax only: no `enum`, `namespace`, constructor parameter properties, or
  decorators. Node 26 runs server TypeScript directly (native type stripping); `tsx` is not used.
- Relative imports use explicit `.ts` / `.tsx` extensions.
- Every contract (content shapes, API bodies, `EvaluationResult`) is a zod schema in `@academy/shared`.
  The server validates with it; the UI client reuses it. Do not duplicate shapes.
- Errors use one envelope: `{ "error": { "code", "message", "details"? } }`. `message` is
  beginner-readable. Add new codes to the API, never ad-hoc JSON.
- IDs are lowercase kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) and never renamed or reused after
  release. Display order is a separate `order` field. Bump an exercise or question `version` when its
  grading meaning changes.
- Defaults: `127.0.0.1:4400` (`ACADEMY_PORT`), data in `<repo>/data` (`ACADEMY_DATA_DIR`), `academy.db`.
- Prettier: single quotes, 100 columns, trailing commas. Run `npm run format` before committing.
- Do not edit dependency lists in `package.json` without need; keep `package-lock.json` in sync.

## Commands

| Command                 | Purpose                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `npm install`           | Install and run `prisma generate` (postinstall)                    |
| `npm start`             | Build the SPA, apply migrations, serve on http://127.0.0.1:4400    |
| `npm run dev`           | API (`node --watch`) plus Vite dev server on http://127.0.0.1:5173 |
| `npm run build`         | Build the SPA into `apps/academy/dist`                             |
| `npm run lint`          | ESLint                                                             |
| `npm run format:check`  | Prettier check (`npm run format` writes)                           |
| `npm run typecheck`     | `tsc --noEmit` in every workspace, plus the e2e project            |
| `npm test`              | Vitest (unit, content verification, sandbox, API integration)      |
| `npm run content:check` | Validate content and execute every exercise and answer key         |
| `npm run test:e2e`      | Build, then Playwright (chromium) against the real server          |
| `npm run verify`        | lint, format:check, typecheck, test, content:check, test:e2e       |

## Testing requirements

- Write the test first for logic (evaluation, mastery, recommendations, sandbox outcomes, API behaviour).
- Every exercise must pass `npm run content:check`: its reference solution passes its grader and its
  starter code fails it; every answer key grades as correct.
- Every learner workflow that matters has an e2e test. API tests use a temporary SQLite database.
- Never say something passes, works, or is fixed without running it and reading the output.
  Report verified results and pending checks separately, and report failures plainly.

## Documentation requirements

- Update `docs/IMPLEMENTATION_STATUS.md` and `docs/DEVELOPMENT_ROADMAP.md` after every milestone.
- Never document unverified functionality as implemented. A feature is "Verified" only with an
  evidence command that was run. Docs state what exists, not what is planned, unless labelled planned.
- When code and docs disagree, fix the docs (or the code) in the same change.
- Learner-facing text (UI copy, lessons, `README.md` quick start, `docs/LEARNER_GUIDE.md`) is plain
  English, second person, and explains every new term on first use.

## Security and execution boundaries

- The server binds `127.0.0.1` only. The API refuses a foreign `Host` (`FORBIDDEN_HOST`), a foreign
  `Origin` on changes (`FORBIDDEN_ORIGIN`), and changes without a JSON content type
  (`UNSUPPORTED_MEDIA_TYPE`). Do not weaken these checks or add CORS.
- Learner code never runs in the API process. It runs only through `packages/sandbox`, in a child
  process started with `process.execPath` and these Node flags (see `buildNodeArgs` in
  `packages/sandbox/src/index.ts`): `--permission`, `--allow-fs-read=<harness file only>`,
  `--max-old-space-size=<MB>`, `--disallow-code-generation-from-strings`, `--frozen-intrinsics`,
  `--no-experimental-sqlite`, `--experimental-vm-modules`, `--no-warnings`. Never grant
  `--allow-fs-write`, `--allow-net`, `--allow-child-process`, `--allow-worker`, or `--allow-addons`.
- The environment is emptied (Windows keeps `SystemRoot` only). Learner code runs in its own `vm`
  realm. `vm` is a convenience, not the boundary: the process plus the permission model is.
- Default limits: 3000 ms timeout (SIGKILL), 64 MB heap, 100 000 bytes of output (each console call
  costs its text plus one newline byte), 5 000 console entries, 2 concurrent runs.
- Changing the flags, limits, or harness requires updating the sandbox tests and `docs/SECURITY.md`.
- The grader is not tamper-proof against the learner on their own machine. This is a learning tool.
- Dependency install scripts run only for packages listed in root `package.json` `allowScripts`
  (`prisma`, `@prisma/engines`, `better-sqlite3`).

## Curriculum authoring standards

Full rules and file formats: `docs/CONTENT_AUTHORING.md`. Summary:

- Assume the reader has never used a terminal or written code. Define each term in bold on first use.
- Second person, warm, direct. Never "simply", "just", "obviously", "easy". Failure copy: "Not yet".
- Connect to testing early. Show Windows and macOS/Linux differences wherever they exist.
- Lessons follow the 7-stage progression: Learn, Observe, Guided practice, Challenge, Validate
  (submit and read feedback), Review, Apply. Validation is the result panel, not a separate step.
- Code exercises: at least 3 hints (the validator requires 2), gentlest first. Reference solution
  with explanation, alternatives, and common mistakes. Every choice option has an explanation.
- Mark anything the academy cannot observe (for example installing software) as self-assessed.
- Review each lesson with the `review-educational-content` skill before merging.

## Beginner-friendly explanations

- Explain what, why, and how, in that order, with one small concrete example.
- Prefer a sentence over jargon. If jargon is needed, define it and add it to the glossary.
- Error feedback says what happened, why, and what to try next. Never blame the learner.

## Evaluation philosophy

- Score only what has deterministic evidence (program output, quiz answers). Nothing else changes a score.
- Advisory heuristics are labelled `advisory: true` and never lower a score.
- Accept alternative correct solutions. Grade behaviour, not one specific spelling.
- Report limitations in `EvaluationResult.limitations` (for example, "code style is not judged yet").
- Do not claim to evaluate what is not evaluated (code quality, Playwright runs: later milestones).

## Definition of done

Milestone acceptance (spec section 15), each verified by executed tests:

1. Content validator passes; every reference solution passes and every starter fails.
2. Sandbox denies fs, net, child, worker, and env access and enforces timeout, memory, and output limits.
3. API integration tests pass against a temporary database.
4. E2E: complete a lesson, fail then pass an exercise using a hint, pass the assessment, restart the
   server, and find progress, attempts, and the dashboard unchanged.
5. axe finds no serious or critical violations on the main pages in light and dark themes.
6. Lint, typecheck, and all tests pass locally and in GitHub Actions.
7. Docs reflect exactly what is implemented.

Command checklist (plan "Definition of Done"): `npm run lint`, `npm run format:check`,
`npm run typecheck`, `npm test`, `npm run content:check`, `npm run test:e2e` all pass locally and in
GitHub Actions on the pushed commit, and `docs/IMPLEMENTATION_STATUS.md` lists exactly what is verified.

The learner never depends on Claude: everything a learner needs must work without any AI.

## Project skills (`.claude/skills/`)

- `add-curriculum-module`: add a module (files, registration, lessons, assessment, checks).
- `create-js-exercise`: add a `js-code` exercise with grader, hints, and reference solution.
- `review-educational-content`: review a lesson or module against the authoring standards.
- `verify-milestone`: run the full verification and reconcile the docs with the code.

## Git and environment

- Never add AI attribution anywhere (commits, PR text, docs, code comments).
- Commit locally when a task is done and verified. Do not force-push or amend pushed commits.
- `package-lock.json` must resolve every package from `https://registry.npmjs.org/`. If your npm
  registry is a mirror, rewrite the `resolved` URLs back before committing: CI cannot reach private
  mirrors, and a lockfile that points at one fails the CI install.
- Sandboxed dev environments (network-restricted AI coding shells): allowlist `binaries.prisma.sh` for the Prisma CLI.
  Binding `127.0.0.1` ports can fail with `EPERM` there; run `npm start` and `npm run test:e2e` in a
  normal terminal instead.
- Prisma 7 needs an explicit `prisma generate`; `npm install` runs it. The generated client in
  `apps/api/src/generated/prisma` is gitignored.
- npm 11 blocks dependency install scripts unless the package is listed in root `allowScripts`.
- Install a Playwright browser once before e2e: `npx playwright install chromium`.
