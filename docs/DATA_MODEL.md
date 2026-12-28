# Data model

Last updated: 2026-12-27 (Milestone 1 code on `main` at `4752e96`). This document describes the content
shapes, the identifiers, the database, and the values the app derives from them. Sources of truth:
`packages/shared/src/*.ts` (public contracts), `packages/curriculum/src/schema.ts` (authoring
shapes), `apps/api/prisma/schema.prisma` (database) and `apps/api/src/progression/*` (derived data).

Related: [ARCHITECTURE.md](ARCHITECTURE.md), [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md),
[CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).

## Identifiers

- Every id is lowercase kebab-case: `^[a-z0-9]+(?:-[a-z0-9]+)*$` (`IdSchema` in
  `packages/shared/src/ids.ts`). A bad id fails validation with the message "IDs must be lowercase
  kebab-case, for example "js-first-program-01".".
- An id is unique within its type (phase, competency, module, lesson, exercise, question,
  assessment, reference page slug, grader, answer key; acceptance criteria are unique within their
  exercise, grader cases within their grader, options within their question variant).
- **Ids are immutable.** Never rename or reuse an id after release. The database stores content ids
  as plain text with no foreign keys, so a renamed id would orphan the learner's progress. Display
  order is a separate `order` field, so reordering content never breaks progress.
- Exercises and questions carry an integer `version` (at least 1). A submission records the
  `exerciseVersion` it was graded against. Raise the version when the meaning of an exercise or
  question changes in a way that makes older results misleading.
- Exercise ids are the ids shown to learners and, later, addressed by the CLI (for example
  `js-first-program-01`).

## Content entities

Content has three shapes. The split is what keeps answers out of the browser.

| Shape         | Lives in                                                                                     | Contains                                                                                                                 | Who sees it                                              |
| ------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| **Authoring** | `packages/curriculum/content/**`, schemas in `packages/curriculum/src/schema.ts`             | Everything an author writes: lesson file references, exercise hints and reference solutions, all question variants       | The server and the validator                             |
| **Public**    | `packages/shared/src/content.ts`                                                             | What the browser may see: lessons with steps, exercises without hint text or solution, questions resolved to one variant | The browser, through the API                             |
| **Private**   | `packages/shared/src/grading.ts` (types), `packages/curriculum/content/**/grading.ts` (data) | Code graders and question answer keys                                                                                    | Only the evaluation code on the server; never serialised |

Hints and the reference solution are authoring data that the API reveals on request only: hints one
at a time through `POST /api/exercises/:id/hints/next`, the solution through
`GET /api/exercises/:id/solution` when the policy allows it.

### Authoring shapes (`ContentSource` and `GradingSource`)

| Entity                    | Fields                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Phase`                   | `id`, `order`, `title`, `summary`                                                                                                                                                                                                                                                                                           |
| `Competency`              | `id`, `title`, `description`, `phaseId`                                                                                                                                                                                                                                                                                     |
| `ModuleDefinition`        | `id`, `phaseId`, `order`, `title`, `summary`, `objectives[]`, `competencyIds[]`, `prerequisiteModuleIds[]`, `estimatedMinutes`, `sourceDir` (absolute directory, from `import.meta.dirname`), `lessons[]`, `assessment` (or `null`)                                                                                         |
| `LessonDefinition`        | `id`, `order`, `title`, `summary`, `objectives[]`, `estimatedMinutes`, `competencyIds[]`, `file` (Markdown path relative to the module's `sourceDir`)                                                                                                                                                                       |
| `AssessmentDefinition`    | `id`, `title`, `passPercent` (1 to 100), `questionIds[]`, `exerciseIds[]`                                                                                                                                                                                                                                                   |
| `ExerciseDefinition`      | Common: `id`, `version`, `title`, `prompt` (Markdown), `difficulty` (1 to 5), `competencyIds[]`, `acceptanceCriteria[{ id, text }]`, `hints[]` (ordered, gentlest first), `referenceSolution`. Kind `js-code` adds `starterCode`; its solution needs `code`. Kind `quiz` adds `questionIds[]` and `passPercent` (1 to 100). |
| `ReferenceSolution`       | `code` (required for `js-code`), `explanation`, `alternatives`, `commonMistakes`                                                                                                                                                                                                                                            |
| `QuestionDefinition`      | `id`, `version`, `kind` (`single`, `multi`, `fill-in`, `predict-output`), `competencyIds[]`, `variants[{ prompt, code?, options?[{ id, text }] }]` (at least one variant)                                                                                                                                                   |
| `ReferencePageDefinition` | `slug`, `title`, `summary`, `sourceDir`, `file`                                                                                                                                                                                                                                                                             |
| `CodeGrader` (private)    | `exerciseId`, `cases[]`. Each case is a `StdoutCase`: `id`, `criterionId`, `kind: "stdout"`, `description`, `expectedLines[]`, `match` (`exact` or `includes-lines`), optional `ignoreCase`                                                                                                                                 |
| `QuestionKey` (private)   | `questionId`, `variants[]` parallel to the question's variants: `correct[]` (option ids for choice questions, accepted answers for fill-in and predict-output), `optionExplanations` (option id to text; required for every option of a choice question), `explanation`                                                     |

Lesson step kinds are `learn`, `observe`, `guided`, `challenge`, `review`, `apply`. A lesson is built
from Markdown (each step starts with a heading such as `## Learn: Title`; the parser maps the labels
Learn, Observe, Guided practice, Challenge, Review and Apply to these kinds) into steps of blocks: `markdown`, `callout` (`tip`, `warning`,
`note`), `example` (JavaScript, runnable or not), `diagram`, `widget`, `exercise`. The Markdown syntax is
documented in [CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).

