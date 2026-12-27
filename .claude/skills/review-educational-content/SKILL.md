---
name: review-educational-content
description: Use to review a Playwright Academy lesson, exercise set, or whole module against the authoring standards (jargon defined, OS differences, hint progression, option explanations, accuracy, tone) and produce a findings list. Use before merging new or changed content. Reports findings only; never rewrites content silently.
---

# Review educational content

Produces a findings list for a lesson, a module, or a set of exercises. It is a review, not an edit:
report what to change and why, and let the author (or the user) decide. Change files only if asked.

## Required reading

- `docs/CONTENT_AUTHORING.md`, "Authoring standards" (the checklist below is derived from it).
- `CLAUDE.md` (beginner-friendly explanation rules, evaluation philosophy).
- The content under review: lesson Markdown in `lessons/`, plus `exercises.ts`, `questions.ts`, and
  `grading.ts` of the same module. `module.ts` for objectives, minutes, and competencies.

## Scope the review

State what was reviewed (lesson ids, exercise ids) and what was not. Read every word of the
Markdown and every prompt, hint, option, explanation, and solution. Do not skim.

Run `npm run content:check` first. If it fails, report that as the first finding: the validator
problems come before teaching quality.

## Checklist

For every item, record the location (file and heading, or exercise/question id).

1. **Jargon.** Is every new term defined in bold at first use, in one plain sentence, with a concrete
   example? Does the lesson use a word before defining it? Is each term in the glossary reference page?
2. **Assumed knowledge.** Does a step rely on something not yet taught (a command, a symbol, a file
   name)? Would a person who has never used a terminal be stuck?
3. **Operating systems.** Are Windows and macOS/Linux differences shown wherever commands, paths,
   shortcuts, or terminals differ? Are example outputs right for each?
4. **Accuracy.** Is every technical claim correct? Do code samples run and print what the text says
   (run them if unsure)? Do commands, flags, versions, and file names exist? No claims about features
   the academy lacks.
5. **Tone.** Second person, warm, direct. No "simply", "just", "obviously", "easy". Failure language
   is "Not yet" or "Let's look at why", never "Wrong". Nothing blames or talks down to the learner.
6. **Structure.** One idea per paragraph, short paragraphs, sub-headings in long steps, roughly
   800 to 1500 words of prose per lesson. Steps follow Learn, Observe, Guided practice, Challenge,
   Review, Apply. Testing context appears early and often.
7. **Self-assessed steps.** Anything the academy cannot observe (installing software, using the real
   terminal) is labelled self-assessed in a `callout note`.
8. **Exercises.** The prompt shows the exact expected output and what not to print. Acceptance
   criteria are specific and each is checked by a grader case. The starter code fails. Alternative
   correct solutions are accepted (the grader checks behaviour, not spelling).
9. **Hint progression.** Hint 1 points at the concept, hint 2 at the specific fix, hint 3 nearly gives
   the line but not the whole solution. Hints are ordered gentlest first. No hint repeats another or
   reveals the answer too early.
10. **Reference solutions.** `explanation` explains why, line by line. `alternatives` has at least one
    legitimate alternative and when to choose it. `commonMistakes` lists 2 to 4 concrete mistakes and
    what the learner would see (check against the real grader messages).
11. **Questions and options.** Each `single`/`multi` option has an explanation saying why it is right
    or wrong. Wrong options are plausible, not silly; there is exactly one defensible correct answer
    (or a precisely worded set for `multi`). `fill-in` accepts every reasonable spelling listed.
    Variants test the same idea at the same difficulty. Predict-output answers are correct.
12. **Consistency.** Ids, names, and outputs match across lesson text, exercises, questions, and
    reference pages. Difficulty and competency tags fit. Estimated minutes are realistic.
13. **Accessibility of content.** Images and diagrams have a text equivalent; no instruction depends
    on colour alone.

## Output format

Write the findings in your reply (not as a new file in the repository), in this shape:

```
Reviewed: <lesson/exercise ids>. Not reviewed: <anything skipped>.
Validator: <content:check result>

Blocking (must fix before merge)
1. <location>: <what is wrong> -> <suggested fix>

Should fix
2. ...

Nice to have
3. ...

Checked and fine: <short list of what you verified, so the author knows it was looked at>
```

Rank by effect on a beginner: wrong facts and dead ends are blocking; unclear wording is "should
fix"; style is "nice to have". Quote the exact sentence for each finding and keep suggestions short.

## Rules

- Never rewrite content silently. Suggest the change; apply it only when the user asks, and then
  list exactly what you changed.
- Do not invent problems to look thorough. If something is fine, say so.
- Report adjacent problems (for example a validator gap) as separate follow-ups, not fixes.

## Done checklist

- [ ] `npm run content:check` was run and its result reported.
- [ ] Every checklist item was applied to every reviewed lesson and exercise.
- [ ] Findings have locations, severity, and a suggested fix. Verified and unverified points are separate.
- [ ] No content file was modified without an explicit request.
