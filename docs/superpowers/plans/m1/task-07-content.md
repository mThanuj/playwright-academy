# Task 7: "Getting started" module content

**Goal:** The complete first module, written for someone who has never programmed: 5 lessons,
quizzes with per-option explanations, 3 sandbox-graded code exercises, a seeded module
assessment, 2 reference pages. `npm run content:check` and the curriculum tests must pass.

**Files (all under `packages/curriculum/content/`):**

- Replace: `index.ts`, `grading.ts` (aggregate everything below)
- Create: `phases/01-foundations/{phase.ts,competencies.ts}`
- Create: `phases/01-foundations/modules/01-getting-started/{module.ts,exercises.ts,questions.ts,grading.ts}`
- Create: `phases/01-foundations/modules/01-getting-started/lessons/{01-welcome.md,02-files-and-folders.md,03-terminal-basics.md,04-installing-node.md,05-first-program.md}`
- Create: `reference/{index.ts,terminal-and-node.md,glossary.md}`

**Interfaces:**

- Consumes: authoring types from `packages/curriculum/src/schema.ts` (`ModuleDefinition`,
  `ExerciseDefinition`, `ContentSource`, `GradingSource`, `ReferencePageDefinition`); shared
  `Phase`, `Competency`, `QuestionDefinition`, `CodeGrader`, `QuestionKey`; Markdown step syntax from
  Task 4 (`## Learn: Title`, `## Observe:`, `## Guided practice:`, `## Challenge:`, `## Review:`,
  `## Apply:`; fences ` ```exercise `, ` ```js runnable `, ` ```js example `, ` ```callout tip|warning|note `,
  ` ```diagram ` and ` ```widget ` fences, whose body is the single line `folder-tree` / `terminal-sim`).
- Produces: shipped content with exactly the IDs below (e2e tests in Task 12 rely on them).

**Fixed simulated filesystem** (used by the `terminal-sim` widget and the `folder-tree` diagram in
Task 8; lesson text and questions MUST match it):

```
/home/learner
├── Documents/
│   └── notes.txt
└── projects/
    └── playwright-practice/
        ├── package.json
        └── tests/
            └── login.spec.js
```

The terminal widget starts in `/home/learner` and supports `pwd`, `ls [path]`, `cd <path>` (with
`..`, `.`, `~`, absolute and nested paths), `mkdir <name>`, `clear`, `help`, plus a Reset button.

## Authoring standards (apply to every word)

- Reader has never used a terminal or written code. Define every new term in bold on first use,
  in one plain sentence, then give a concrete example. One idea per paragraph; paragraphs ≤ 4 lines.
- Second person, warm and direct. No "simply", "just", "obviously", "easy". Failure language:
  "Not yet", "Let's look at why".
- Connect to testing early and often (expected vs actual result, checking a login page, test reports).
- Give macOS/Linux and Windows differences wherever they exist (paths, terminal names, commands).
- Each lesson 800–1500 words of prose (excluding code). Use `###` subheadings inside long steps.
- Do not claim features that don't exist. The academy cannot see the learner's real terminal: any
  "do this on your computer" step is labelled self-assessed with a `callout note`.
- External links: only `https://nodejs.org` (install page) in lesson 4. Everything else is self-contained.
- Hints: hint 1 points at the concept, hint 2 at the specific fix, hint 3 (if any) nearly gives the
  line but never the complete solution.
- Every reference solution has: `explanation` (why it works, line by line), `alternatives` (at least
  one legitimate alternative and when you'd choose it), `commonMistakes` (2–4 concrete mistakes with
  what the learner would see).
- Every single/multi option has an `optionExplanations` entry saying _why_ it is right or wrong.

## Phase, competencies, module

- Phase `foundations`, order 1, title "Computer and programming fundamentals".
- Competencies (phaseId `foundations`):
  `automation-concepts` "Test automation concepts"; `files-and-paths` "Files, folders and paths";
  `terminal-basics` "Terminal basics"; `node-setup` "Running JavaScript with Node.js";
  `first-programs` "Writing first programs". Write a one-sentence description for each.
- Module `getting-started`, order 1, title "Your computer, the terminal, and your first program",
  competencyIds = all five, prerequisites `[]`, estimatedMinutes 110, `sourceDir: import.meta.dirname`,
  3–4 objectives, assessment `getting-started-assessment` (below).

## Lessons (id · order · minutes · competencies · steps in order)