Not built yet (spec entities for later milestones): `PracticeEnvironment`, `EvaluationRule`, the
`ts-code`, `playwright` and `design` exercise kinds, the `expression` and `script` grader cases.

### Public shapes

| Shape            | Differences from the authoring shape                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ModuleSummary`  | `lessonIds[]` (sorted by lesson order) and `assessmentId` instead of nested lessons and assessment                                                       |
| `Lesson`         | Adds `moduleId` and parsed `steps[{ kind, title, blocks[] }]`; no `file`                                                                                 |
| `PublicExercise` | `hintCount` instead of `hints`; no `referenceSolution`; `js-code` keeps `starterCode` and `language: "js"`; `quiz` keeps `questionIds` and `passPercent` |
| `PublicQuestion` | One resolved variant: `id`, `kind`, `variantIndex`, `prompt`, `code?`, `options?`, `competencyIds`. No answers                                           |
| `ReferencePage`  | `slug`, `title`, `summary`, `markdown`                                                                                                                   |

### Content version

`Curriculum.version` is the first 12 hex characters of a SHA-256 over the JSON of all assembled
content (phases, competencies, modules without `sourceDir`, lessons with parsed steps, exercises,
questions, reference pages, graders and answer keys). Any content change, including a grader, changes
it. It is returned by `GET /api/health` and `GET /api/curriculum` and printed by
`npm run content:check`. Lesson and reference Markdown line endings are normalised first, so a
Windows checkout gets the same version.

### How content loads

`loadCurriculum(source, grading)` = zod-parse both sources, read and parse every lesson and
reference file, validate cross references (rule list in [CONTENT_AUTHORING.md](CONTENT_AUTHORING.md)),
then build lookups (by id) and sort phases, modules and lessons by `order`. Any problem throws a
`CurriculumError` listing every message. `lessonIdByExerciseId` maps each embedded exercise to the
first lesson that embeds it; exercises missing from it are assessment-only.

## Database (Prisma and SQLite)

File: `data/academy.db` (or `<ACADEMY_DATA_DIR>/academy.db`), created and migrated at start. Schema:
`apps/api/prisma/schema.prisma`. One migration is committed: `20261225142527_init`. The generated
client is `apps/api/src/generated/prisma` (gitignored; made by `npm install`). Statuses are stored as
text and checked by the app (zod), not by the database.

| Model               | Key               | Fields and meaning                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Learner`           | `id` (always `1`) | `name` (default `Learner`), `createdAt`. One row per installation, created on first use. The theme is not stored here (it lives in the browser).                                                                                                                                                                                                       |
| `LessonProgress`    | `lessonId`        | `status` (`not-started`, `in-progress`, `completed`), `lastStepIndex` (zero-based step the learner reached), `timeSpentSec` (sum of heartbeat deltas), `startedAt`, `completedAt`, `updatedAt`. A completed lesson is never downgraded; `completedAt` is set once.                                                                                     |
| `ExerciseProgress`  | `exerciseId`      | `status` (`not-started`, `attempted`, `passed`; once passed it stays passed), `attempts` (graded submissions, passes included), `failedAttempts` (graded submissions that did not pass), `hintsRevealed` (count), `bestScore` (highest percent, or null), `draftCode`, `solutionViewedAt` (first time the solution was served), `updatedAt`.           |
| `Submission`        | `id` (cuid)       | One row per graded attempt: `exerciseId`, `exerciseVersion`, `source` (`editor` or `quiz` today; `cli` is reserved for M4), `payload` (JSON of the request), `status` (`passed`, `failed`, `error`), `scorePercent`, `result` (JSON `EvaluationResult`), `createdAt`. Indexes on `(exerciseId, createdAt)` and `createdAt`.                            |
| `AssessmentAttempt` | `id` (cuid)       | `assessmentId`, `seed` (integer below 2^31, picked by the server), `startedAt`, `submittedAt` (null until submitted), `scorePercent`, `passed`, `answers` (JSON of the submitted request), `result` (JSON `AssessmentResultResponse`). Index on `(assessmentId, startedAt)`. Started-but-never-submitted attempts stay in the table with null results. |

