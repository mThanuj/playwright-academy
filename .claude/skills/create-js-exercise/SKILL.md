---
name: create-js-exercise
description: Use when adding a JavaScript code exercise (kind js-code, graded by the program's console output in the sandbox) to a Playwright Academy module, either inside a lesson or as an assessment task. Covers the exercise definition, grader cases per criterion, hints, reference solution, starter code, embedding, and verification.
---

# Create a `js-code` exercise

A `js-code` exercise asks the learner to write a program. The academy runs it in the sandbox and
compares what it printed (`console.log` lines) with expected lines. M1 supports `stdout` grading
only: exercises must be answerable by printing.

## Required reading

- `docs/CONTENT_AUTHORING.md` (schema fields, grader cases, standards) and `docs/ASSESSMENT_ENGINE.md`
  (how output is compared and what the result says).
- Models: `js-first-program-02` in
  `packages/curriculum/content/phases/01-foundations/modules/01-getting-started/exercises.ts`, and
  its grader in the same folder's `grading.ts`.

## Files to modify

In the module folder `packages/curriculum/content/phases/<phase>/modules/<module>/`:

1. `exercises.ts`: add the exercise object.
2. `grading.ts`: add its grader to the module's graders array.
3. The lesson Markdown: add an ` ```exercise ` block whose single body line is the exercise id, inside a
   Guided practice, Challenge, or Apply step. (For an assessment task, add the id to the module's
   `assessment.exerciseIds` in `module.ts` instead and do not embed it.)

## Exercise definition checklist

- `kind: 'js-code'`, `id` (kebab-case, convention `js-<topic>-NN`, unique, permanent), `version: 1`.
- `title`, and a `prompt` in Markdown that shows the exact expected output in a ` ```text ` block and
  says what must not be printed ("Print nothing else"). The learner can only pass what they can read.
- `difficulty` 1 to 5; `competencyIds` (existing ids).
- `acceptanceCriteria`: one `{ id, text }` per thing that is checked, plus an `exact-output` criterion
  when the whole output must match. Texts are shown to the learner as "What will be checked".
- `hints` (ordered): the validator needs 2, write at least 3. Hint 1 points at the concept, hint 2 at the
  specific fix, hint 3 nearly gives the line but never the whole solution.
- `starterCode`: comments that describe the task; it must NOT pass the grader. Do not leave a
  solution in it.
- `referenceSolution`: `code`, `explanation` (why it works, line by line), `alternatives` (at least one
  legitimate alternative and when to choose it), `commonMistakes` (2 to 4, each with what the learner
  would see).

## Grader cases

In `grading.ts`, `{ exerciseId, cases: [...] }`. Every case is
`{ id, criterionId, kind: 'stdout', description, expectedLines, match, ignoreCase? }`.

- One case (at least) per acceptance criterion, with that `criterionId`. The validator fails on a
  criterion with no case and on a case naming an unknown criterion.
- Use `match: 'includes-lines'` for "this line appears, in order" criteria, and `match: 'exact'` for the
  `exact-output` criterion.
- Accept alternatives: grade what the program prints, not how it was written. Use `ignoreCase` only
  when capital letters genuinely do not matter.
- Output lines are compared after trimming line ends and dropping trailing blank lines.

## Verify (run each, read the output)

```
npm run content:check
```

It executes the reference solution (must pass), the starter code (must fail), and every answer key. A
message such as `Starter code for "<id>" already passes its grader` means the exercise is
meaningless: change the starter or tighten the grader.

Then try plausible wrong answers (missing quotes, wrong capital letters, an extra line, nothing
printed) and confirm each fails with a helpful message, and that each mistake listed in
`commonMistakes` produces the message you describe. Grader messages come from
`packages/evaluation/src/stdout.ts`.

```
npm test
npm run lint && npm run format:check && npm run typecheck
```

## Tests

Content is covered by `packages/curriculum/test/default-content.test.ts`. Add a unit test in
`packages/evaluation/test/` only if you change grading code. If you change grading code, write the
failing test first.

## Docs to update

- `docs/CURRICULUM.md`: exercise table row (id, kind, difficulty, hints, what it checks).
- The module's lesson text if it names the exercise or its output.

## Done checklist

- [ ] Exercise and grader written; ids unique; every criterion has a case.
- [ ] At least 3 hints, gentlest first; reference solution has explanation, alternatives, mistakes.
- [ ] Starter fails; reference passes; `npm run content:check` printed "Content OK".
- [ ] Embedded in a lesson step (or listed in the assessment) and the lesson still passes validation.
- [ ] Prompt, hints, and feedback follow the authoring standards (plain words, kind failure language).
- [ ] `docs/CURRICULUM.md` updated. No AI attribution anywhere.
