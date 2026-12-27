# Curriculum

The curriculum has ten phases. One module is available today. Everything else is planned and is
listed here so you can see where the academy is going. The status column is the only place where
this document says whether something exists.

Content lives in `packages/curriculum/content/`. To add to it, read
[CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).

## Phase map

Phase titles after Phase 1 are working titles and may change before they are written. Milestone
numbers (M2 to M8) are described in [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).

| Phase | Title                                 | Status                                                        |
| ----- | ------------------------------------- | ------------------------------------------------------------- |
| 1     | Computer and programming fundamentals | Partly available: `getting-started` module; rest planned (M2) |
| 2     | Web fundamentals                      | Planned (M3)                                                  |
| 3     | Testing fundamentals                  | Planned (M3)                                                  |
| 4     | Playwright fundamentals               | Planned (M4)                                                  |
| 5     | Intermediate Playwright               | Planned (M5)                                                  |
| 6     | Advanced Playwright                   | Planned (M5)                                                  |
| 7     | TypeScript                            | Planned (M6)                                                  |
| 8     | Test framework development            | Planned (M6)                                                  |
| 9     | Industry practices                    | Planned (M7)                                                  |
| 10    | Capstone                              | Planned (M7)                                                  |

Phase 1 is planned to continue in M2 with the full programming curriculum: from variables to
asynchronous code (`async`/`await`), plus debugging and problem solving.

## Module status

| Module id         | Phase | Title                                               | Status    |
| ----------------- | ----- | --------------------------------------------------- | --------- |
| `getting-started` | 1     | Your computer, the terminal, and your first program | Available |

No other module exists yet. A module is "Available" when its content is in the repository and
`npm run content:check` accepts it. That check does not replace the end-to-end tests.

## Module `getting-started`

Estimated time: 110 minutes. Prerequisites: none. Passing mark for the assessment: 70 %.

### Competencies

Phase 1 defines five competencies, all used by this module. A learner's level in each is worked out
from their progress (see [DATA_MODEL.md](DATA_MODEL.md)).

| Competency id         | Title                           | What the learner can do afterwards                                                    |
| --------------------- | ------------------------------- | ------------------------------------------------------------------------------------- |
| `automation-concepts` | Test automation concepts        | Explain what a program, a test, and test automation are, and what Playwright can do.  |
| `files-and-paths`     | Files, folders and paths        | Find files and folders in the tree and write absolute and relative paths.             |
| `terminal-basics`     | Terminal basics                 | See where they are, list files, move between folders, and create folders.             |
| `node-setup`          | Running JavaScript with Node.js | Install Node.js, check its version, and run a JavaScript file.                        |
| `first-programs`      | Writing first programs          | Write short programs that print text and numbers, and use error messages to fix them. |

### Lessons, exercises, and IDs

Lessons are listed in order. Each lesson id is also its URL: `/lessons/<id>`.

| #   | Lesson id           | Title                                     | Minutes | Competency            | Steps (in order)                                              |
| --- | ------------------- | ----------------------------------------- | ------- | --------------------- | ------------------------------------------------------------- |
| 1   | `welcome`           | Welcome: programs, tests and automation   | 15      | `automation-concepts` | Learn x3, Observe, Learn, Guided, Review, Apply               |
| 2   | `files-and-folders` | Files and folders                         | 20      | `files-and-paths`     | Learn x3, Observe, Guided, Challenge, Review, Apply           |
| 3   | `terminal-basics`   | The terminal                              | 25      | `terminal-basics`     | Learn x2, Observe, Guided, Challenge, Review, Apply           |
| 4   | `installing-node`   | Installing Node.js and running JavaScript | 20      | `node-setup`          | Learn x2, Observe x2, Guided, Review, Apply                   |
| 5   | `first-program`     | Your first program                        | 30      | `first-programs`      | Learn, Observe, Learn x2, Guided x2, Challenge, Review, Apply |

Lesson 2 uses the `folder-tree` diagram. Lesson 3 uses the `terminal-sim` widget (a practice
terminal that never touches your real computer). Lesson 4 contains self-assessed steps: the
academy cannot see your computer, so it asks you to confirm for yourself that you installed Node.js.

