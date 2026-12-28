# Assessment engine

Last updated: 2026-12-27 (Milestone 1 code on `main` at `4752e96`). This document describes how the academy
turns a learner's answer or code into feedback, a score and a recommendation. Code:
`packages/evaluation/src` (grading), `packages/curriculum/src/public.ts` (variants),
`apps/api/src/grading` and `apps/api/src/routes/grading.ts` (orchestration),
`apps/api/src/solution-policy.ts`, `apps/api/src/progression/mastery.ts` (mastery).

Related: [ARCHITECTURE.md](ARCHITECTURE.md), [DATA_MODEL.md](DATA_MODEL.md),
[SECURITY.md](SECURITY.md), [CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).

## Principles

- **Deterministic evidence only.** A requirement is marked met only when the engine observed it: a
  program printed the expected lines, a learner chose the right option. There is no AI and no
  guessing.
- **Say what was not judged.** Every result has a `limitations` list. Anything the engine could not
  evaluate is reported there (or as `not-evaluated`), never silently scored.
- **Advisory is separate from scored.** The result shape has `findings` with an `advisory` flag for
  heuristics that must never reduce a score. In M1 the list is always empty (no style rules exist
  yet).
- **Feedback is for beginners.** Messages are plain English, second person, and supportive ("Not
  yet", never "Wrong!").

## The `EvaluationResult` contract

`EvaluationResultSchema` in `packages/shared/src/evaluation.ts`. Every graded exercise returns one,
and it is stored whole (as JSON) on the `Submission` row.

| Field                    | Meaning                                                                                                                                                                                                          |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`                 | `passed`, `failed` or `error` (`error` only when the sandbox itself failed: `internal-error`)                                                                                                                    |
| `score`                  | `percent` (whole number 0 to 100) and `breakdown[{ category, earned, possible }]`. Categories: `correctness`, `coverage`, `reliability`, `robustness`, `quality`, `defect-detection`; M1 uses only `correctness` |
| `requirements[]`         | One per acceptance criterion: `criterionId`, `text`, `status` (`met`, `not-met`, `not-evaluated`), `message`, optional `expected` and `actual`                                                                   |
| `errors[]`               | Sandbox problems, explained: `kind`, `message`, `explanation`, optional `line`                                                                                                                                   |
| `logs[]`                 | What the program printed: `stream` (`stdout` or `stderr`), `text`, `truncated`                                                                                                                                   |
| `findings[]`             | Rule findings: `ruleId`, `category`, `severity`, `advisory`, `message`, optional `line`. Empty in M1                                                                                                             |
| `defects?`, `artifacts?` | Reserved for M5 and M4. Never present in M1                                                                                                                                                                      |
| `recommendations[]`      | `kind` (`lesson`, `exercise`, `module`, `reference`), `id`, `title`, `reason`, optional `lessonId`                                                                                                               |
| `limitations[]`          | What this evaluation could not judge                                                                                                                                                                             |

Learner-facing strings in a result are plain text, except a few that are written with Markdown
`code spans` (backticks) around exact text, commands and file names: `requirements[].text` and
`message`, `errors[].explanation`, `recommendations[].reason`, and an assessment item's `title` and
`feedback`. The web app shows only the code spans (as code) and treats every other character as plain
text, because some of these strings contain what the learner's program printed or what the learner
typed. Do not rely on other Markdown (emphasis, links, lists) in those fields. `expected`, `actual`,
`errors[].message`, `logs[].text` and `limitations[]` are plain text, shown as written. The comment on
`RequirementResultSchema` in `packages/shared/src/evaluation.ts` lists the fields.

## Code exercises (`js-code`)

`evaluateCodeSubmission` runs the learner's code once in the sandbox and checks what it printed.

### What is checked

1. The sandbox returns a `SandboxOutcome` (`ok`, `runtime-error`, `syntax-error`, `timeout`,
   `memory-limit`, `output-limit` or `internal-error`) with the logs in order.
2. Only the **stdout** stream is graded: `console.log`, `console.info` and `console.debug`. Text sent
   to `console.error` and `console.warn` (stderr) is shown but never graded.
3. Printed text becomes lines: each log is split on `\n`, each line has its trailing whitespace
   removed, and blank lines at the very end are dropped. Leading spaces matter.
4. Each acceptance criterion is checked by the grader cases that point to it (`criterionId`). A
   criterion is `met` when all of its cases pass. If a program did not run to completion
   (`syntax-error`, `timeout`, `memory-limit`, `output-limit`, `internal-error`), every requirement is
   `not-evaluated` with the message "Your program did not finish running, so this could not be
   checked. Fix the error shown above first." A `runtime-error` still has its printed lines checked
   (the program ran, then stopped), but the exercise cannot pass.

### Case kinds

M1 has one case kind, `stdout`. `expression` (call the learner's function and compare) and `script`
(assertion script) arrive in M2.

| `match`          | Passes when                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `exact`          | The printed lines equal `expectedLines`: same lines, same order, same count                              |
| `includes-lines` | Every expected line appears among the printed lines, in that order (other lines may appear between them) |

`ignoreCase: true` compares lower-cased text. Without it, capital letters matter.

### Messages the learner sees

| Situation                           | Message                                                                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing printed                     | "Your program didn't print anything. Use console.log(...) to print a line."                                                                             |
| `exact`, a line is different        | "Line N is different. Expected `…` but your program printed `…`." plus "Check capital letters." or "Check the spaces." when that is the only difference |
| `exact`, too few lines              | "Your program printed N lines, but M were expected. The first missing line is: `…`."                                                                    |
| `exact`, too many lines             | "Your program printed extra lines after the expected output, starting with `…`."                                                                        |
| `includes-lines`, a line is missing | "Expected to see the line `…` (in this order), but it was not printed."                                                                                 |
| Met                                 | "The output matches exactly." / "All expected lines were printed." (a requirement with no cases shows "Done.")                                          |

Each requirement carries `expected` and `actual` (the lines joined with newlines) so the UI can show
them side by side.

### Status and score

- `score.percent` = met requirements divided by all requirements, rounded to a whole number
  (category `correctness`).
- `status` is `error` for `internal-error`; `passed` when the outcome is `ok` and every requirement is
  met; otherwise `failed`.
- `limitations` always contains: "This exercise checks what your program prints. It does not judge
  code style yet."

### Error explanations

`explainSandboxOutcome` turns an outcome into beginner explanations (`errors[]`). Syntax and runtime
errors keep their error name, message and line number, and are matched against a rule table:

| Error name       | Message pattern                             | Explanation given                                                                                                                         |
| ---------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `ReferenceError` | `x is not defined`                          | Unknown name; if you meant text, use quotes; check spelling and capitals                                                                  |
| `SyntaxError`    | `missing ) after argument list`             | An unclosed `(`, or a missing quote or comma                                                                                              |
| `SyntaxError`    | `Unexpected end of input`                   | Something was left open: `(`, `{`, `[` or a quote                                                                                         |
| `SyntaxError`    | `Invalid or unexpected token`               | A quote opened but not closed, or "curly" quotes copied from a document                                                                   |
| `SyntaxError`    | `Unexpected token '…'`                      | JavaScript found a symbol where it did not expect one: usually an extra or misplaced bracket; check that every `(` and `{` is closed once |
| `SyntaxError`    | `Unexpected identifier`, `string`, `number` | Two values next to each other: a missing comma, `+` or quote                                                                              |
| `TypeError`      | `x is not a function`                       | Something was run as a function that is not one; check spelling                                                                           |
| `EvalError`      | `Code generation from strings`              | `eval` and `new Function` are switched off in the sandbox                                                                                 |
| anything else    | (none)                                      | A generic explanation naming the error and pointing at the line number                                                                    |

Other outcomes: `timeout` ("Your program ran for more than 3 seconds and was stopped", usually an
endless loop or a timer that is never cleared), `memory-limit`, `output-limit` (usually a
`console.log` inside an endless loop) and `internal-error` ("This problem was not caused by your
code. Try again; if it keeps happening, restart the academy"). The "3 seconds" text is a fixed
default in `explainSandboxOutcome`; the API does not pass a different limit.

## Quiz questions and quiz exercises

A quiz exercise lists question ids and a `passPercent`. Each question is graded by `gradeQuestion`
against its private answer key for the chosen variant.

| Kind              | Learner gives                   | Correct when                                                                                                                                      |
| ----------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `single`, `multi` | A set of option ids             | The chosen set equals the correct set exactly (order does not matter; one wrong or missing option makes it incorrect)                             |
| `fill-in`         | One text                        | After trimming, collapsing runs of whitespace to one space and lower-casing, it equals one of the accepted answers (also normalised the same way) |
| `predict-output`  | One text (what will be printed) | After the strict normalisation below, it equals one of the accepted answers (also normalised)                                                     |

Strict normalisation for `predict-output`: line endings become `\n`; on every line, leading and
trailing spaces are removed and runs of spaces or tabs become one space; blank space at the start and
end of the whole text is removed. It is **case-sensitive**, because capital letters change what a
program prints.

An empty answer (no value, or only spaces) is incorrect with the feedback "You didn't answer this
question."

Feedback and explanation:

- Correct: "Correct." plus the question's general explanation.
- Incorrect choice question: "Not yet." followed by one sentence per wrong choice ("You chose "…": …")
  and per missed correct option ("You missed "…": …"), taken from the key's per-option explanations,
  plus the general explanation.
- Incorrect text question: `Not yet. You answered "…".` plus the general explanation.

For a quiz **exercise**, each question is one requirement (`criterionId` is the question id). The
result shows `expected` (the correct answer as option text or the first accepted text) and `actual`
(what the learner gave). `score.percent` is the share of questions correct, rounded to a whole number,
and `status` is `passed` when the exact fraction reaches the quiz's `passPercent`
(`100 x correct >= passPercent x questions`), so the rounding in `score.percent` never decides it:
6 of 7 correct is shown as 86 percent but does not pass a mark of 86. `limitations` is empty for
quizzes.

### Variants

A question has one or more authored variants (different wording, code or options for the same idea).

- **Lesson quizzes:** the variant shown is `attempts % variantCount`, where `attempts` is the number
  of graded attempts so far on that quiz exercise, so a retake rotates through variants. The browser
  sends the `variantIndex` it displayed with each answer, and the server grades that variant. An
  index that does not exist is rejected with `400 INVALID_ANSWER`.
- **Assessments:** the server picks the variant (below) and ignores any variant index the client
  sends.

### Variant seeding

When an assessment attempt starts, the server picks `seed = floor(random() * 2^31)` and stores it on
the attempt. The variant of each question is deterministic from the seed:

```
hash = 0x811c9dc5                         # FNV-1a, 32-bit
for each character c of "<seed>:<questionId>":
    hash = hash XOR charCode(c)
    hash = (hash * 0x01000193) mod 2^32   # Math.imul(...) >>> 0
variantIndex = hash mod variantCount
```

(`pickVariant` in `packages/curriculum/src/public.ts`.) The same seed always gives the same variants,
so the questions shown at the start are the questions graded at the end, and a stored attempt can be
explained later. A new attempt gets a new seed.

## Assessments

An assessment belongs to a module and lists `questionIds` and `exerciseIds` (only `js-code`
exercises). Every listed item is used. The `getting-started` assessment has 6 questions and 1 code
task and a pass mark of 70 percent.

### Scoring

| Item type | Points                                                 | Partial credit                                                                               |
| --------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Question  | 1 point if correct, otherwise 0                        | None                                                                                         |
| Code task | Up to 2 points: `round(2 x requirement percent) / 100` | Yes: the share of the task's requirements met, for example 1 of 2 requirements gives 1 point |

`scorePercent` = `round(100 x points earned / points possible)`. The attempt `passed` when
`scorePercent >= passPercent`. For the `getting-started` assessment, points possible is 6 + 2 = 8.

A question the learner left unanswered scores 0 with the feedback "You didn't answer this question."
A code task with no code runs as empty code, which prints nothing and so does not pass.
A code task counts as `correct` (and as "Passed.") only when its result `status` is `passed`;
otherwise its feedback is "Not yet. See the requirement details below." and its explanation lists
each requirement with its message.

Every item in the result has `title`, `correct`, `earned`, `possible`, `feedback`, `explanation`
(for questions, the general explanation plus the correct answer) and `competencyIds`; code tasks also
carry their full `EvaluationResult`. The `explanation` is Markdown. A one-line correct answer ends
the sentence ("Correct answer: node report.js."). A correct answer that spans lines (a predicted
output) is put in a fenced code block after "Correct answer:", so each line shows on its own line
(`explanationWithAnswer` in `apps/api/src/grading/assessments.ts`). Results stored before this
change keep the old one-line text.

### Attempts

- An assessment can be retaken without limit; each start creates a new `AssessmentAttempt` with a new
  seed.
- A submitted attempt is final (`409 ALREADY_SUBMITTED` on a second submit).
- The academy keeps history: every submitted attempt stays, the best percent and the passed flag are
  derived from them.
- Assessment-only exercises cannot be used through the lesson exercise endpoints; they are graded
  only inside an attempt.

### Recommendations from an assessment

For each missed item (incorrect question or code task not passed), in item order, the engine finds the
first lesson in learning-path order that teaches any of the item's competencies. Each lesson is
recommended once, with the reason `Review this lesson: you missed "<item title>".`, and at most 5
recommendations are returned.

## Solution policy

`solutionAvailability` (`apps/api/src/solution-policy.ts`) decides, from the exercise's recorded
state, whether the reference solution may be shown. It applies to code exercises **and quiz
exercises**, and uses the same endpoint (`GET /api/exercises/:id/solution`), the same labels in the UI
and the same rules. Hints work the same way for both kinds.

| Order | Condition                                       | Result                                                                |
| ----- | ----------------------------------------------- | --------------------------------------------------------------------- |
| 1     | The exercise is passed                          | Available, no confirmation                                            |
| 2     | 3 or more graded attempts (`SOLUTION_ATTEMPTS`) | Available, confirmation required                                      |
| 3     | Every hint has been revealed                    | Available, confirmation required                                      |
| 4     | Otherwise                                       | Locked, with a reason that shows progress ("2/3 so far", "1/3 hints") |

- Locked: `403 SOLUTION_LOCKED` with the reason as the message.
- Confirmation required: `409 CONFIRMATION_REQUIRED` unless the request has `?confirm=true`. The UI
  shows the reason ("one more try often teaches more") in a confirmation dialog whose button says
  "Show solution".
- When the solution is served for the first time, `solutionViewedAt` is recorded.
- Hints are served one at a time (`POST /api/exercises/:id/hints/next`); each reveal is recorded in
  `hintsRevealed`. After the last hint the call returns `409 NO_MORE_HINTS`.
- The solution has `code` (code exercises only), `explanation`, `alternatives` (other valid
  approaches) and `commonMistakes`.

## Mastery

Competency levels, weak areas and recommendations are derived from the evidence above; the rules are
in [DATA_MODEL.md](DATA_MODEL.md#derived-data). In short: a competency reaches `practicing` when one
related exercise is passed, `proficient` when every exercise in its completed lessons is passed, and
`mastered` only when, in addition, a module assessment covering it has been passed (at least
`passPercent`). Failing an assessment never removes progress; it adds weak areas and recommendations.

## What is not evaluated yet

| Not evaluated                                                                                                | Arrives |
| ------------------------------------------------------------------------------------------------------------ | ------- |
| Code quality and style (AST rules; required constructs like "uses a `for...of` loop"; advisory style rules)  | M2      |
| Calling the learner's functions and comparing results (`expression`), assertion scripts (`script`)           | M2      |
| Error-explanation table beyond the rules listed above                                                        | M2      |
| Running Playwright tests, artifacts (screenshots, traces), reliability and robustness runs                   | M4, M5  |
| Defect detection, Playwright-specific rules (`waitForTimeout`, brittle selectors, `test.only`, shared state) | M5      |
| TypeScript exercises (transpile and type-check)                                                              | M6      |
| Subjective work (framework design, capstone): rubric self-assessment                                         | M7      |

Until then an exercise that only checks printed output says so in its `limitations`.
