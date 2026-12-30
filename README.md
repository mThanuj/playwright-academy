# Playwright Academy

Playwright Academy is a free learning app that runs on your own computer. It takes a complete
beginner, with no programming, testing, or Playwright experience, step by step to professional test
automation with Playwright in JavaScript and TypeScript. Lessons, quizzes, coding exercises with
hints and worked solutions, assessments, and automatic feedback all ship in this repository and work
offline after installation. There are no accounts, no paid services, and no AI services.

**Status.** Milestone 1 is done. It contains one module, "Getting started" (what programs,
tests, and automation are; files, folders, and the terminal; installing Node.js; your first
JavaScript program), with a dashboard, lessons, a code editor that runs your code safely, an
assessment, and saved progress. The rest of the curriculum is planned. See
[docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for what is verified and how and [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) for what comes next.

## What this project demonstrates

Playwright Academy is a full-stack TypeScript project built to be verified, not just to run. Today it
ships one module (`getting-started`: 5 lessons, 11 exercises, 28 questions, and an assessment).
Milestone 1 is the only finished milestone; the rest of the curriculum is planned (see the
[roadmap](docs/DEVELOPMENT_ROADMAP.md)). What exists now:

- **Sandboxed code runner.** Learner JavaScript never runs in the API process. It runs in a child
  process under Node's permission model (no file-write, network, child-process, or worker access),
  with a timeout, a memory limit, and output caps. See [Security](docs/SECURITY.md) for what the
  sandbox does and does not guarantee, including its known residual risks.
- **Grading and assessment engine.** A pure evaluation package grades program output and quiz
  answers, and an assessment flow supports seeded variants, partial credit, and attempt history. It
  states its own limits (code style and Playwright runs are not graded yet). See
  [Assessment engine](docs/ASSESSMENT_ENGINE.md).
- **Curriculum content checks.** `npm run content:check` validates all content and runs every
  exercise's reference solution (must pass) and starter code (must fail).
- **Typed contracts end to end.** zod schemas in one shared package validate content, API bodies, and
  grading results on both the server and the client, with ESLint enforcing package import
  boundaries. See [Architecture](docs/ARCHITECTURE.md).
- **Test layers and CI.** Vitest suites (unit, content, sandbox, API integration against a temporary
  SQLite database) and Playwright end-to-end tests, including axe accessibility checks in light and
  dark themes. GitHub Actions runs lint, format check, typecheck, tests, content check, and e2e. At
  the Milestone 1 commit, the recorded CI run shows 412 unit and integration tests and 27 e2e tests
  passing; the evidence is in [Implementation status](docs/IMPLEMENTATION_STATUS.md).
- **Honest status docs.** A feature is marked "Verified" only when its evidence command was run.

Stack: React 19, Vite, Tailwind, Express 5, Prisma with SQLite, Node 26.

## Who it is for

- **Learners** who are new to programming and testing and want a guided path to Playwright. You do
  not need any prior knowledge.
- **Course authors and contributors** who want to add lessons, exercises, or features.

## Quick start

You need **Node.js 26 LTS** or newer. Node.js is a free program that runs JavaScript on your
computer. Install it from <https://nodejs.org> and check it with `node -v` (the number after `v`
must be 26 or higher).

Open a **terminal** (a window where you type commands) in the project folder, then run:

```
npm install
npm start
```

`npm install` downloads what the academy needs (do it once). `npm start` builds the web pages and
starts the academy. When the terminal says it is running, open this address in your browser:

```
http://127.0.0.1:4400
```

Press Ctrl+C in the terminal to stop it. Your progress is saved in the `data` folder, so it is
still there the next time you start.

New to the terminal, or something went wrong? Follow the step-by-step
[Learner guide](docs/LEARNER_GUIDE.md): it covers installing Node.js on Windows, macOS, and Linux,
downloading the academy, and fixing common problems.

## Developer commands

Run these from the repository root.

| Command                 | What it does                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`           | Starts the API (restarts on change) and the Vite dev server, which serves the UI at http://127.0.0.1:5173 and forwards `/api` to the API on port 4400 |
| `npm test`              | Runs all unit, content, sandbox, and API tests with Vitest                                                                                            |
| `npm run test:e2e`      | Builds the app, then runs the end-to-end tests in a real browser (run `npx playwright install chromium` once first)                                   |
| `npm run lint`          | Checks the code with ESLint                                                                                                                           |
| `npm run typecheck`     | Type-checks every workspace with TypeScript                                                                                                           |
| `npm run content:check` | Validates all lesson content and runs every exercise's reference solution and starter code                                                            |
| `npm run verify`        | Runs lint, format check, typecheck, tests, content check, and e2e, in that order                                                                      |

Also useful: `npm run build` (build the web app), `npm run format` and `npm run format:check`
(Prettier).

Requirements: Node.js 26 or newer, npm 11. TypeScript runs directly on Node (no separate compile
step for the server).

## Repository map

```
apps/
  academy/        The web app (React, Vite, Tailwind): what the learner sees
  api/            The local server: REST API, SQLite database (Prisma), grading, progress
packages/
  shared/         Contracts shared by the app and the server (zod schemas and types)
  curriculum/     All lessons, exercises, and questions, plus the loader and validator
  evaluation/     Grading logic: compares program output and quiz answers with expectations
  sandbox/        Runs learner JavaScript in a locked-down child process
tests/e2e/        End-to-end tests of the academy itself (Playwright)
scripts/          Development helper scripts
docs/             Project and learner documentation
.claude/skills/   Project skills for the course author (learners never need them)
.github/workflows/ Continuous integration
```

## Documentation

For learners:

- [Learner guide](docs/LEARNER_GUIDE.md): install and start the academy, back up progress,
  troubleshooting.
- [Curriculum](docs/CURRICULUM.md): the phases and modules, and what is available today.

For contributors:

- [Project vision](docs/PROJECT_VISION.md): goals, learner profile, philosophy, non-goals.
- [Architecture](docs/ARCHITECTURE.md): packages, request flows, runtime decisions, API endpoints.
- [Data model](docs/DATA_MODEL.md): content shapes, IDs, versioning, database models.
- [Assessment engine](docs/ASSESSMENT_ENGINE.md): how answers and code are graded and scored.
- [Content authoring](docs/CONTENT_AUTHORING.md): how to write lessons, exercises, and questions.
- [Practice environments](docs/PRACTICE_ENVIRONMENTS.md): the planned practice applications.
- [Security](docs/SECURITY.md): trust boundary, sandbox, what it does and does not protect.
- [Testing strategy](docs/TESTING_STRATEGY.md): test layers, tools, CI, debugging e2e.
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md): milestones and their status.
- [Implementation status](docs/IMPLEMENTATION_STATUS.md): what is verified, and the evidence.
- [CLAUDE.md](CLAUDE.md): permanent working rules for Claude Code sessions in this repository.

The original design and implementation plans are in `docs/superpowers/`.
