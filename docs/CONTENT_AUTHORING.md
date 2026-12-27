# Content authoring

How to add and change lessons, exercises, questions, and reference pages. Read this before you
write any content. The rules here are checked by `npm run content:check`, and the standards at the
end are checked by a human with the `review-educational-content` skill.

## File layout

All content lives in `packages/curriculum/content/`. Structure is typed data in `.ts` files.
Prose is Markdown. Answer keys and graders are kept in separate files so they can never be sent to
the browser.

```
packages/curriculum/content/
  index.ts                       PUBLIC content: registers phases, competencies, modules,
                                 exercises, questions, reference pages
  grading.ts                     PRIVATE: registers graders and answer keys
  reference/
    index.ts                     reference page list
    terminal-and-node.md, glossary.md
  phases/
    01-foundations/
      phase.ts                   the Phase
      competencies.ts            the Competency list for the phase
      modules/
        01-getting-started/
          module.ts              the module, its lesson list, and its assessment
          lessons/01-welcome.md  one Markdown file per lesson (steps)
          exercises.ts           every exercise of the module (quizzes and js-code)
          questions.ts           every quiz question (public prompts and options)
          grading.ts             PRIVATE: graders for js-code exercises, answer keys for questions
```

Two rules follow from this layout:

- `content/index.ts` is **public**: it holds what a learner may eventually see. The API decides when
  (hints one at a time, the solution only when the unlock rule allows it).
- `content/grading.ts` is **private**: graders and answer keys. Only the server loads it, and the
  browser app must never import it.

## Identifiers

- Every ID is lowercase kebab-case: `^[a-z0-9]+(?:-[a-z0-9]+)*$`, for example `js-first-program-02`.
- An ID is unique within its type and is **never renamed or reused** after release. Progress is
  stored against IDs. Reordering uses the separate `order` number, so it never breaks progress.
- Exercises and questions have an integer `version`, starting at 1. Submissions record the version
  they were graded against. Increase it when you change what the item asks for or how it is graded.
- Naming used so far: `js-<topic>-NN` for code exercises, `quiz-<lesson>-<role>` for quizzes,
  `q-<topic>` for questions, `q-assess-<topic>` for questions used only in an assessment.

## Schema reference

Schemas are zod objects. Public shapes are in `packages/shared/src/content.ts` and
`grading.ts`. Authoring shapes are in `packages/curriculum/src/schema.ts`. Every field below is
required unless marked optional. `Text` means a non-empty string.

### Phase and competency (`phase.ts`, `competencies.ts`)

| Type       | Fields                                                      |
| ---------- | ----------------------------------------------------------- |
| Phase      | `id`, `order` (positive integer), `title`, `summary`        |
| Competency | `id`, `title`, `description`, `phaseId` (an existing phase) |

### Module (`module.ts`, type `ModuleDefinition`)

| Field                    | Meaning                                                            |
| ------------------------ | ------------------------------------------------------------------ |
| `id`, `phaseId`, `order` | Identity, owning phase, and order within the phase                 |
| `title`, `summary`       | Shown on the Curriculum page                                       |
| `objectives`             | At least one learning objective (a sentence each)                  |
| `competencyIds`          | At least one existing competency                                   |
| `prerequisiteModuleIds`  | Module IDs recommended first (may be empty). Never forms a cycle   |
| `estimatedMinutes`       | Positive integer                                                   |
| `sourceDir`              | Always `import.meta.dirname`; where the lesson files are read from |
| `lessons`                | At least one lesson definition (below)                             |
| `assessment`             | An assessment definition (below), or `null`                        |

Lesson definition: `id`, `order` (unique within the module), `title`, `summary`, `objectives` (at
least one), `estimatedMinutes`, `competencyIds` (at least one), `file` (Markdown path relative to
`sourceDir`, for example `lessons/01-welcome.md`).