Notes:

- A submission and its result are one row (they are 1:1).
- `POST /api/learner/reset` deletes every row of `LessonProgress`, `ExerciseProgress`, `Submission` and
  `AssessmentAttempt` in one transaction and keeps the `Learner` row.
- Drafts are saved on `PUT /api/exercises/:id/draft` and also by every graded code submission.
- Time spent counts only meaningful time: the browser sends a heartbeat every 30 seconds while the
  lesson tab is visible and focused (plus the remainder when leaving), and the API accepts at most
  60 seconds per call.
- To back up or reset by hand, stop the academy and copy or delete the `data/` folder
  ([LEARNER_GUIDE.md](LEARNER_GUIDE.md)).

## Derived data

Nothing below is stored. It is computed on each `GET /api/dashboard` (and `GET /api/curriculum` for
module status) from the tables above and the loaded content, so it cannot drift. The code is in
`apps/api/src/progression/` (`facts.ts` reads the tables, `mastery.ts` applies the rules) and is unit
tested in `apps/api/test/mastery.test.ts`.

### Module and overall status

- Module status: `completed` when every lesson is completed, `in-progress` when any lesson has
  started, else `not-started`.
- Dashboard overall percent: completed lessons divided by all lessons, rounded.
- Unmet prerequisites: prerequisite modules whose lessons are not all completed. Nothing is locked;
  the UI shows a "recommended first" note.

### Competency levels

Terms: a competency's _related lessons_ are the lessons that list it in `competencyIds`; its _related
exercises_ are the exercises embedded in lessons that list it. _Covered_ means an assessment whose
module lists the competency has been passed.

| Level         | Rule (first match from the top)                                                                                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mastered`    | Proficient **and** covered                                                                                                                                                                    |
| `proficient`  | At least one related lesson is completed, every related exercise inside the completed related lessons is passed, and (if the competency has related exercises) at least one of them is passed |
| `practicing`  | At least one related exercise is passed                                                                                                                                                       |
| `introduced`  | At least one related lesson is started (in progress or completed)                                                                                                                             |
| `not-started` | Otherwise                                                                                                                                                                                     |

### Weak areas

A competency is weak when either:

1. its related exercises that are not passed have, in total, at least 2 failed graded attempts
   (`ExerciseProgress.failedAttempts`); or
2. the most recent submitted attempt of an assessment was not passed and missed a question or code
   task tagged with the competency.

### Continue learning

The in-progress lesson with the latest `updatedAt`; otherwise the first lesson, in learning-path
order, that is not completed; otherwise none.

### Recommendations

Built in this order, skipping duplicates, then cut to the first 5:

1. For each embedded exercise that has been attempted but not passed: review its lesson, and one
   other unpassed exercise that shares a competency ("extra practice").
2. For each weak area: the first not-completed related lesson (or the first related lesson).
3. Unmet prerequisite modules of the continue-learning lesson's module.
4. The continue-learning lesson ("Next on your learning path").
5. Modules whose lessons are all completed but whose assessment is not yet passed.

After a failed exercise attempt the submission response also carries one recommendation: review the
lesson that contains the exercise. A submitted assessment recommends up to 5 lessons for missed items
(see [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md)).

## Status values

| Name             | Values                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| Lesson status    | `not-started`, `in-progress`, `completed`                                                          |
| Exercise status  | `not-started`, `attempted`, `passed`                                                               |
| Result status    | `passed`, `failed`, `error`                                                                        |
| Competency level | `not-started`, `introduced`, `practicing`, `proficient`, `mastered`                                |
| Sandbox outcome  | `ok`, `runtime-error`, `syntax-error`, `timeout`, `memory-limit`, `output-limit`, `internal-error` |