Exercises embedded in lessons. A quiz is graded by comparing answers. A `js-code` exercise runs your
program in the sandbox and compares what it printed with what was expected.

| Lesson              | Exercise id               | Kind      | Difficulty | Hints | Pass mark | What it checks                                             |
| ------------------- | ------------------------- | --------- | ---------- | ----- | --------- | ---------------------------------------------------------- |
| `welcome`           | `quiz-welcome`            | quiz      | 1          | 2     | 75 %      | Program, expected vs actual, what Playwright can do, hints |
| `files-and-folders` | `quiz-files-guided`       | quiz      | 1          | 2     | 66 %      | File extension, folder contents, an absolute path          |
| `files-and-folders` | `quiz-files-challenge`    | quiz      | 2          | 2     | 100 %     | Relative path, parent folder                               |
| `terminal-basics`   | `quiz-terminal-guided`    | quiz      | 1          | 2     | 75 %      | Command names: `pwd`, list, `mkdir`, `cd ..`               |
| `terminal-basics`   | `quiz-terminal-challenge` | quiz      | 2          | 2     | 100 %     | Where you end up after a sequence of `cd` commands         |
| `installing-node`   | `quiz-node-guided`        | quiz      | 1          | 2     | 75 %      | What Node.js is, its version command, run a file, LTS      |
| `first-program`     | `js-first-program-01`     | `js-code` | 1          | 3     | all met   | Print exactly `Hello, Playwright!`                         |
| `first-program`     | `quiz-first-program`      | quiz      | 2          | 2     | 75 %      | Predict output, comments, reading an error                 |
| `first-program`     | `js-first-program-02`     | `js-code` | 2          | 3     | all met   | Print a three-line test report header                      |
| `first-program`     | `js-first-program-03`     | `js-code` | 2          | 3     | all met   | Print a four-line test result summary                      |

All quizzes carry ordered hints and a reference-solution reveal, with the same controls and the
same unlock rule as code exercises (see [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md)).

The questions used by each quiz:

- `quiz-welcome`: `q-welcome-program`, `q-welcome-expected-actual`, `q-welcome-playwright`, `q-welcome-hints`
- `quiz-files-guided`: `q-file-extension`, `q-folder-contents`, `q-absolute-path`
- `quiz-files-challenge`: `q-relative-path`, `q-parent-folder`
- `quiz-terminal-guided`: `q-cmd-pwd`, `q-cmd-list`, `q-cmd-mkdir`, `q-cmd-cd-up`
- `quiz-terminal-challenge`: `q-cd-sequence`
- `quiz-node-guided`: `q-what-is-node`, `q-node-version-cmd`, `q-run-file-cmd`, `q-lts`
- `quiz-first-program`: `q-predict-string-number`, `q-predict-two-lines`, `q-comment-effect`, `q-error-meaning`

### Assessment `getting-started-assessment`

"Getting started: module assessment". Pass mark 70 %. You can retake it as often as you like, and
there are no hints. Some questions have more than one authored variant, and the variant you see is
picked from a seed chosen when you start an attempt.

| Item                            | Kind                  | Points  | Competency            |
| ------------------------------- | --------------------- | ------- | --------------------- |
| `q-assess-automation`           | multi-choice          | 1       | `automation-concepts` |
| `q-assess-path`                 | single choice         | 1       | `files-and-paths`     |
| `q-assess-cd`                   | predict output        | 1       | `terminal-basics`     |
| `q-assess-node-run`             | fill in               | 1       | `node-setup`          |
| `q-assess-output`               | predict output        | 1       | `first-programs`      |
| `q-assess-error`                | single choice         | 1       | `first-programs`      |
| `js-getting-started-assessment` | `js-code`, 3 criteria | up to 2 | `first-programs`      |

The code task "Print a setup checklist" appears only in the assessment, not in any lesson. Scoring
rules are in [ASSESSMENT_ENGINE.md](ASSESSMENT_ENGINE.md).

### Reference pages

| Slug                | Title                            |
| ------------------- | -------------------------------- |
| `terminal-and-node` | Terminal and Node.js cheat sheet |
| `glossary`          | Glossary                         |

Pages open at `/reference` and `/reference/<slug>` in the academy.
