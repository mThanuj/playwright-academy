# Implementation status

Last updated: 2026-12-28, against `main` at `6f81016` (Milestone 1 final verification).

This table is written under one rule: **a feature is "Verified" only when the evidence command shown
for it has been run and passed.** Anything that only the end-to-end tests, the real launcher or a
real browser can prove is "Implemented (not yet verified)", even though the code exists. Milestone 1's
final verification (Task 14) re-checked every row against `6f81016` and the runs below.

Statuses:

- **Verified**: implemented, and the evidence command was run and passed.
- **Verified (by review)**: checked by reading it against the code; no command can prove it.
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
| [52311679012](https://github.com/mThanuj/playwright-academy/actions/runs/52311679012) | `6f81016` | 37 files, 412 tests passed, none skipped | 27 passed          |

Run 52051829671 is the first with the hardened sandbox (its 52 sandbox tests are the difference
between 308 and 343); `CI=true` there, so the launcher tests ran. Its `content:check` printed
`Content OK (version cd6887c11055): 1 phase(s), 1 module(s), 5 lesson(s), 11 exercise(s), 28 question(s), 1 assessment(s), 2 reference page(s).`
Run 52311679012 is on the final Milestone 1 commit `6f81016` (`content:check` printed `Content OK
(version 6e0dfb683bcc)` with the same counts). Rows below cite it.

**Local runs** on a fresh clone of `main` at `6f81016` in `/tmp/pa-clone` (Milestone 1 final
verification, 2026-12-28):

| Command                 | Result                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| `npm ci`                | Passed                                                                                            |
| `npm run lint`          | Passed                                                                                            |
| `npm run format:check`  | Passed                                                                                            |
| `npm run typecheck`     | Passed (no errors)                                                                                |
| `npm test`              | Passed: 37 test files, 412 tests, none skipped (the launcher tests ran)                           |
| `npm run content:check` | Passed: `Content OK (version 6e0dfb683bcc): …` (same counts as above)                             |
| `npm run build`         | Passed (web app built)                                                                            |
| `npm run test:e2e`      | Not run locally: that shell refused to listen on `127.0.0.1` (`EPERM`). CI run 52311679012 ran it |

## Feature status

### Platform and tooling

| Feature                                                                                                                                                 | Status                         | Evidence / what is missing                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm workspaces, strict TypeScript, erasable syntax only, `.ts` imports                                                                                  | Verified                       | `npm run typecheck`                                                                                                                                                                                                                                                                                |
| ESLint and Prettier, import-boundary rules                                                                                                              | Verified                       | `npm run lint`, `npm run format:check`                                                                                                                                                                                                                                                             |
| Web app builds for production (Vite, Tailwind, bundled Monaco)                                                                                          | Verified                       | `npm run build`                                                                                                                                                                                                                                                                                    |
| Built web app served by the API: static assets, `index.html` fallback for browser routes, also from a path under a dot-directory, dotfiles never served | Verified                       | `npm test` (api project, `static-serving.test.ts`, in-process; a real browser and server are covered by `npm run test:e2e`)                                                                                                                                                                        |
| Shared zod contracts (content, API, `EvaluationResult`, sandbox types)                                                                                  | Verified                       | `npm test` (shared project)                                                                                                                                                                                                                                                                        |
| Launcher `apps/api/src/main.ts`: migrate, listen on `127.0.0.1`, `/api/health`, stop on `SIGTERM`, port-in-use message                                  | Verified                       | `npm test` (`apps/api/test/launcher.test.ts`, ran and passed in CI run 52311679012 and in the fresh clone at `6f81016`); `npm run test:e2e` starts it too                                                                                                                                          |
| `npm start` script (runs the web build first through `prestart`, then the launcher)                                                                     | Implemented (not yet verified) | The build and the launcher are each verified separately. Running `npm start` in a normal terminal is pending (the verification shell refused to listen, `EPERM`)                                                                                                                                   |
| `npm run dev` (watch server plus Vite proxy)                                                                                                            | Implemented (not yet verified) | Not exercised by any automated test                                                                                                                                                                                                                                                                |
| CI workflow (lint, format, typecheck, test, content check, e2e)                                                                                         | Verified                       | Green runs [52311679012](https://github.com/mThanuj/playwright-academy/actions/runs/52311679012), [52051531286](https://github.com/mThanuj/playwright-academy/actions/runs/52051531286) and [52051829671](https://github.com/mThanuj/playwright-academy/actions/runs/52051829671) on ubuntu-latest |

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
| Sandbox: child process, permission model, limits, learner vm realm, `import()` refusal, output queue, output caps (69 tests; [SECURITY.md](SECURITY.md)) | Verified                       | `npm test` (sandbox project, real child processes): 69 tests passed locally on the final-fix branch (52 of them passed in CI run 52311679012; CI has not run the rest yet); `npm run content:check` runs every shipped program through it. Residual risks remain, see below |
| Local-origin guard, assessment-only exercise gating                                                                                                      | Verified                       | `npm test` (api project: `local-origin.test.ts`, `lesson-exercise-gating.test.ts`)                                                                                                                                                                                          |
| Sandbox residual risks                                                                                                                                   | See [SECURITY.md](SECURITY.md) | The list is a documentation item, not a feature                                                                                                                                                                                                                             |

### Progress, mastery and dashboard

| Feature                                                                          | Status   | Evidence / what is missing                                                                                                                                                                                           |
| -------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lesson progress, drafts, hints recorded, time heartbeats (API)                   | Verified | `npm test` (api project: `core-routes.test.ts`)                                                                                                                                                                      |
| Competency levels, weak areas, continue learning, recommendations (rules)        | Verified | `npm test` (api project: `mastery.test.ts`, `progression-routes.test.ts`)                                                                                                                                            |
| Dashboard, learner rename, reset (API)                                           | Verified | `npm test` (api project: `progression-routes.test.ts`)                                                                                                                                                               |
| Progress kept after a real server restart (SQLite on disk, through the launcher) | Verified | `tests/e2e/learner-journey.spec.ts` restarts the server on the same data directory and checks progress: passed in CI run 52311679012 (27 e2e passed). The API suite also proves persistence across two app instances |

### Web app

| Feature                                                                                                                                                            | Status                         | Evidence / what is missing                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dashboard, curriculum, lesson workspace, assessment, results, reference, settings pages load and render in a real browser                                          | Verified                       | `tests/e2e` (the accessibility spec opens each of them in both themes; the journey, assessment and settings specs use them): CI run 52311679012                                                                                                                                      |
| Typed API client with response validation; assessment attempt state; theme logic; formatting; terminal simulator engine                                            | Verified                       | `npm test` (academy project)                                                                                                                                                                                                                                                         |
| Lesson components render the labels the e2e tests rely on                                                                                                          | Verified (markup only)         | `npm test` (academy project, server-rendered)                                                                                                                                                                                                                                        |
| Complete a lesson, fail then pass an exercise with a hint, take the assessment (pass, then retake and fail, history kept), see explained errors, in a real browser | Verified                       | `tests/e2e` (`learner-journey`, `assessment`, `feedback` specs): CI run 52311679012                                                                                                                                                                                                  |
| Theme choice persists across reloads; rename and reset progress in Settings                                                                                        | Verified                       | `tests/e2e/settings.spec.ts`: CI run 52311679012                                                                                                                                                                                                                                     |
| No serious or critical axe violations on the main pages in light and dark themes; keyboard skip link                                                               | Verified                       | `tests/e2e/accessibility.spec.ts`: CI run 52311679012                                                                                                                                                                                                                                |
| Monaco editor loads and accepts code in a real browser                                                                                                             | Verified                       | The e2e specs type into it: CI run 52311679012                                                                                                                                                                                                                                       |
| Monaco and the app working with the network switched off; side-by-side workspace at 1024 px and wider                                                              | Implemented (not yet verified) | The code has no CDN or runtime internet use, but no check ran with the network off, and no test asserts the layout. The editors wrap long lines (`wordWrap: 'on'`); this was checked once in headless Chromium against a mocked API at 1024 px and 1280 px, not by a repository test |
| Feedback code spans shown as code (never as HTML), "Correct answer" / "Your answer" labels for quizzes, quiz answers as text on the submission report              | Verified (markup only)         | `npm test` (academy project: `feedback-text.test.tsx`, `report-page.test.tsx`; fixtures come from the real evaluation functions)                                                                                                                                                     |
| Show hint and Run keep keyboard focus, a new hint receives focus, Retake assessment starts one attempt per click                                                   | Verified                       | Focus on the new hint: `tests/e2e/learner-journey.spec.ts`, CI run 52311679012. Run focus and one Retake per click: `npm test` (academy project: `hint-focus.test.tsx`, `single-flight.test.ts`, `assessment-components.test.tsx`)                                                   |
| Practice lab route and nav entry                                                                                                                                   | Planned                        | M3                                                                                                                                                                                                                                                                                   |

### Documentation

| Feature                | Status               | Evidence / what is missing                                                                                                                  |
| ---------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| This documentation set | Verified (by review) | Read against the code in the Milestone 1 final review (docs area) and corrected in its fix wave; `npm run format:check` passed on `6f81016` |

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

## Milestone 1 acceptance (final verification, 2026-12-28)

| #   | Acceptance item                                                                                  | Evidence                                                                  | Result               |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | -------------------- |
| 1   | Content validator passes; every reference solution passes and every starter fails                | `npm run content:check` (fresh clone and CI run 52311679012)              | Verified             |
| 2   | Sandbox denies fs, net, child, worker and env access; enforces timeout, memory and output limits | `npm test` (sandbox project)                                              | Verified             |
| 3   | API integration tests pass against a temporary database                                          | `npm test` (api project)                                                  | Verified             |
| 4   | Complete a lesson, fail then pass with a hint, pass the assessment, restart, progress unchanged  | `tests/e2e/learner-journey.spec.ts`, CI run 52311679012                   | Verified             |
| 5   | No serious or critical axe violations on the main pages, light and dark                          | `tests/e2e/accessibility.spec.ts`, CI run 52311679012                     | Verified             |
| 6   | Lint, typecheck and all tests pass locally and in GitHub Actions                                 | Fresh clone at `6f81016` (e2e excepted, see above) and CI run 52311679012 | Verified             |
| 7   | Documentation reflects exactly what is implemented                                               | Final review and this update                                              | Verified (by review) |

Still pending: running `npm start` by hand in a normal terminal (see the `npm start` row), and
Windows (known limitation 5).
