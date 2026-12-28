# Implementation status

Last updated: 2026-12-27, against `main` at `4752e96` (Milestone 1, before final verification).

This table is written under one rule: **a feature is "Verified" only when the evidence command shown
for it has been run and passed.** Anything that only the end-to-end tests, the real launcher or a
real browser can prove is "Implemented (not yet verified)", even though the code exists. Task 14
(final verification) re-checks every row on the final commit and updates this file with the results of
the full run.

Statuses:

- **Verified**: implemented, and the evidence command was run and passed.
- **Implemented (not yet verified)**: the code exists, but the check that would prove it has not run
  successfully yet.
- **Planned**: not built. The milestone that builds it is shown.

Related: [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md), [TESTING_STRATEGY.md](TESTING_STRATEGY.md),
[SECURITY.md](SECURITY.md).

## Evidence available at this commit

Two kinds of evidence are used. Cite the one that applies.

**GitHub Actions** (workflow `.github/workflows/ci.yml`, one job `verify` on `ubuntu-latest`, Node 26;
each run did `npm ci`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`,
`npm run content:check`, installed Chromium, then `npm run test:e2e`; every step succeeded):

| Run                                                                                   | Commit    | `npm test`                               | `npm run test:e2e` |
| ------------------------------------------------------------------------------------- | --------- | ---------------------------------------- | ------------------ |
| [52051531286](https://github.com/mThanuj/playwright-academy/actions/runs/52051531286) | `56b9ad6` | 30 files, 308 tests passed               | 27 passed          |
| [52051829671](https://github.com/mThanuj/playwright-academy/actions/runs/52051829671) | `541b0a2` | 30 files, 343 tests passed, none skipped | 27 passed          |

Run 52051829671 is the first with the hardened sandbox (its 52 sandbox tests are the difference
between 308 and 343); `CI=true` there, so the launcher tests ran. Its `content:check` printed
`Content OK (version cd6887c11055): 1 phase(s), 1 module(s), 5 lesson(s), 11 exercise(s), 28 question(s), 1 assessment(s), 2 reference page(s).`
These runs are on the commits named, not on the final commit; Task 14 re-checks.

**Local runs** on a checkout of `main` at `4752e96` (this documentation change on top):

| Command                 | Result                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint`          | Passed                                                                                                                                                                                                 |
| `npm run format:check`  | Passed                                                                                                                                                                                                 |
| `npm run typecheck`     | Passed (no errors)                                                                                                                                                                                     |
| `npm test`              | Passed: 30 test files, 343 tests, none skipped (the launcher tests ran)                                                                                                                                |
| `npm run content:check` | Passed: `Content OK (version cd6887c11055): …` (same counts as above)                                                                                                                                  |
| `npm run build`         | Passed (web app built)                                                                                                                                                                                 |
| `npm run test:e2e`      | Not run locally on that checkout: it lived under `.claude/worktrees`, and at that commit a path with a dot-directory made the web app answer HTTP 500 (fixed since, see the web app serving row below) |

## Feature status

### Platform and tooling

| Feature                                                                                                                                                 | Status                         | Evidence / what is missing                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm workspaces, strict TypeScript, erasable syntax only, `.ts` imports                                                                                  | Verified                       | `npm run typecheck`                                                                                                                                                                                         |
| ESLint and Prettier, import-boundary rules                                                                                                              | Verified                       | `npm run lint`, `npm run format:check`                                                                                                                                                                      |
| Web app builds for production (Vite, Tailwind, bundled Monaco)                                                                                          | Verified                       | `npm run build`                                                                                                                                                                                             |
| Built web app served by the API: static assets, `index.html` fallback for browser routes, also from a path under a dot-directory, dotfiles never served | Verified                       | `npm test` (api project, `static-serving.test.ts`, in-process; a real browser and server are covered by `npm run test:e2e`)                                                                                 |
| Shared zod contracts (content, API, `EvaluationResult`, sandbox types)                                                                                  | Verified                       | `npm test` (shared project)                                                                                                                                                                                 |
| Launcher `apps/api/src/main.ts`: migrate, listen on `127.0.0.1`, `/api/health`, stop on `SIGTERM`, port-in-use message                                  | Verified                       | `npm test` (`apps/api/test/launcher.test.ts`, ran and passed in CI run 52051829671 and locally); `npm run test:e2e` starts it too                                                                           |
| `npm start` script (runs the web build first through `prestart`, then the launcher)                                                                     | Implemented (not yet verified) | The build and the launcher are each verified separately; the combined script was not run as a check                                                                                                         |
| `npm run dev` (watch server plus Vite proxy)                                                                                                            | Implemented (not yet verified) | Not exercised by any automated test                                                                                                                                                                         |
| CI workflow (lint, format, typecheck, test, content check, e2e)                                                                                         | Verified                       | Green runs [52051531286](https://github.com/mThanuj/playwright-academy/actions/runs/52051531286) and [52051829671](https://github.com/mThanuj/playwright-academy/actions/runs/52051829671) on ubuntu-latest |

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

| Feature                                                                                                                                                  | Status                         | Evidence / what is missing                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sandbox: child process, permission model, limits, learner vm realm, `import()` refusal, output queue, output caps (69 tests; [SECURITY.md](SECURITY.md)) | Verified                       | `npm test` (sandbox project, real child processes): 69 tests passed locally on the final-fix branch (52 of them passed in CI run 52051829671; CI has not run the rest yet); `npm run content:check` runs every shipped program through it. Residual risks remain, see below |
| Local-origin guard, assessment-only exercise gating                                                                                                      | Verified                       | `npm test` (api project: `local-origin.test.ts`, `lesson-exercise-gating.test.ts`)                                                                                                                                                                                          |
| Sandbox residual risks                                                                                                                                   | See [SECURITY.md](SECURITY.md) | The list is a documentation item, not a feature                                                                                                                                                                                                                             |

### Progress, mastery and dashboard

| Feature                                                                          | Status   | Evidence / what is missing                                                                                                                                                                                           |
| -------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lesson progress, drafts, hints recorded, time heartbeats (API)                   | Verified | `npm test` (api project: `core-routes.test.ts`)                                                                                                                                                                      |
| Competency levels, weak areas, continue learning, recommendations (rules)        | Verified | `npm test` (api project: `mastery.test.ts`, `progression-routes.test.ts`)                                                                                                                                            |
| Dashboard, learner rename, reset (API)                                           | Verified | `npm test` (api project: `progression-routes.test.ts`)                                                                                                                                                               |
| Progress kept after a real server restart (SQLite on disk, through the launcher) | Verified | `tests/e2e/learner-journey.spec.ts` restarts the server on the same data directory and checks progress: passed in CI run 52051829671 (27 e2e passed). The API suite also proves persistence across two app instances |

### Web app

| Feature                                                                                                                                                            | Status                         | Evidence / what is missing                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard, curriculum, lesson workspace, assessment, results, reference, settings pages load and render in a real browser                                          | Verified                       | `tests/e2e` (the accessibility spec opens each of them in both themes; the journey, assessment and settings specs use them): CI run 52051829671                                                                                                                                                   |
| Typed API client with response validation; assessment attempt state; theme logic; formatting; terminal simulator engine                                            | Verified                       | `npm test` (academy project)                                                                                                                                                                                                                                                                      |
| Lesson components render the labels the e2e tests rely on                                                                                                          | Verified (markup only)         | `npm test` (academy project, server-rendered)                                                                                                                                                                                                                                                     |
| Complete a lesson, fail then pass an exercise with a hint, take the assessment (pass, then retake and fail, history kept), see explained errors, in a real browser | Verified                       | `tests/e2e` (`learner-journey`, `assessment`, `feedback` specs): CI run 52051829671                                                                                                                                                                                                               |
| Theme choice persists across reloads; rename and reset progress in Settings                                                                                        | Verified                       | `tests/e2e/settings.spec.ts`: CI run 52051829671                                                                                                                                                                                                                                                  |
| No serious or critical axe violations on the main pages in light and dark themes; keyboard skip link                                                               | Verified                       | `tests/e2e/accessibility.spec.ts`: CI run 52051829671                                                                                                                                                                                                                                             |
| Monaco editor loads and accepts code in a real browser                                                                                                             | Verified                       | The e2e specs type into it: CI run 52051829671                                                                                                                                                                                                                                                    |
| Monaco and the app working with the network switched off; side-by-side workspace at 1024 px and wider                                                              | Implemented (not yet verified) | The code has no CDN or runtime internet use, but no check ran with the network off, and no test asserts the layout. The editors wrap long lines (`wordWrap: 'on'`); this was checked once in headless Chromium against a mocked API at 1024 px and 1280 px, not by a repository test              |
| Feedback code spans shown as code (never as HTML), "Correct answer" / "Your answer" labels for quizzes, quiz answers as text on the submission report              | Verified (markup only)         | `npm test` (academy project: `feedback-text.test.tsx`, `report-page.test.tsx`; fixtures come from the real evaluation functions)                                                                                                                                                                  |
| Show hint and Run keep keyboard focus, a new hint receives focus, Retake assessment starts one attempt per click                                                   | Implemented (not yet verified) | Unit tests cover the helpers (`hint-focus.test.tsx`, `single-flight.test.ts`, `assessment-components.test.tsx`). The focus behaviour was seen once in headless Chromium against a mocked API. The `learner-journey` e2e spec asserts focus on the new hint; it has not run since that change (CI) |
| Practice lab route and nav entry                                                                                                                                   | Planned                        | M3                                                                                                                                                                                                                                                                                                |

### Documentation

| Feature                | Status                         | Evidence / what is missing                                                                                         |
| ---------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| This documentation set | Implemented (not yet verified) | Written against `main` at `4752e96`; links checked and Prettier clean. Task 14 re-checks it against the final code |

## Known limitations

1. **Practice environments are not available yet** (M3). There is no `:4500` listener, no
   playgrounds and no practice route. See [PRACTICE_ENVIRONMENTS.md](PRACTICE_ENVIRONMENTS.md).
2. **Only output is graded** (M1). Exercises report that code style is not judged. Quality rules,
   function-call grading and Playwright runs come in M2 to M5.
3. **Sandbox residual risks.** The sandbox is a safety net for a single local learner, not a security
   boundary against a hostile one. One known route by which a host object can reach learner code is
   open and held shut only by `--frozen-intrinsics`. Full list: [SECURITY.md](SECURITY.md#what-the-sandbox-does-not-guarantee).
4. **Port-restricted shells.** In an environment that forbids listening on `127.0.0.1`, the launcher
   tests skip (unless `CI` is set) and `npm run test:e2e` cannot run. Run them in a normal terminal
   or in CI.
5. **Operating systems.** Development is on macOS and CI runs Linux (`ubuntu-latest`). Windows is not
   verified yet; a Windows job is planned for M2.
6. **Dev sandbox note.** In restricted developer environments the Prisma command line needs network
   access to `binaries.prisma.sh` to install its engines.

## What Task 14 must do before M1 is called done

- Run `npm run verify` (including `test:e2e`) on the final commit, locally, and check that CI is
  green on that commit.
- Re-check [SECURITY.md](SECURITY.md) and [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md) against the
  final code, and the rows above that name a CI run (they cite earlier commits).
- Update the date and commit here, and update [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).
