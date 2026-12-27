# Project vision

Playwright Academy is a free, self-contained learning platform that runs on your own computer. It
teaches a complete beginner, step by step, to write professional test automation with Playwright
in JavaScript and TypeScript.

This document explains why the project exists and what it will and will not do. For what exists
today, read [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). For the plan, read
[DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).

## Goals

1. **Start from zero.** The learner needs no programming, testing, or Playwright knowledge, and no
   access to any AI tool. The first lessons explain what a file, a folder, and a terminal are.
2. **Reach professional level.** The full curriculum (ten phases, see [CURRICULUM.md](CURRICULUM.md))
   goes from first programs to a capstone: a complete, maintainable Playwright test framework.
3. **Be self-contained.** Lessons, exercises, hints, reference solutions, assessments, practice
   applications, and automated feedback all ship in the repository. After installation, nothing
   needs the internet.
4. **Be free and local.** There are no accounts, no paid services, no AI services, no telemetry, and
   no content delivered from a CDN at run time. One learner uses one installation, and their progress
   stays in a `data` folder they can see, copy, or delete.
5. **Give honest feedback.** The academy tells the learner exactly which requirement was met, which
   was not, and why. It also says what it could not judge.

## Learner profile

The academy is designed for a learner who:

- may never have opened a terminal or written a line of code;
- may use Windows, macOS, or Linux, and the lessons show the differences;
- wants a job-relevant skill (software testing and test automation);
- learns best by doing, with small steps and clear, kind feedback;
- will study alone, with no teacher to ask.

Everything the academy says to this learner is plain English, in the second person, with every new
word explained the first time it appears. See "Authoring standards" in
[CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).

## Philosophy

**Integrated.** Programming, web fundamentals, testing, and Playwright are taught together. A
beginner meets the idea of an expected result and an actual result in the first lesson, and later
meets it again in code, in a test, and in a Playwright assertion.

**Mastery-based.** Progress is evidence, not time spent. Each skill (a "competency") has a level
that is worked out from what the learner has done: lessons completed, exercises passed, and the
module assessment passed. Nothing is locked. If a lesson builds on an earlier one, the academy
recommends the earlier one but lets the learner continue.

**Practice first, in small steps.** Each lesson moves through Learn, Observe, Guided practice,
Challenge, Review, and Apply. Hints appear one at a time, gentlest first. A reference solution
explains why it works, shows other valid ways, and lists common mistakes.

**Deterministic and honest evaluation.** A score comes only from evidence the academy can check
(for example, what a program printed). Advice that is only a judgement call is labelled as advice
and never changes a score. Where the academy cannot check something, it says so.

## Non-goals

- Hosting for many people, or exposing the academy to the internet. Everything listens on
  `127.0.0.1` only.
- Preventing cheating. The learner's own files are readable by the learner. The academy is for
  learning, not certification.
- AI tutoring or AI grading.
- A desktop installer (such as Electron packaging).
- Languages other than English.