Assessment definition: `id`, `title`, `passPercent` (1 to 100), `questionIds` (existing questions),
`exerciseIds` (existing `js-code` exercises; one that no lesson embeds is "assessment-only", and the
lesson exercise endpoints do not serve it).

### Exercises (`exercises.ts`, type `ExerciseDefinition`)

Common fields: `id`, `version`, `title`, `prompt` (Markdown), `difficulty` (1 to 5),
`competencyIds` (at least one), `acceptanceCriteria` (at least one of `{ id, text }`), `hints`
(ordered, gentlest first, at least one).

`kind: 'js-code'` adds:

- `starterCode`: what the editor contains first. It must **fail** the grader.
- `referenceSolution`: `{ code, explanation, alternatives, commonMistakes }`, all non-empty. The code
  must **pass** the grader.

`kind: 'quiz'` adds:

- `questionIds`: at least one existing question, in display order.
- `passPercent`: the share of questions that must be correct (1 to 100).
- `referenceSolution`: `{ explanation, alternatives, commonMistakes }`. `code` is optional.

An acceptance criterion `id` is unique within its exercise. For a quiz, the single criterion is
conventionally `score`.

### Questions (`questions.ts`, type `QuestionDefinition`)

`id`, `version`, `kind`, `competencyIds` (at least one), and `variants` (at least one).

| `kind`           | Learner action             | Variant needs                              |
| ---------------- | -------------------------- | ------------------------------------------ |
| `single`         | Pick one option            | `options` (2 or more); exactly one correct |
| `multi`          | Pick every correct option  | `options` (2 or more)                      |
| `fill-in`        | Type a short answer        | no options                                 |
| `predict-output` | Type what code would print | `code` snippet; no options                 |

A variant is `{ prompt, code?, options?: [{ id, text }] }`. Option IDs are kebab-case and unique
within a variant (`a`, `b`, `c`, `d` so far). Text in prompts and options is Markdown.

Several variants let one question vary by attempt. Quizzes in lessons rotate variants by the number
of attempts. Assessments choose one per question from the attempt's seed. Every variant needs its own
answer-key entry.

### Graders and answer keys (`grading.ts`, private)

Grader for a `js-code` exercise: `{ exerciseId, cases: [...] }` with at least one case. Only
`stdout` cases exist in M1:

| Field           | Meaning                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `id`            | Case ID, unique within the grader                                                                        |
| `criterionId`   | The acceptance criterion this case proves                                                                |
| `kind`          | `'stdout'`                                                                                               |
| `description`   | What the case checks                                                                                     |
| `expectedLines` | Lines the program should print with `console.log`                                                        |
| `match`         | `'exact'`: printed lines equal `expectedLines`. `'includes-lines'`: each expected line appears, in order |
| `ignoreCase`    | Optional; compare ignoring capital letters                                                               |

Answer key for a question: `{ questionId, variants: [...] }` with one entry per question variant:

- `correct`: option IDs for `single`/`multi`; accepted answers for `fill-in`/`predict-output`.
- `optionExplanations`: why each option is right or wrong. Required for `single` and `multi`, for every option.
- `explanation`: the general explanation shown after grading.

### Reference page (`reference/index.ts`)

`{ slug, title, summary, sourceDir, file }`. The slug is kebab-case and is the URL: `/reference/<slug>`.
The page body is plain Markdown. The glossary uses `## A` letter headings with `### Term` entries.

## Lesson Markdown

A lesson file is a list of steps. Each step starts with a level-2 heading, a step label, a colon,
and a title:

```
## Learn: What a program is
```

The labels are `Learn`, `Observe`, `Guided practice`, `Challenge`, `Review`, and `Apply`. Use
`###` for headings inside a step. Never use a `# ` heading: the lesson title comes from `module.ts`.
Nothing may appear before the first step heading.

Academy blocks are fenced code blocks with a special label:

| Fence              | Body                     | Shown as                                               |
| ------------------ | ------------------------ | ------------------------------------------------------ |
| ` ```js runnable ` | JavaScript               | Code with a "Run example" button (runs in the sandbox) |
| ` ```js example `  | JavaScript               | Code to read, no Run button                            |
| ` ```callout tip ` | Markdown                 | A highlighted note. Tones: `tip`, `warning`, `note`    |
| ` ```diagram `     | One line: a diagram name | A diagram. Known: `folder-tree`                        |
| ` ```widget `      | One line: a widget name  | An interactive demo. Known: `terminal-sim`             |
| ` ```exercise `    | One line: an exercise id | The exercise (editor or quiz) inside the step          |

Any other fence (for example ` ```text `, ` ```sh `) is ordinary code shown as written. To show
one of the academy fences literally inside another academy block, make the outer fence longer
(four backticks, or tildes).

Diagram and widget names come from `packages/shared/src/registry.ts`, and each needs a matching
React component in the academy app. Adding one is a code change, not only a content change.

## Validator rules

`npm run content:check` loads the content (any failure stops the run), validates it, then executes
it. Each problem is printed as a plain sentence naming the item. The rule families:

**Shape (zod).** Messages start with `content.` or `grading.` and a path such as
`content.modules.0.lessons.1.title`. Wrong types, missing fields, empty text, bad IDs, numbers out
of range, empty required lists.

**Lesson files.** Messages are prefixed `Lesson "<id>" (<file>): Line N: ...`, so you can find the
spot. The file cannot be read; content before the first step heading; a heading that does
not start with a known label and a colon; a `# ` heading; an unclosed fence; an empty step, empty
callout, or empty example; an unknown callout tone; an unknown diagram or widget name; an exercise
fence without an ID; a nested fence that would end its block early (the message says how many
backticks to use).

**Lesson schema check.** After parsing, the finished lesson is checked once more against the same
schema the browser uses, and any mismatch is reported as
`Lesson "<id>" (<file>): <path>: <message>`, for example `steps[2].blocks[0].code: ...`. This stops a
lesson that the parser accepted but the browser would reject.

**Reference pages.** A page whose Markdown file cannot be read:
`Reference page "<slug>": cannot read <file>.`

**Uniqueness.** A repeated ID among phases, competencies, modules, lessons, exercises, questions,
assessments, reference slugs, graders, and answer keys; a repeated option ID; a repeated acceptance
criterion; a repeated question or exercise inside one quiz or assessment; a repeated grader case ID;
two lessons in a module with the same `order`.

**References.** An unknown phase, competency, prerequisite module, question, or exercise; a lesson
that embeds an unknown exercise; a grader or answer key for something that does not exist; a module
prerequisite cycle.

**Usage.** An exercise that no lesson or assessment uses; a question that no quiz or assessment uses.

**Lesson structure.** Every lesson needs at least one Learn step. A lesson that embeds a `js-code`
exercise also needs Guided practice, Challenge, and Review steps.

**Exercises.** A `js-code` exercise needs at least 2 hints and a grader; every grader case must name
a real criterion, and every criterion needs at least one case; only `js-code` exercises can have
graders; an assessment can include only `js-code` exercises, and an assessment must not be empty.

**Questions.** Every question needs an answer key with the same number of variants as the question.
For `single` and `multi`: at least 2 options, no duplicate option IDs, every correct ID is a real
option, an explanation for every option, and for `single` exactly one correct option. For `fill-in`
and `predict-output`: no options; `predict-output` needs a `code` snippet.

**Execution (`verifyCurriculum`).** The reference solution of every `js-code` exercise must pass its
grader; its starter code must not pass (otherwise it "teaches nothing"); every answer key must be
accepted by the real grader, for each variant; every quiz exercise answered with its keys must score
100 %. This step runs learner code in the real sandbox.

On success the command prints one line, for example `Content OK (version ...): 1 phase(s), 1 module(s),
5 lesson(s), 11 exercise(s), 28 question(s), 1 assessment(s), 2 reference page(s).` The `version` is a
hash of all content, so it changes whenever any content changes.

