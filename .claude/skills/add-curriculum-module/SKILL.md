---
name: add-curriculum-module
description: Use when adding a new curriculum module (a numbered set of lessons, exercises, questions, and an assessment) to Playwright Academy, for example the next module of a phase. Covers the folder layout, registration in content/index.ts and content/grading.ts, lessons, assessment, validation, and docs.
---

# Add a curriculum module

Adds one module under a phase in `packages/curriculum/content/`. Follow every step; the validator
rejects most mistakes, but only a human review catches unclear teaching.

## Required reading

- `docs/CONTENT_AUTHORING.md` (file layout, every field, Markdown syntax, validator rules, standards).
- `docs/CURRICULUM.md` (where the module fits; ids already used) and `CLAUDE.md` (authoring standards).
- The existing module as the model: `packages/curriculum/content/phases/01-foundations/modules/01-getting-started/`.
- Schemas: `packages/curriculum/src/schema.ts` and `packages/shared/src/content.ts`, `grading.ts`.

## Before writing

1. Choose the phase, a new unique kebab-case module `id` (never reused), and its `order`.
2. List the competencies it teaches. Reuse ids from the phase's `competencies.ts` or add new ones
   (unique ids, `phaseId` set). Competency ids are permanent.
3. Decide prerequisites (`prerequisiteModuleIds`, no cycles) and write measurable objectives.
4. Plan each lesson with the 7-stage progression: Learn, Observe, Guided practice, Challenge,
   Validate (submit and read the feedback panel), Review, Apply.

## Files to create or modify

Under `packages/curriculum/content/phases/<NN-phase>/modules/<NN-module>/`:

- `module.ts`: a `ModuleDefinition` with `sourceDir: import.meta.dirname`, `lessons` (id, order, title,
  summary, objectives, estimatedMinutes, competencyIds, `file`), and `assessment`.
- `lessons/NN-name.md`: one file per lesson. Steps start `## Learn: Title`, `## Observe:`,
  `## Guided practice:`, `## Challenge:`, `## Review:`, `## Apply:`.
- `exercises.ts`: quizzes and `js-code` exercises (use the `create-js-exercise` skill for code).
- `questions.ts`: question definitions with variants.
- `grading.ts` (private): graders for code exercises and an answer key entry for every question variant.

Register the module:

- `packages/curriculum/content/index.ts`: add the module, its exercises, and its questions to
  `content`. Add a new phase or competencies there as well, if needed.
- `packages/curriculum/content/grading.ts`: add the module's graders and question keys.

If a lesson needs a new diagram or widget, that is a code change: add its name to
`packages/shared/src/registry.ts` and a React component in `apps/academy/src/`. Ask first.

## Content rules (summary; full text in CONTENT_AUTHORING.md)

- Every new term defined in bold on first use; second person; no "simply/just/obviously/easy".
- Windows and macOS/Linux differences shown. Anything the academy cannot observe is labelled
  self-assessed in a `callout note`.
- A lesson that embeds a code exercise must have Guided practice, Challenge, and Review steps.
- Every exercise: acceptance criteria, at least 3 hints for code (gentlest first), a full reference
  solution (explanation, alternatives, common mistakes); every choice option explained.
- The assessment lists `questionIds` and `exerciseIds`; its exercises are `js-code` only, and a
  code task that is not embedded in any lesson is "assessment-only" (lesson exercise endpoints do not serve it).

## Validation commands

```
npm run content:check     must print "Content OK" and nothing else
npm test                  content and API tests, including the shipped content
npm run lint && npm run format:check && npm run typecheck
```

## Tests

- `packages/curriculum/test/default-content.test.ts` loads and verifies the shipped content, so
  `npm test` covers the new module. If a test names ids or counts you changed, update it and say why.
  Do not loosen a test to make new content pass.
- If e2e tests depend on ids you changed, fix them and run `npm run test:e2e` where ports can bind.

## Docs to update

- `docs/CURRICULUM.md`: module row, lessons, exercise ids, assessment items, status "Available".
- `docs/IMPLEMENTATION_STATUS.md` and `docs/DEVELOPMENT_ROADMAP.md` (only with verified facts).
- `packages/curriculum/content/reference/` glossary and cheat sheets, if the module adds terms.

## Done checklist

- [ ] Module, lessons, exercises, questions, grading files exist and are registered in both index files.
- [ ] `npm run content:check` passes; every starter fails and every reference solution passes.
- [ ] Lint, format check, typecheck, and `npm test` pass (output read, not assumed).
- [ ] Ran the `review-educational-content` skill on every lesson; findings resolved or reported.
- [ ] `docs/CURRICULUM.md` updated; no unverified claims added to the status documents.
- [ ] No ids renamed or reused. No AI attribution anywhere.
