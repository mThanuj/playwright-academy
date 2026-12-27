# Implementation status

Last updated: 2026-12-27, at commit `d8ab692` (Milestone 1, before final verification).

This table is written under one rule: **a feature is "Verified" only when the evidence command shown
for it has been run and passed.** Anything that only the end-to-end tests, the real launcher or a
real browser can prove is "Implemented (not yet verified)", even though the code exists. Task 14
(final verification) updates this file with the results of the full run, including CI.

Statuses:

- **Verified**: implemented, and the evidence command was run and passed.
- **Implemented (not yet verified)**: the code exists, but the check that would prove it has not run
  successfully yet.
- **Planned**: not built. The milestone that builds it is shown.

Related: [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md), [TESTING_STRATEGY.md](TESTING_STRATEGY.md),
[SECURITY.md](SECURITY.md).

## Evidence available at this commit

Run on `d8ab692` (log: `/tmp/main-verify-d8ab692.log`, a local file, not part of the repository), and
`npm test` run again on a checkout of the same commit with these documents added:

| Command                 | Result                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`          | Passed                                                                                                                                                   |
| `npm run format:check`  | Passed ("All matched files use Prettier code style!")                                                                                                    |
| `npm run typecheck`     | Passed (all six workspaces)                                                                                                                              |
| `npm test`              | Passed: 29 test files passed, 1 skipped; 306 tests passed, 2 skipped. The 2 skipped are the launcher tests (see below)                                   |
| `npm run content:check` | Passed: `Content OK (version cd6887c11055): 1 phase(s), 1 module(s), 5 lesson(s), 11 exercise(s), 28 question(s), 1 assessment(s), 2 reference page(s).` |
| `npm run build`         | Passed (web app built)                                                                                                                                   |
| `npm run test:e2e`      | **Not run successfully anywhere yet.** Starting a server failed with `EPERM` when listening, in the environment used so far                              |
| GitHub Actions CI       | **Not run yet** (the workflow is not on `main` at this commit)                                                                                           |

The two skipped tests are `apps/api/test/launcher.test.ts` ("migrates, serves health on 127.0.0.1,
and shuts down cleanly on SIGTERM" and "explains a port that is already in use"). They skip when the
shell cannot bind `127.0.0.1`, unless `CI` is set.

## Feature status

### Platform and tooling

| Feature                                                                | Status                         | Evidence / what is missing                                                     |
| ---------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| npm workspaces, strict TypeScript, erasable syntax only, `.ts` imports | Verified                       | `npm run typecheck`                                                            |
| ESLint and Prettier, import-boundary rules                             | Verified                       | `npm run lint`, `npm run format:check`                                         |
| Web app builds for production (Vite, Tailwind, bundled Monaco)         | Verified                       | `npm run build`                                                                |
| Shared zod contracts (content, API, `EvaluationResult`, sandbox types) | Verified                       | `npm test` (shared project)                                                    |
| `npm start` (build, migrate, listen on `127.0.0.1:4400`)               | Implemented (not yet verified) | Needs the launcher tests or `npm run test:e2e`; both blocked by `EPERM` so far |
| `npm run dev` (watch server plus Vite proxy)                           | Implemented (not yet verified) | Not exercised by any automated test                                            |
| CI workflow (lint, format, typecheck, test, content check, e2e)        | Implemented (not yet verified) | Not on `main`; has not run on GitHub                                           |

### Content and curriculum engine

| Feature                                                                                                            | Status                                | Evidence                                                                    |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------- | --------------------------------------------------------------------------- |
| Content loader, validator (ids, references, cycles, graders, answer keys), Markdown parser                         | Verified                              | `npm test` (curriculum project)                                             |
| Reference solutions pass, starters fail, answer keys accepted (all shipped content)                                | Verified                              | `npm run content:check`                                                     |
| Module `getting-started`: 5 lessons, 11 exercises (7 quizzes, 4 code), 28 questions, assessment, 2 reference pages | Verified (structure and grading only) | `npm run content:check`. Educational quality is a review matter, not a test |
| Full Phase 1 programming curriculum and the other nine phases                                                      | Planned                               | M2 to M7 ([CURRICULUM.md](CURRICULUM.md))                                   |

### Evaluation and grading

| Feature                                                                                | Status   | Evidence                                                                            |
| -------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------- |
| stdout grading, requirement messages, error explanations (evaluation package)          | Verified | `npm test` (evaluation project)                                                     |
| Quiz grading (single, multi, fill-in, predict-output) and normalisation                | Verified | `npm test` (evaluation project)                                                     |
| Code and quiz submissions through the API, with attempts, best score, history          | Verified | `npm test` (api project, `grading.test.ts`)                                         |
| Hints and the reference-solution reveal for code and quiz exercises, unlock policy     | Verified | `npm test` (api project: `core-routes`, `grading`, `solution-policy`)               |
| Assessment attempts: seeded variants, scoring with partial credit, history, one submit | Verified | `npm test` (api project, `assessments.test.ts`)                                     |
| Code style and quality evaluation, `expression` and `script` cases, Playwright runs    | Planned  | M2, M4, M5 ([ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md#what-is-not-evaluated-yet)) |

### Sandbox and security

| Feature                                                                                                                           | Status                                   | Evidence / what is missing                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sandbox on `main` (earlier version): child process, permission model, limits                                                      | Verified                                 | `npm test` (sandbox project) and `npm run content:check`. This version lacks the hardening below                                                                        |
| Hardened sandbox described in [SECURITY.md](SECURITY.md) (extra flags, learner realm, `import()` refusal, output queue, 52 tests) | Implemented (not yet verified on `main`) | Lives on branch `worktree-agent-a408ab152d0e54586` at `fe6e037`, not merged. Its author reported all tests passing there; that result has not been reproduced on `main` |
| Local-origin guard, assessment-only exercise gating                                                                               | Verified                                 | `npm test` (api project: `local-origin.test.ts`, `lesson-exercise-gating.test.ts`)                                                                                      |
| Sandbox residual risks                                                                                                            | See [SECURITY.md](SECURITY.md)           | The list is a documentation item, not a feature                                                                                                                         |

### Progress, mastery and dashboard

| Feature                                                                          | Status                         | Evidence / what is missing                                                                                                                         |
| -------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lesson progress, drafts, hints recorded, time heartbeats (API)                   | Verified                       | `npm test` (api project: `core-routes.test.ts`)                                                                                                    |
| Competency levels, weak areas, continue learning, recommendations (rules)        | Verified                       | `npm test` (api project: `mastery.test.ts`, `progression-routes.test.ts`)                                                                          |
| Dashboard, learner rename, reset (API)                                           | Verified                       | `npm test` (api project: `progression-routes.test.ts`)                                                                                             |
| Progress kept after a real server restart (SQLite on disk, through the launcher) | Implemented (not yet verified) | Only `tests/e2e` (restart fixture) and the launcher tests prove it. The API suite proves persistence across two app instances on one database file |

### Web app

| Feature                                                                                                                 | Status                         | Evidence / what is missing                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------- |
| Dashboard, curriculum, lesson workspace, assessment, results, reference, settings pages                                 | Implemented (not yet verified) | Compiled and type-checked; behaviour in a browser is covered only by `tests/e2e` |
| Typed API client with response validation; assessment attempt state; theme logic; formatting; terminal simulator engine | Verified                       | `npm test` (academy project)                                                     |
| Lesson components render the labels the e2e tests rely on                                                               | Verified (markup only)         | `npm test` (academy project, server-rendered)                                    |
| Complete a lesson, fail then pass an exercise with a hint, take the assessment in a real browser                        | Implemented (not yet verified) | `npm run test:e2e` has not run successfully                                      |
| Light, dark and system theme persistence; keyboard navigation and skip link; axe checks (light and dark)                | Implemented (not yet verified) | `npm run test:e2e` has not run successfully                                      |
| Monaco editor working offline, side-by-side workspace at 1024 px and wider                                              | Implemented (not yet verified) | Needs a browser; no automated check ran                                          |
| Practice lab route and nav entry                                                                                        | Planned                        | M3                                                                               |

### Documentation

| Feature                | Status                         | Evidence / what is missing                                                                                                                         |
| ---------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| This documentation set | Implemented (not yet verified) | Written against the code at `d8ab692` and the sandbox branch; links checked and Prettier clean. Task 14 re-checks it against the final merged code |

## Known limitations

1. **A repository path that contains a dot-directory breaks the web app.** If any folder in the path
   to the repository starts with a dot (for example `~/.projects/playwright-learn`, or a checkout
   under `.claude/worktrees`), the page fallback (`res.sendFile` with the absolute path) is refused by
   Express's default dotfile handling, and every page request fails. Checked in process with
   `light-my-request` against a build output under a dot-directory: `/` and `/curriculum` returned
   HTTP 500 from the generic error handler (an earlier note described the status as 404), while files under `/assets` were still served. Workaround: keep the repository in
   a path with no dot-directory. Suggested fix (out of scope for M1 docs): serve `index.html` with
   `res.sendFile('index.html', { root: staticDir })`.
2. **Practice environments are not available yet** (M3). There is no `:4500` listener, no
   playgrounds and no practice route. See [PRACTICE_ENVIRONMENTS.md](PRACTICE_ENVIRONMENTS.md).
3. **Only output is graded** (M1). Exercises report that code style is not judged. Quality rules,
   function-call grading and Playwright runs come in M2 to M5.
4. **Sandbox residual risks.** The sandbox is a safety net for a single local learner, not a security
   boundary against a hostile one. One known route by which a host object can reach learner code is
   open and held shut only by `--frozen-intrinsics`. Full list: [SECURITY.md](SECURITY.md#what-the-sandbox-does-not-guarantee).
5. **The hardened sandbox is not merged to `main` yet.** `main` still has the earlier sandbox, so
   [SECURITY.md](SECURITY.md) describes the code on the sandbox branch until that branch merges.
6. **Quiz pass mark compares a rounded percent on `main`.** For example 6 of 7 correct (85.7 percent)
   is shown as 86 percent and passes a mark of 86. A change on the sandbox branch compares the exact
   fraction instead; [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md) must be updated when it merges.
7. **Port-restricted shells.** In an environment that forbids listening on `127.0.0.1`, the launcher
   tests skip and `npm run test:e2e` cannot run. Run them in a normal terminal or in CI.
8. **Operating systems.** Development so far is on macOS. Windows and Linux are not verified by this
   project yet; the Linux CI job is the first check, and a Windows job is planned for M2.
9. **Dev sandbox note.** In restricted developer environments the Prisma command line needs network
   access to `binaries.prisma.sh` to install its engines.

## What Task 14 must do before M1 is called done

- Run `npm run verify` (including `test:e2e`) in an environment that can listen on a port, and CI.
- Merge the sandbox branch, re-run everything, and re-check [SECURITY.md](SECURITY.md) and
  [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md) against the merged code.
- Move each row above to Verified only with its evidence, update the date and the commit, and update
  [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).