1. `welcome` · 1 · 15 · `automation-concepts` · "Welcome: programs, tests and automation"
   - Learn: What a program is · Learn: What software testing is (expected vs actual result, defect)
   - Learn: What test automation and Playwright are (browser, automation, why teams automate)
   - Observe: What a Playwright test looks like — a ` ```js example ` (NOT runnable) of a 6–8 line
     Playwright test with a comment on every line; say plainly they'll learn each part later.
   - Learn: How this academy works (lesson steps, hints, when solutions unlock: after passing, 3
     attempts, or all hints; nothing is locked; progress saved on their computer; what automatic
     feedback can and cannot judge)
   - Guided practice: Check your understanding → `quiz-welcome`
   - Review: Key ideas (bullet recap) · Apply: Think like a tester (pick a website, write 3 things
     you'd check with expected results; self-assessed)
2. `files-and-folders` · 2 · 20 · `files-and-paths` · "Files and folders"
   - Learn: Files and file names (extensions; Windows hides extensions by default)
   - Learn: Folders and the folder tree (` ```diagram ` `folder-tree`; explain clicking folders in it)
   - Learn: Paths (absolute vs relative; `/` vs `\`; `.`, `..`, home folder `~`)
   - Observe: A test project's folders (walk through `playwright-practice`)
   - Guided practice: → `quiz-files-guided` · Challenge: Path puzzles → `quiz-files-challenge`
   - Review: Common mistakes · Apply: Explore your own computer (self-assessed)
3. `terminal-basics` · 3 · 25 · `terminal-basics` · "The terminal"
   - Learn: What the terminal is (terminal, shell, prompt, command, argument; opening it on Windows
     [Windows Terminal / PowerShell], macOS [Terminal], Linux)
   - Learn: Your first commands (table: purpose · macOS/Linux · Windows PowerShell for `pwd`, `ls`,
     `cd`, `cd ..`, `mkdir`, `clear`; note `dir` in the old Command Prompt)
   - Observe: Try commands safely (` ```widget ` `terminal-sim` + a numbered list of commands to try)
   - Guided practice: Name that command → `quiz-terminal-guided`
   - Challenge: Where am I now? → `quiz-terminal-challenge`
   - Review: Common mistakes ("No such file or directory", capital letters matter on macOS/Linux,
     quotes around names with spaces, Tab completion, up-arrow history)
   - Apply: Use your real terminal (create `playwright-practice` in your home folder; self-assessed)
4. `installing-node` · 4 · 20 · `node-setup` · "Installing Node.js and running JavaScript"
   - Learn: What Node.js is (and npm) · Learn: Install the LTS version (per OS; reopen the terminal)
   - Observe: Checking the installation (`node -v`, `npm -v`, "command not found" fixes)
   - Observe: Running a JavaScript file (`hello.js`, `node hello.js`; the `>` REPL and how to leave it)
   - Guided practice: Check your setup → `quiz-node-guided`
   - Review: Common problems · Apply: Run your own file (self-assessed checklist)
5. `first-program` · 5 · 30 · `first-programs` · "Your first program"
   - Learn: Statements and console.log (top-to-bottom execution, parentheses, semicolons)
   - Observe: Printing text and numbers — ` ```js runnable ` blocks: `console.log("Hello, Playwright!");`,
     `console.log(42);`, `console.log("2 + 3");` vs `console.log(2 + 3);`, single vs double quotes
   - Learn: Comments (`//`; runnable example where a commented line prints nothing)
   - Learn: Reading error messages (runnable `console.log("Hello);` → SyntaxError and
     `consol.log("Hi");` → ReferenceError; how to read name, message, line number)
   - Guided practice: Your first program → `js-first-program-01`
   - Guided practice: Predict the output → `quiz-first-program`
   - Challenge: A test report header → `js-first-program-02`
   - Review: Common mistakes (missing/curly quotes, `Console.log`, missing `)`, typos change output)
   - Apply: Print a test result summary → `js-first-program-03`

## Exercises (id · kind · difficulty · competencies)

Quizzes (hints: 1–2 each; referenceSolution explains the reasoning across questions):

| id                        | questionIds                                                                         | passPercent |
| ------------------------- | ----------------------------------------------------------------------------------- | ----------- |
| `quiz-welcome`            | q-welcome-program, q-welcome-expected-actual, q-welcome-playwright, q-welcome-hints | 75          |
| `quiz-files-guided`       | q-file-extension, q-folder-contents, q-absolute-path                                | 66          |
| `quiz-files-challenge`    | q-relative-path, q-parent-folder                                                    | 100         |
| `quiz-terminal-guided`    | q-cmd-pwd, q-cmd-list, q-cmd-mkdir, q-cmd-cd-up                                     | 75          |
| `quiz-terminal-challenge` | q-cd-sequence                                                                       | 100         |
| `quiz-node-guided`        | q-what-is-node, q-node-version-cmd, q-run-file-cmd, q-lts                           | 75          |
| `quiz-first-program`      | q-predict-string-number, q-predict-two-lines, q-comment-effect, q-error-meaning     | 75          |