`npm test` runs the same loader and verifier from `packages/curriculum/test/`, against both small
fixtures and the shipped content.

## Authoring standards

Apply them to every word.

- The reader has never used a terminal or written code. Define each new term in bold on first use,
  in one plain sentence, then give a concrete example. One idea per paragraph; keep paragraphs short.
- Second person, warm and direct. Do not write "simply", "just", "obviously", or "easy". Failure
  language is "Not yet" and "Let's look at why", never "Wrong!".
- Connect to testing early and often: expected result against actual result, checking a login page,
  reading a test report.
- Show macOS/Linux and Windows differences wherever they exist (paths, terminal names, commands).
- Aim for 800 to 1500 words of prose per lesson, not counting code.
- Do not claim features that do not exist. The academy cannot see the learner's computer, so any
  "do this on your computer" step is labelled self-assessed with a `callout note`.
- External links: only where essential (`https://nodejs.org` for the Node.js install). Everything
  else is self-contained.
- Hints: hint 1 points at the concept, hint 2 at the specific fix, hint 3 nearly gives the line but
  never the complete solution. Write at least 3 for code exercises and 1 to 2 for quizzes.
- Every reference solution has an `explanation` (why it works, line by line), `alternatives` (at
  least one legitimate alternative and when to choose it), and `commonMistakes` (2 to 4 concrete
  mistakes and what the learner would see).
- Every `single` and `multi` option has an explanation saying why it is right or wrong.
- Code blocks in lesson Markdown stay exactly as written (learners copy them, and some show
  deliberate mistakes), so Prettier does not format code inside Markdown in the `content` folder.
- Starter code must not pass its grader. Do not weaken a grader to make a solution pass.
- Quiz and exercise feedback comes from the answer key and the grader; write it so it explains.

## Step by step

Run `npm run content:check` after each of these. Use the skills in `.claude/skills/` when you can.

### Add a lesson to an existing module

1. Add the Markdown file under `lessons/` with a number prefix, for example `lessons/06-topic.md`.
2. Add a lesson entry to `module.ts` with a new unique `id` and the next `order`. Update the
   module's `estimatedMinutes` and, if needed, `objectives` and `competencyIds`.
3. Write the steps (Learn, Observe, Guided practice, Challenge, Review, Apply). If it has a code
   exercise it needs Guided practice, Challenge, and Review steps.
4. Embed exercises with an ` ```exercise ` block that names an exercise `id`.
5. Update [CURRICULUM.md](CURRICULUM.md).

### Add a code exercise

Use the `create-js-exercise` skill. In short: add the exercise to `exercises.ts`, add its grader to
the module's `grading.ts` (one case per acceptance criterion, plus an `exact-output` case), write at
least 3 hints and a full reference solution, make sure the starter fails, embed it in a lesson (or
list it in the module's assessment), and run `npm run content:check`.

### Add a quiz question

1. Add the question to `questions.ts` with at least one variant. Use more variants when a learner
   could memorise the answer.
2. Add its answer key to the module's `grading.ts`: one entry per variant, with `correct`, an
   explanation for every option (for `single` and `multi`), and a general `explanation`.
3. Add the question ID to a quiz exercise's `questionIds` or to the assessment's `questionIds`.

### Add a reference page

1. Add a Markdown file in `content/reference/`.
2. Add an entry to `reference/index.ts` with a new kebab-case `slug`, `title`, `summary`,
   `sourceDir`, and `file`.

### Add a module

Use the `add-curriculum-module` skill. It covers the new folder, registration in `content/index.ts`
and `content/grading.ts`, lessons, the assessment, and the documentation to update.

## Running the checks

```
npm run content:check     validate and execute all content
npm test                  includes the content tests and the rest of the project
```

When a check fails, read the first message first: later messages are often caused by it.
