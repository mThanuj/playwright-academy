# Development roadmap

The academy is built in eight milestones. Each milestone ends with a verified, usable state. Only
Milestone 1 has a detailed plan today. Each later milestone gets its own plan when it starts, built
on the boundaries fixed in the design
(`docs/superpowers/specs/2026-12-25-playwright-academy-design.md`, section 16).

This document is updated after every milestone. A milestone is marked "Done" only after its
verification has run and the results are recorded in
[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Status at a glance

| M   | Delivers                                                                           | Status                             |
| --- | ---------------------------------------------------------------------------------- | ---------------------------------- |
| 1   | Vertical slice: every layer, minimal, plus the `getting-started` module            | In progress (verification pending) |
| 2   | Full Phase 1 programming curriculum                                                | Planned                            |
| 3   | Phases 2 and 3 (web and testing fundamentals) and the first practice playgrounds   | Planned                            |
| 4   | Phase 4: Playwright fundamentals, learner workspace and CLI                        | Planned                            |
| 5   | Phases 5 and 6: intermediate and advanced Playwright                               | Planned                            |
| 6   | Phase 7 (TypeScript), Phase 8 (framework development), business practice apps      | Planned                            |
| 7   | Phase 9 (industry practices), Phase 10 (capstone), final assessments               | Planned                            |
| 8   | Content review, accessibility and usability, reliability, docs, final verification | Planned                            |

## Milestone 1: vertical slice

**Outcome.** A learner runs `npm install && npm start`, opens `http://127.0.0.1:4400`, completes
the introductory module, solves code exercises with feedback, takes the module assessment, restarts
the app, and finds all progress intact.

**What is built** (all layers, minimal): the npm-workspaces project and tooling; shared contracts;
the sandbox for learner JavaScript; the evaluation package (output grading and quiz grading); the
curriculum engine (loader, validator, verifier); the API with SQLite persistence, grading, mastery,
and recommendations; the academy web app (dashboard, curriculum, lesson workspace with a code
editor, assessments, results, reference, settings); the `getting-started` module; the end-to-end
tests and CI workflow; documentation; four project skills.

**What is not finished.** Final verification and the first CI run are still ahead. Until they have
run, no M1 acceptance item is claimed as met. The acceptance list is:

1. The content validator passes; every reference solution passes and every starter fails.
2. The sandbox denies file-system, network, child-process, worker, and environment access, and
   enforces timeout, memory, and output limits.
3. API integration tests pass against a temporary database.
4. End-to-end: complete a lesson, fail then pass a code exercise using a hint, pass the assessment,
   restart the server, and verify that progress, attempts, and the dashboard are unchanged.
5. axe finds no serious or critical violations on the main pages in the light and dark themes.
6. Lint, typecheck, and all tests pass locally and in GitHub Actions.
7. The documentation reflects exactly what is implemented.

When all seven are verified, the final verification task records the evidence in
`IMPLEMENTATION_STATUS.md` and changes this milestone to "Done".

## Later milestones

Each milestone below lists what it adds. Items are planned, not built.

### M2: full Phase 1 programming curriculum

Variables through `async`/`await`, debugging, and problem solving. New: `expression` and `script`
test-case kinds, required-construct rules (for example "uses a `for...of` loop"), an error
explanation table, multi-file module exercises, and a Windows job in CI.

### M3: web and testing fundamentals, first playgrounds

Phases 2 and 3. New: the practice applications (a server with in-memory seeded state and a web app),
a second local address (`127.0.0.1:4500`, the Practice Lab), reset and scenario controls, the first
component playgrounds (HTML elements, buttons, inputs, forms, dialogs, dynamic content, loading,
visibility, disabled state, tables, and more), and test-case-design exercises with checklists.
See [PRACTICE_ENVIRONMENTS.md](PRACTICE_ENVIRONMENTS.md).

### M4: Playwright fundamentals

Phase 4. New: the learner's own Playwright workspace, an `academy` command-line tool (list, run,
submit exercises), staged execution with timeouts and process cleanup, and Playwright results turned
into the same evaluation result, with artifacts such as traces and screenshots.

### M5: intermediate and advanced Playwright

Phases 5 and 6. New: the remaining playgrounds (iframes, shadow DOM, tabs, uploads, WebSocket,
network, and more), defect variants of the practice applications, defect-detection scoring,
reliability runs (repeat each test) and robustness runs (alternate data and markup), and
Playwright-specific code-quality rules.

### M6: TypeScript, frameworks, business apps

Phases 7 and 8. New: TypeScript exercises (transpile plus type-check diagnostics), framework
assignments with architectural checks, and the business practice applications (e-commerce, banking,
employees, hotel, tasks) with APIs and defect variants.

### M7: industry practices and capstone

Phases 9 and 10. New: the CI/CD curriculum using the learner's workspace, the capstone (brief,
documentation, known and unknown defects), final assessments, and rubric-based self-assessment for
the parts a program cannot judge.

### M8: review and release

A full content review, an accessibility and usability sweep, reliability work, final documentation,
a full-curriculum verification run, and an install check on every supported operating system.

## Project skills by milestone

| Milestone | Skills added                                                                                    |
| --------- | ----------------------------------------------------------------------------------------------- |
| M1        | `add-curriculum-module`, `create-js-exercise`, `review-educational-content`, `verify-milestone` |
| M3        | `add-practice-playground`                                                                       |
| M4        | `create-playwright-challenge`                                                                   |
| M5        | `add-defect-variant`, `add-evaluation-rule`                                                     |

## Known open decisions

- No software license has been chosen yet.
- TypeScript is pinned to 6.0.x until `typescript-eslint` supports a newer major version.
- Prisma is pinned to 7.10.1 (the latest stable release when the project started; npm `latest` pointed at an 8.0 release candidate).