Code exercises (`js-code`, ≥ 3 hints each; graders in `grading.ts`):

- `js-first-program-01` "Say hello" (difficulty 1, `first-programs`). Print exactly `Hello, Playwright!`.
  Criteria: `prints-greeting` "Prints exactly: Hello, Playwright!". Starter:
  `// Write one line of code below that prints: Hello, Playwright!\n`. Reference:
  `console.log("Hello, Playwright!");`. Grader: case `greeting` → `prints-greeting`, `exact`, `["Hello, Playwright!"]`.
- `js-first-program-02` "A test report header" (difficulty 2). Print exactly three lines:
  `Test Report` / `===========` (11 `=`) / `Suite: Login page`. Criteria + cases:
  `prints-title` (includes-lines `["Test Report"]`), `prints-underline` (includes-lines `["==========="]`),
  `prints-suite` (includes-lines `["Suite: Login page"]`), `exact-output` "Prints exactly these three
  lines, in this order, and nothing else" (exact, all three). Starter: comments describing the task only.
- `js-first-program-03` "Print a test result summary" (difficulty 2). Print exactly:
  `Test: Login page shows the title` / `Result: PASSED` / `Checks: 3` / `Duration: 1.5 seconds`.
  One criterion per line (includes-lines) + `exact-output` (exact, all four). `alternatives` must
  explain `console.log("Checks:", 3)` prints `Checks: 3` (comma adds a space).
- `js-getting-started-assessment` "Print a setup checklist" (difficulty 2, assessment-only, not in any
  lesson). Print exactly `Checklist:` / `- Node.js installed` / `- First program written`.
  Criteria: `prints-heading`, `prints-items` (includes-lines both items in order), `exact-output`.

Starter code for every code exercise must NOT pass its grader (verified automatically).

## Questions (id · kind · variants · correct answer)

Lesson questions:

- `q-welcome-program` single: "What is a program?" → correct: "A list of instructions a computer follows, in order".
- `q-welcome-expected-actual` single: a login-test scenario; correct: comparing the expected result with the actual result.
- `q-welcome-playwright` multi: which things Playwright can do → correct: open a browser and visit a page; click buttons and type into fields; check that the page shows what you expect. Wrong: decide whether a design is pleasant; fix bugs in the website for you.
- `q-welcome-hints` single: what happens when you reveal a hint → correct: it is recorded in your progress and nothing is locked or lost.
- `q-file-extension` single: what `.js` in `login.spec.js` means → JavaScript file.
- `q-folder-contents` multi: correct: a folder can contain files; a folder can contain other folders. Wrong: a file can contain folders; a folder is a text file.
- `q-absolute-path` single, **2 variants**: v0 macOS/Linux options incl. correct `/Users/sam/projects/notes.txt`; v1 Windows options incl. correct `C:\Users\sam\projects\notes.txt`; distractors are relative paths (`projects/notes.txt`, `../notes.txt`, `notes.txt` and Windows equivalents).
- `q-relative-path` fill-in, **2 variants**: v0 "You are in `/home/learner/projects`. Type the relative path to `/home/learner/projects/playwright-practice/tests/login.spec.js`." → accept `playwright-practice/tests/login.spec.js`, `./playwright-practice/tests/login.spec.js`. v1 in `/home/learner/projects/playwright-practice`, file `.../playwright-practice/package.json` → `package.json`, `./package.json`.
- `q-parent-folder` fill-in, **2 variants**: v0 parent of `/home/learner/projects/playwright-practice` → `/home/learner/projects`; v1 folder containing `/home/learner/Documents/notes.txt` → `/home/learner/Documents`.
- `q-cmd-pwd` fill-in → `pwd`. `q-cmd-list` fill-in → accept `ls`, `dir`. `q-cmd-mkdir` fill-in ("create a folder called `reports`") → `mkdir reports`.
- `q-cmd-cd-up` single: what `cd ..` does → moves to the parent folder.
- `q-cd-sequence` predict-output, **3 variants** (code = a terminal session, first line a comment `# You start in /home/learner`):
  v0 `cd projects` / `cd playwright-practice` / `cd ..` / `pwd` → `/home/learner/projects`;
  v1 `cd projects` / `cd ..` / `cd Documents` / `pwd` → `/home/learner/Documents`;
  v2 `cd projects/playwright-practice/tests` / `cd ..` / `pwd` → `/home/learner/projects/playwright-practice`.
