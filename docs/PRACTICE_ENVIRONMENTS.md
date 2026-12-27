# Practice environments

Last updated: 2026-12-27.

**Status: not yet available (Milestone 3).** Nothing in this document is built. There is no
practice listener, no playground and no practice route in the academy today. The Milestone 1 server
starts only the academy on `127.0.0.1:4400`. This page records the planned design so that later work
builds on fixed boundaries. It will be rewritten to describe reality when Milestone 3 ships.

What does exist today and should not be confused with a practice environment: the `terminal-sim`
widget in lesson 3 of `getting-started` is a small simulated terminal that runs entirely in the
browser against a fake folder tree (`apps/academy/src/widgets/terminal-sim`). It is a teaching
widget, not a place to run Playwright.

Related: [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md),
[DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md),
[the design spec](superpowers/specs/2026-12-25-playwright-academy-design.md) (sections 3 and 16).

## Why practice environments exist

From Milestone 4 the learner writes Playwright tests. A test needs a real web page to act on. The
academy ships its own pages, so that learners need no internet access, no third-party site, and no
accounts, and so that every page is deterministic and can be broken on purpose to teach defect
detection.

## Planned design

### A separate origin

- A second HTTP listener, `127.0.0.1:4500`, configurable with `PRACTICE_PORT` (`ACADEMY_PORT`
  already exists for `:4400`). Both listeners run in the one `npm start` process; the practice
  listener starts from M3, when the first playground exists.
- Learner Playwright tests target only `:4500`. A separate origin means a test cannot corrupt
  academy progress, and cross-origin behaviour (popups, iframes, cookies) is realistic.
- The academy API's local-origin guard already refuses change requests that come from another origin,
  so a page on `:4500` cannot call the academy API to change progress. See
  [ARCHITECTURE.md](ARCHITECTURE.md#local-origin-guard).

### Layout

| Path on `:4500` | Contents                                                                                                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/play/*`       | Component playgrounds: one small page per UI element or behaviour (buttons, inputs, forms, dialogs, dynamic content, loading, visibility, disabled state, tables, and later iframes, shadow DOM, tabs, uploads, WebSocket, network) |
| `/apps/*`       | Business apps with several pages and a backend (M6): e-commerce, banking, employees, hotel, tasks                                                                                                                                   |
| `/api/*`        | The practice apps' own APIs                                                                                                                                                                                                         |
| `/__lab/*`      | Lab controls: reset state, pick a scenario or variant                                                                                                                                                                               |

Code layout (planned): `apps/practice-apps/web` (a Vite multi-page React app) and
`apps/practice-apps/server` (an Express app factory with in-memory state, imported and listened by
the launcher in `apps/api`). `apps/api` would depend on `practice-apps/server`.

### State and variants

- State is **in memory and seeded deterministically**. It is not saved across restarts, because
  persisting it adds nothing for learning and would make tests flaky.
- State is **resettable** at any time through `/__lab`, so each test starts from a known state.
- Each environment has a registry entry (`PracticeEnvironment`: `id`, `kind` of `playground` or
  `app`, `title`, `path`, `variants[]`, `seed`).
- **Clean and defective variants.** A clean variant behaves correctly. A defective variant contains
  a known defect (for example a button that does nothing, a validation message that never appears, a
  wrong total). Exercises ask the learner to write tests that pass on the clean variant and fail
  (detect the defect) on the defective one. Scoring defect detection and reliability arrives in M5.
- **Alternate seeds and markup** are used in M5 to check that a learner's selectors are robust and
  not tied to one run.

### How it is used by exercises

- M3: playgrounds and test-case-design exercises with checklists (no Playwright runs yet).
- M4: the learner CLI runs the learner's Playwright project against `:4500`; results become an
  `EvaluationResult` (see [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md)).
- M5 and M6: more playgrounds, the business apps, defect variants and their scoring.

### Security

The practice pages are written by the academy, but learner tests drive a real browser against them.
Browser installation and the execution of learner Playwright code are designed in M4 (staged
execution with timeouts and process-tree cleanup). Until then the sandbox described in
[SECURITY.md](SECURITY.md) is the only place learner code runs, and it cannot reach the network at all.

## Not decided yet

These are left to the Milestone 3 and Milestone 4 plans: the exact registry file format, how the
launcher shuts both listeners down together, how a port conflict on `:4500` is reported, and the
list of playgrounds in the first set.
