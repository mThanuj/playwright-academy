# Milestone 1: Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A beginner runs `npm install && npm start`, completes the "Getting started" module (lessons, quizzes, sandboxed code exercises, assessment) at `http://127.0.0.1:4400`, restarts the app, and finds all progress intact.

**Architecture:** npm-workspaces monorepo. `packages/shared` (zod contracts), `packages/sandbox` (locked-down child-process JS runner), `packages/evaluation` (pure grading), `packages/curriculum` (content + loader/validator/verifier), `apps/api` (Express 5 + Prisma 7/SQLite, serves the built SPA), `apps/academy` (React 19 + Vite 8 + Tailwind 4 + Monaco). Server TypeScript runs directly on Node 26 native type stripping.

**Tech Stack:** Node ≥ 26, TypeScript 6.0.x, React 19.3, react-router 8, Vite 8, Tailwind 4.3, Monaco 0.58 + @monaco-editor/react 4.7, react-markdown 10, Express 5.3, Prisma 7.10.1 + @prisma/adapter-better-sqlite3, zod 4, Vitest 5, Playwright 1.66 + @axe-core/playwright, ESLint 10 + typescript-eslint 8.76, Prettier 3.

**Spec:** `docs/superpowers/specs/2026-12-25-playwright-academy-design.md` (read sections 3–15 before any task).

## Global Constraints

- Node `>=26` (`engines`), npm workspaces `["packages/*", "apps/*"]`, root package name `playwright-academy`, workspace scope `@academy/*`.
- ESM everywhere (`"type": "module"`). All TS is **erasable syntax only**: no `enum`, no `namespace`, no constructor parameter properties, no decorators. Relative imports use explicit `.ts`/`.tsx` extensions.
- TypeScript pinned `~6.0.3` (typescript-eslint supports `<6.1`). Prisma pinned `7.10.1` (all three Prisma packages).
- Server binds `127.0.0.1` only. Default port `4400` (`ACADEMY_PORT`), data dir `<repo>/data` (`ACADEMY_DATA_DIR`), DB file `academy.db`.
- IDs: lowercase kebab-case `^[a-z0-9]+(?:-[a-z0-9]+)*$`, never renamed after release.
- Sandbox limits default: timeout 3000 ms, heap 64 MB, output 100 000 bytes, max 2 concurrent runs. Node flags: `--permission --allow-fs-read=<harness> --max-old-space-size=<MB> --disallow-code-generation-from-strings --no-warnings`; env emptied (Windows keeps `SystemRoot` only).
- Error response shape everywhere: `{ "error": { "code": string, "message": string, "details"?: unknown } }`; `message` is beginner-readable.
- Learner-facing copy: plain English, second person, explain every new term on first use, no jargon without definition, supportive tone on failure ("Not yet", never "Wrong!").
- No AI services, no CDNs at runtime (Monaco bundled locally), no telemetry.
- Implementers commit their work on their worktree branch (one or more commits, message given in the
  task's last step). The controller merges into `main` after review.
- Never add AI attribution anywhere (commits, docs, comments).
- Do not edit `package.json` dependency lists after Task 1 unless your task file says so (parallel tasks share the lockfile).

## Task Index and Execution Waves

| #   | Task                                                          | File                                  | Depends on               | Wave |
| --- | ------------------------------------------------------------- | ------------------------------------- | ------------------------ | ---- |
| 1   | Workspace, tooling, shared contracts                          | `m1/task-01-workspace-shared.md`      | —                        | A    |
| 2   | Sandbox package                                               | `m1/task-02-sandbox.md`               | 1                        | B    |
| 3   | Evaluation package                                            | `m1/task-03-evaluation.md`            | 1                        | B    |
| 4   | Curriculum engine + fixture content                           | `m1/task-04-curriculum-engine.md`     | 1 (tests also use 2, 3)  | B    |
| 5   | Academy UI shell                                              | `m1/task-05-academy-shell.md`         | 1                        | B    |
| 6   | API core + launcher                                           | `m1/task-06-api-core.md`              | 2, 3, 4                  | C    |
| 7   | Getting-started module content                                | `m1/task-07-content.md`               | 4                        | C    |
| 8   | Lesson workspace UI                                           | `m1/task-08-lesson-workspace.md`      | 5                        | C    |
| 9   | API grading: run, submissions, solutions, assessments         | `m1/task-09-api-grading.md`           | 6                        | D    |
| 10  | API progression: mastery, recommendations, dashboard, learner | `m1/task-10-api-progression.md`       | 6                        | D    |
| 11  | Assessment, Results, Reference UI                             | `m1/task-11-assessment-results-ui.md` | 5, 8                     | D    |
| 12  | E2E tests + CI workflow                                       | `m1/task-12-e2e-ci.md`                | all above                | E    |
| 13  | Docs, CLAUDE.md, project skills                               | `m1/task-13-docs-skills.md`           | all above (status facts) | E    |
| 14  | Final verification, GitHub repo, push, CI green               | `m1/task-14-final-verification.md`    | 12, 13                   | F    |

**Parallel execution protocol (maximize parallelism):**

- Every task in a wave is dispatched at the same time, each implementer in its **own git worktree**
  (Agent `isolation: "worktree"`, branched from the current `main`), so half-finished code in one
  task can never break another task's lint/typecheck/tests. First step in a fresh worktree:
  `npm ci` (Prisma engines are cached after the first run).
- A task's reviewer is dispatched as soon as that task's implementer finishes (pipelined), not
  when the whole wave finishes.
- After a task's review passes, the controller merges its branch into `main`
  (`git merge --no-ff <branch>`), runs `npm ci && npm run lint && npm run typecheck && npm test`
  on `main`, and only then starts any task that depends on it. Tasks in a wave touch disjoint
  files, so merges are conflict-free; a conflict means a task broke its file ownership and is
  sent back.
- A later-wave task may start as soon as **its own** dependencies are merged (e.g. Task 6 starts
  when 2, 3 and 4 are merged, even if Task 5 is still running).

Tasks in the same wave touch disjoint files. Within the API, Task 6 creates
`apps/api/src/routes/grading.ts` and `apps/api/src/routes/progression.ts` as empty routers already
mounted in `app.ts`, so Tasks 9 and 10 never edit the same file.

## Shared Contract Summary (authoritative definitions live in Task 1 code)

- `@academy/shared` exports every zod schema + inferred type used across packages: content public
  shapes, private grading shapes, sandbox outcome, `EvaluationResult`, all API request/response DTOs.
- `@academy/sandbox` → `createSandbox(options?) : CodeRunner`, `runInSandbox(code, limits?)`,
  `buildNodeArgs(limits)`, `sandboxEnv()`, `DEFAULT_LIMITS`, `HARNESS_PATH`.
- `@academy/evaluation` → `evaluateCodeSubmission`, `evaluateQuizSubmission`, `gradeQuestion`,
  `explainSandboxOutcome`, `explainError`, `toResultLogs`.
- `@academy/curriculum` → `loadCurriculum`, `loadDefaultCurriculum`, `parseLessonMarkdown`,
  `validateCurriculum`, `verifyCurriculum`, `toPublicExercise`, `resolveQuestion`, type `Curriculum`;
  `@academy/curriculum/testing` → `loadFixtureCurriculum()` (fixture IDs listed in Task 4).

## Definition of Done for M1

All of spec section 15 "Acceptance" items, verified by executed commands:
`npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run content:check`,
`npm run test:e2e` all pass locally; the same pass in GitHub Actions on the pushed commit;
docs/IMPLEMENTATION_STATUS.md lists exactly what is verified.