- `q-what-is-node` single → "A program that runs JavaScript outside a web browser".
- `q-node-version-cmd` fill-in → `node -v`, `node --version`. `q-run-file-cmd` fill-in → `node hello.js`, `node ./hello.js`.
- `q-lts` single → the LTS (long-term support) version.
- `q-predict-string-number` predict-output, **2 variants**: v0 `console.log("2 + 3");` → `2 + 3`; v1 `console.log(2 + 3);` → `5`.
- `q-predict-two-lines` predict-output: `console.log("Login");` / `console.log("passed");` → `Login\npassed` (prompt tells them to put each printed line on its own line).
- `q-comment-effect` single: what `// console.log("Hi");` prints → nothing; it's a comment.
- `q-error-meaning` single: `ReferenceError: consle is not defined` → `console` is misspelled.

Assessment `getting-started-assessment` "Getting started: module assessment", passPercent 70,
questionIds in this order, then exerciseIds `["js-getting-started-assessment"]`:

- `q-assess-automation` multi: good tasks for automation → correct: re-checking the same login flow on every new version; running hundreds of checks quickly and consistently; comparing actual with expected results automatically. Wrong: deciding whether a new design looks pleasant.
- `q-assess-path` single, **2 variants**: v0 in `/home/sam/projects`, path to `/home/sam/notes.txt` → `../notes.txt`; v1 in `/home/sam`, path to `/home/sam/projects/app/index.js` → `projects/app/index.js`.
- `q-assess-cd` predict-output, **2 variants**: v0 start `/home/learner`: `mkdir demo` / `cd demo` / `pwd` → `/home/learner/demo`; v1 start `/home/learner/projects`: `cd ..` / `cd Documents` / `pwd` → `/home/learner/Documents`.
- `q-assess-node-run` fill-in: run `report.js` → `node report.js`, `node ./report.js`.
- `q-assess-output` predict-output, **2 variants**: v0 `console.log("10 + 5");` / `console.log(10 + 5);` → `10 + 5\n15`; v1 `console.log(7);` / `// console.log(8);` / `console.log("done");` → `7\ndone`.
- `q-assess-error` single, **2 variants**: v0 which error `console.log("Saved);` causes → SyntaxError; v1 which error `Console.log("Saved");` causes → ReferenceError.

Option ids: short kebab-case words (`a`, `b`, `c`, `d` are fine). Every variant of a single/multi
question has 3–4 options and explanations for all of them.

## Reference pages (`reference/index.ts` exports `referencePages: ReferencePageDefinition[]`)

- `terminal-and-node` "Terminal and Node.js cheat sheet": command table (macOS/Linux vs Windows
  PowerShell), path cheat sheet, Node commands (`node -v`, `npm -v`, `node file.js`, leaving the
  REPL), keyboard tips (Tab, ↑, Ctrl+C), "command not found" checklist.
- `glossary` "Glossary": alphabetical `### Term` entries (1–2 sentences + tiny example) for every
  term bolded in lessons 1–5 (at least: absolute path, actual result, argument, browser, command,
  comment, console, defect, directory, error message, expected result, file extension, folder, home
  folder, Node.js, npm, number, path, Playwright, program, prompt, relative path, shell, statement,
  string, terminal, test, test automation).

## Steps

- [ ] **Step 1:** Write phase, competencies, module, exercises, questions, grading, reference index,
      and both aggregate files (`content/index.ts` exports `content: ContentSource`, `content/grading.ts`
      exports `grading: GradingSource`, both built by spreading the module's arrays).
- [ ] **Step 2:** Write the 5 lessons and 2 reference pages to the standards above.
- [ ] **Step 3:** Run `npm run content:check` and fix every reported problem until it prints `Content OK`
      with: 1 phase, 1 module, 5 lessons, 11 exercises, 28 questions, 1 assessment, 2 reference pages.
      (Count check: 7 quizzes + 4 code exercises = 11; 22 lesson questions + 6 assessment questions = 28.)
- [ ] **Step 4:** Run `npx vitest run --project curriculum` (includes `default-content.test.ts`) → PASS.
- [ ] **Step 5:** Self-review every lesson against the authoring standards: undefined jargon,
      OS differences, hint progression, explanation of every option. Fix issues.
- [ ] **Step 6:** `npx prettier --write packages/curriculum/content && npx eslint packages/curriculum`
- [ ] **Step 7: Commit on your branch**: `git add -A && git commit -m "Add Getting started module content"`.
