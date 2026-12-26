import type { CodeGrader, QuestionKey } from '@academy/shared';

/** PRIVATE: graders and answer keys for the getting-started module. Never send this to the browser. */

export const gettingStartedGraders: CodeGrader[] = [
  {
    exerciseId: 'js-first-program-01',
    cases: [
      {
        id: 'greeting',
        criterionId: 'prints-greeting',
        kind: 'stdout',
        description: 'Prints exactly: Hello, Playwright!',
        expectedLines: ['Hello, Playwright!'],
        match: 'exact',
      },
    ],
  },
  {
    exerciseId: 'js-first-program-02',
    cases: [
      {
        id: 'title',
        criterionId: 'prints-title',
        kind: 'stdout',
        description: 'Prints the title line',
        expectedLines: ['Test Report'],
        match: 'includes-lines',
      },
      {
        id: 'underline',
        criterionId: 'prints-underline',
        kind: 'stdout',
        description: 'Prints the underline of 11 equals signs',
        expectedLines: ['==========='],
        match: 'includes-lines',
      },
      {
        id: 'suite',
        criterionId: 'prints-suite',
        kind: 'stdout',
        description: 'Prints the suite line',
        expectedLines: ['Suite: Login page'],
        match: 'includes-lines',
      },
      {
        id: 'exact',
        criterionId: 'exact-output',
        kind: 'stdout',
        description: 'Prints exactly the three header lines, in order',
        expectedLines: ['Test Report', '===========', 'Suite: Login page'],
        match: 'exact',
      },
    ],
  },
  {
    exerciseId: 'js-first-program-03',
    cases: [
      {
        id: 'test-name',
        criterionId: 'prints-test-name',
        kind: 'stdout',
        description: 'Prints the test name line',
        expectedLines: ['Test: Login page shows the title'],
        match: 'includes-lines',
      },
      {
        id: 'result',
        criterionId: 'prints-result',
        kind: 'stdout',
        description: 'Prints the result line',
        expectedLines: ['Result: PASSED'],
        match: 'includes-lines',
      },
      {
        id: 'checks',
        criterionId: 'prints-checks',
        kind: 'stdout',
        description: 'Prints the checks line',
        expectedLines: ['Checks: 3'],
        match: 'includes-lines',
      },
      {
        id: 'duration',
        criterionId: 'prints-duration',
        kind: 'stdout',
        description: 'Prints the duration line',
        expectedLines: ['Duration: 1.5 seconds'],
        match: 'includes-lines',
      },
      {
        id: 'exact',
        criterionId: 'exact-output',
        kind: 'stdout',
        description: 'Prints exactly the four summary lines, in order',
        expectedLines: [
          'Test: Login page shows the title',
          'Result: PASSED',
          'Checks: 3',
          'Duration: 1.5 seconds',
        ],
        match: 'exact',
      },
    ],
  },
  {
    exerciseId: 'js-getting-started-assessment',
    cases: [
      {
        id: 'heading',
        criterionId: 'prints-heading',
        kind: 'stdout',
        description: 'Prints the heading line',
        expectedLines: ['Checklist:'],
        match: 'includes-lines',
      },
      {
        id: 'items',
        criterionId: 'prints-items',
        kind: 'stdout',
        description: 'Prints both checklist items, in order',
        expectedLines: ['- Node.js installed', '- First program written'],
        match: 'includes-lines',
      },
      {
        id: 'exact',
        criterionId: 'exact-output',
        kind: 'stdout',
        description: 'Prints exactly the three checklist lines, in order',
        expectedLines: ['Checklist:', '- Node.js installed', '- First program written'],
        match: 'exact',
      },
    ],
  },
];

const ROOT_FOLDER_NOTE =
  'A path that starts with `/` is absolute: it begins at the root folder, the very top of the tree.';

export const gettingStartedQuestionKeys: QuestionKey[] = [
  // Lesson 1: welcome
  {
    questionId: 'q-welcome-program',
    variants: [
      {
        correct: ['b'],
        optionExplanations: {
          a: 'Not quite. Websites are built with programs, but a program is something more basic: the instructions themselves. A browser, an app and a website all contain programs.',
          b: 'This is the right answer. A program is a list of instructions, and the computer follows them one after another, exactly as written.',
          c: 'Not quite. Those physical parts are called hardware. A program is the list of instructions that runs on that hardware.',
          d: 'Not quite. That is a defect report, something a tester writes for people to read. A program is a list of instructions for a computer.',
        },
        explanation:
          'A program is a list of instructions that a computer follows, in order. Apps, browsers, websites and automated tests are all made of programs.',
      },
    ],
  },
  {
    questionId: 'q-welcome-expected-actual',
    variants: [
      {
        correct: ['c'],
        optionExplanations: {
          a: 'Not quite. Nothing was changed: you only used the page. Testers find and describe problems; fixing the code is usually the job of the developers, the people who write the program.',
          b: 'Not quite. Whether a design looks pleasant is a matter of opinion. Here you checked a fact: which page appeared after logging in.',
          c: 'This is the right answer. The expected result was your account page; the actual result was "Something went wrong". They are different, so you have probably found a defect.',
          d: 'Not quite. One check can show that a problem exists, but it can never prove that there are no other problems. And this check did find a problem.',
        },
        explanation:
          'Testing means comparing the expected result (what should happen) with the actual result (what really happened). When they are different, you have probably found a defect, and you describe it so that it can be fixed.',
      },
    ],
  },
  {
    questionId: 'q-welcome-playwright',
    variants: [
      {
        correct: ['a', 'c', 'e'],
        optionExplanations: {
          a: 'This is true. Every Playwright test starts by opening a browser and going to a page, as a person would.',
          b: 'Playwright cannot do this. Whether a design is pleasant is a human judgement. Playwright checks facts, such as "the Log in button is visible".',
          c: 'This is true. Playwright clicks, types and selects things on the page the way a person would, only much faster.',
          d: "Playwright cannot do this. A test reports that something is wrong and where; people then change the website's code to fix it.",
          e: 'This is true, and it is the most important part: the test compares what the page actually shows with what you expected.',
        },
        explanation:
          'Playwright controls a real browser: it visits pages, clicks and types like a person, and checks that the page shows what you expect. It reports problems, but it cannot judge taste or fix the website for you.',
      },
    ],
  },
  {
    questionId: 'q-welcome-hints',
    variants: [
      {
        correct: ['d'],
        optionExplanations: {
          a: 'Not quite. Hints appear one at a time, gentlest first. The solution is separate: it becomes available after you pass, after 3 attempts, or after you have seen every hint.',
          b: 'Not quite. Hints never lower your score. When your answer is right, you pass, whether or not you used a hint.',
          c: 'Not quite. Nothing in this academy is ever locked. You can use hints, move between steps and open any lesson whenever you like.',
          d: 'This is the right answer. The academy records that you used a hint, but nothing is locked or taken away.',
        },
        explanation:
          'Hints are there to help you learn. Each hint you reveal is recorded in your progress, but nothing is locked or lost, and your score is not reduced.',
      },
    ],
  },

  // Lesson 2: files and folders
  {
    questionId: 'q-file-extension',
    variants: [
      {
        correct: ['c'],
        optionExplanations: {
          a: 'Not quite. `login.spec.js` is a file, not a folder. Folders hold files; a file holds content, and its extension tells you what kind of content.',
          b: 'Not quite. A file name never tells you a test result. You only find out whether a test passes by running it.',
          c: 'This is the right answer. The file extension is the part after the last dot, and `.js` means the file holds JavaScript code.',
          d: 'Not quite. Extensions mean the same on every system. A `.js` file can be opened on Windows, macOS and Linux.',
        },
        explanation:
          'The file extension is the part of the name after the last dot. In `login.spec.js` it is `.js`, which means JavaScript. The `.spec` part belongs to the name: many teams use it to mark test files.',
      },
    ],
  },
  {
    questionId: 'q-folder-contents',
    variants: [
      {
        correct: ['a', 'd'],
        optionExplanations: {
          a: 'This is true. For example, the `tests` folder contains the file `login.spec.js`.',
          b: 'This is not true. A file holds content, such as text, code or a picture. Only folders can hold other folders.',
          c: 'This is not true. A folder is a named container. It has no text of its own; it only holds files and other folders.',
          d: 'This is true, and it is how the folder tree is built: `projects` contains `playwright-practice`, which contains `tests`.',
        },
        explanation:
          'Folders are containers: they can hold files and other folders, which is what makes a folder tree. Files hold content, such as text or code, and never contain folders.',
      },
    ],
  },
  {
    questionId: 'q-absolute-path',
    variants: [
      {
        correct: ['b'],
        optionExplanations: {
          a: 'Not quite. This is a relative path: it does not start with `/`, so it only works if you are already in `/Users/sam`.',
          b: 'This is the right answer. It starts at the top of the tree, `/`, and names every folder down to the file, so it works from anywhere.',
          c: 'Not quite. This is a relative path. `..` means "the parent of the folder I am in", so where it points depends on where you are.',
          d: 'Not quite. This is a relative path made of only the file name. It works only if you are already inside the `projects` folder.',
        },
        explanation:
          'On macOS and Linux, an absolute path starts with `/`, the top of the folder tree, and names every folder on the way down: `/Users/sam/projects/notes.txt`. A path that does not start with `/` is relative.',
      },
      {
        correct: ['d'],
        optionExplanations: {
          a: 'Not quite. This is a relative path: it has no drive letter, so it only works if you are already in `C:\\Users\\sam`.',
          b: 'Not quite. This is a relative path. `..` means "the parent of the folder I am in", so where it points depends on where you are.',
          c: 'Not quite. This is a relative path made of only the file name. It works only if you are already inside the `projects` folder.',
          d: 'This is the right answer. It starts with the drive letter `C:\\` and names every folder down to the file, so it works from anywhere.',
        },
        explanation:
          'On Windows, an absolute path starts with a drive letter, such as `C:\\`, and names every folder on the way down: `C:\\Users\\sam\\projects\\notes.txt`. A path without a drive letter is relative.',
      },
    ],
  },
  {
    questionId: 'q-relative-path',
    variants: [
      {
        correct: [
          'playwright-practice/tests/login.spec.js',
          './playwright-practice/tests/login.spec.js',
        ],
        explanation:
          'A relative path starts from the folder you are in. From `/home/learner/projects`, you go into `playwright-practice`, then into `tests`, where `login.spec.js` is: `playwright-practice/tests/login.spec.js`. Adding `./` ("this folder") at the start means the same thing.',
      },
      {
        correct: ['package.json', './package.json'],
        explanation:
          'The file is directly inside the folder you are in, so its relative path is only its name: `package.json`. Writing `./package.json` ("in this folder") means the same thing.',
      },
    ],
  },
  {
    questionId: 'q-parent-folder',
    variants: [
      {
        correct: ['/home/learner/projects'],
        explanation:
          'The parent folder is the folder one level up. To find its path, remove the last name from the path: `/home/learner/projects/playwright-practice` becomes `/home/learner/projects`.',
      },
      {
        correct: ['/home/learner/Documents'],
        explanation:
          'To find the folder that contains a file, remove the file name from the end of its path: `/home/learner/Documents/notes.txt` becomes `/home/learner/Documents`.',
      },
    ],
  },

  // Lesson 3: terminal basics
  {
    questionId: 'q-cmd-pwd',
    variants: [
      {
        correct: ['pwd'],
        explanation:
          'The command is `pwd`, short for "print working directory". It works in macOS and Linux terminals and in Windows PowerShell.',
      },
    ],
  },
  {
    questionId: 'q-cmd-list',
    variants: [
      {
        correct: ['ls', 'dir'],
        explanation:
          '`ls` (short for "list") shows what is inside the folder you are in, on macOS, on Linux and in Windows PowerShell. `dir` does the same in PowerShell and in the older Windows Command Prompt.',
      },
    ],
  },
  {
    questionId: 'q-cmd-mkdir',
    variants: [
      {
        correct: ['mkdir reports'],
        explanation:
          'Type `mkdir` ("make directory"), a space, and the name of the new folder: `mkdir reports`. The folder name is the argument. This works on macOS, on Linux and in Windows PowerShell.',
      },
    ],
  },
  {
    questionId: 'q-cmd-cd-up',
    variants: [
      {
        correct: ['c'],
        optionExplanations: {
          a: 'Not quite. `cd` never deletes anything. It only changes which folder you are working in.',
          b: 'Not quite. `cd ~` takes you home. `..` always means one level up, which is your home folder only if you happen to be one level below it.',
          c: 'This is the right answer. `..` means "the parent folder", so `cd ..` moves you one level up the folder tree.',
          d: 'Not quite. `..` has nothing to do with history. It always means the folder one level up from where you are.',
        },
        explanation:
          '`cd` changes the folder you are in, and `..` means the parent folder. So `cd ..` moves you one level up, for example from `/home/learner/projects` to `/home/learner`.',
      },
    ],
  },
  {
    questionId: 'q-cd-sequence',
    variants: [
      {
        correct: ['/home/learner/projects'],
        explanation:
          'Follow it one command at a time. You start in `/home/learner`. `cd projects` takes you to `/home/learner/projects`. `cd playwright-practice` takes you to `/home/learner/projects/playwright-practice`. `cd ..` goes up one level, back to `/home/learner/projects`, and that is what `pwd` prints.',
      },
      {
        correct: ['/home/learner/Documents'],
        explanation:
          'Follow it one command at a time. You start in `/home/learner`. `cd projects` takes you to `/home/learner/projects`. `cd ..` goes back up to `/home/learner`. `cd Documents` takes you to `/home/learner/Documents`, and that is what `pwd` prints.',
      },
      {
        correct: ['/home/learner/projects/playwright-practice'],
        explanation:
          'You start in `/home/learner`. `cd projects/playwright-practice/tests` goes down three levels at once, to `/home/learner/projects/playwright-practice/tests`. `cd ..` goes up one level, to `/home/learner/projects/playwright-practice`, and that is what `pwd` prints.',
      },
    ],
  },

  // Lesson 4: installing Node.js
  {
    questionId: 'q-what-is-node',
    variants: [
      {
        correct: ['a'],
        optionExplanations: {
          a: 'This is the right answer. Node.js lets your computer run JavaScript files directly, for example from the terminal, with no browser involved.',
          b: 'Not quite. Browsers also run JavaScript, but only inside web pages. Node.js has no window and shows no web pages; it runs JavaScript files on your computer.',
          c: 'Not quite. Node.js is a program that you install on your own computer, and it works without the internet.',
          d: 'Not quite. The terminal is where you type commands. `node` is one of the commands you can type there once Node.js is installed.',
        },
        explanation:
          'Node.js is a program that runs JavaScript outside a web browser. Playwright tests are JavaScript files, and Node.js is what runs them.',
      },
    ],
  },
  {
    questionId: 'q-node-version-cmd',
    variants: [
      {
        correct: ['node -v', 'node --version'],
        explanation:
          '`node -v` (or the longer `node --version`) prints the installed version: a `v` followed by numbers, such as `v26.13.0`. If the terminal says the command is not found, Node.js is not installed yet, or the terminal was opened before the installation finished.',
      },
    ],
  },
  {
    questionId: 'q-run-file-cmd',
    variants: [
      {
        correct: ['node hello.js', 'node ./hello.js'],
        explanation:
          'Type `node`, a space, and the file name: `node hello.js`. Node.js reads the file and runs the JavaScript inside it. `node ./hello.js` works too, because `./` means "in this folder".',
      },
    ],
  },
  {
    questionId: 'q-lts',
    variants: [
      {
        correct: ['b'],
        optionExplanations: {
          a: 'Not quite. Old versions stop getting security fixes, and modern tools such as Playwright need a recent version. This academy needs Node.js 26 or newer.',
          b: 'This is the right answer. LTS stands for long-term support: that version receives bug fixes and security fixes for a long time, so it is the safe choice for learning and for real test projects.',
          c: 'Not quite. Versions differ: newer ones add features and remove old ones, and tools say which versions they work with.',
          d: 'Not quite. Unfinished versions are for trying new features early, and they can have problems. For learning, choose a stable version.',
        },
        explanation:
          'Install the version marked LTS (long-term support). It is stable and receives fixes for a long time. This academy needs Node.js 26 or newer.',
      },
    ],
  },

  // Lesson 5: first program
  {
    questionId: 'q-predict-string-number',
    variants: [
      {
        correct: ['2 + 3'],
        explanation:
          'The quotes make `"2 + 3"` a string: text that is printed exactly as written. JavaScript does not do the sum, so the output is `2 + 3`.',
      },
      {
        correct: ['5'],
        explanation:
          'Without quotes, `2 + 3` is a calculation with numbers. JavaScript works it out first and then prints the result: `5`.',
      },
    ],
  },
  {
    questionId: 'q-predict-two-lines',
    variants: [
      {
        correct: ['Login\npassed'],
        explanation:
          'Each `console.log` statement prints one line, and statements run from top to bottom. So `Login` comes first, then `passed` on the next line.',
      },
    ],
  },
  {
    questionId: 'q-comment-effect',
    variants: [
      {
        correct: ['b'],
        optionExplanations: {
          a: 'Not quite. `console.log("Hi");` on its own would print `Hi`, but here the line starts with `//`, which turns the whole line into a comment.',
          b: 'This is the right answer. Everything after `//` on a line is a comment: a note for people. JavaScript skips it, so this program prints nothing.',
          c: 'Not quite. Comments are never printed. They exist only in the code, as notes for the people who read it.',
          d: 'Not quite. `//` is allowed in JavaScript: it starts a comment. The program runs without an error; it has nothing to print.',
        },
        explanation:
          'A line that starts with `//` is a comment. JavaScript skips comments, so this program runs and prints nothing at all.',
      },
    ],
  },
  {
    questionId: 'q-error-meaning',
    variants: [
      {
        correct: ['c'],
        optionExplanations: {
          a: 'Not quite. Text inside quotes can be anything: JavaScript prints it without checking it. The error names `consle`, which is not inside quotes.',
          b: 'Not quite. A missing bracket stops JavaScript from reading the code at all, which gives a `SyntaxError`, not a `ReferenceError`.',
          c: 'This is the right answer. A `ReferenceError` means JavaScript met a name it does not know, and `consle` is a misspelling of `console`.',
          d: 'Not quite. JavaScript ran your program far enough to find the unknown name, so Node.js is working. The problem is in the code.',
        },
        explanation:
          '`ReferenceError: ... is not defined` means JavaScript found a name it does not know. Here the name is `consle`, a typo for `console`. Fix the spelling and run the program again.',
      },
    ],
  },

  // Assessment
  {
    questionId: 'q-assess-automation',
    variants: [
      {
        correct: ['a', 'c', 'd'],
        optionExplanations: {
          a: 'This is a good fit. Repeating the same steps on every new version is exactly what automated tests do well, and people find it tiring.',
          b: 'This is not a good fit. Whether a design is pleasant is a human judgement. An automated test can only check the facts it was told to check.',
          c: 'This is a good fit. A computer does not get tired or skip steps, so automated tests run quickly and consistently.',
          d: 'This is a good fit. This comparison is the heart of every automated test: it checks the actual result against the expected one and reports any difference.',
        },
        explanation:
          'Automation is best at repeating clear, checkable steps quickly and consistently, and at comparing actual results with expected results. Judging taste or design still needs a person.',
      },
    ],
  },
  {
    questionId: 'q-assess-path',
    variants: [
      {
        correct: ['b'],
        optionExplanations: {
          a: 'Not quite. `notes.txt` on its own means "in the folder I am in", which would be `/home/sam/projects/notes.txt`. The file is one level up.',
          b: 'This is the right answer. `..` goes up from `/home/sam/projects` to `/home/sam`, where `notes.txt` is.',
          c: `Not quite. ${ROOT_FOLDER_NOTE} So \`/notes.txt\` means a file directly inside the root folder.`,
          d: 'Not quite. This looks for a `projects` folder inside the folder you are already in, which would be `/home/sam/projects/projects/notes.txt`.',
        },
        explanation:
          'The file is in the parent folder of the folder you are in. `..` means the parent folder, so the relative path is `../notes.txt`.',
      },
      {
        correct: ['d'],
        optionExplanations: {
          a: 'Not quite. `..` first goes up to `/home`, so this points to `/home/projects/app/index.js`, which is not where the file is.',
          b: `Not quite. ${ROOT_FOLDER_NOTE} So this points to \`/projects/app/index.js\`.`,
          c: 'Not quite. This skips the `projects` folder: it points to `/home/sam/app/index.js`.',
          d: 'This is the right answer. From `/home/sam`, you go into `projects`, then into `app`, where `index.js` is.',
        },
        explanation:
          'From `/home/sam`, the file is further down the tree, so the relative path names the folders to go into, without a `/` at the start: `projects/app/index.js`.',
      },
    ],
  },
  {
    questionId: 'q-assess-cd',
    variants: [
      {
        correct: ['/home/learner/demo'],
        explanation:
          '`mkdir demo` creates the folder `/home/learner/demo` but does not move you into it. `cd demo` does that, so `pwd` prints `/home/learner/demo`.',
      },
      {
        correct: ['/home/learner/Documents'],
        explanation:
          '`cd ..` goes up from `/home/learner/projects` to `/home/learner`. `cd Documents` then takes you to `/home/learner/Documents`, and that is what `pwd` prints.',
      },
    ],
  },
  {
    questionId: 'q-assess-node-run',
    variants: [
      {
        correct: ['node report.js', 'node ./report.js'],
        explanation:
          'Type `node`, a space, and the file name. Node.js then runs the JavaScript inside `report.js`.',
      },
    ],
  },
  {
    questionId: 'q-assess-output',
    variants: [
      {
        correct: ['10 + 5\n15'],
        explanation:
          'The first line prints the string `10 + 5` exactly as written, because it is in quotes. The second line has no quotes, so JavaScript does the sum and prints `15`.',
      },
      {
        correct: ['7\ndone'],
        explanation:
          'The first line prints the number `7`. The second line is a comment, so JavaScript skips it. The third line prints the string `done`.',
      },
    ],
  },
  {
    questionId: 'q-assess-error',
    variants: [
      {
        correct: ['a'],
        optionExplanations: {
          a: 'This is the right answer. The text has an opening `"` but no closing `"`, so JavaScript cannot read the line. A problem with the way code is written is a `SyntaxError`.',
          b: 'Not quite. A `ReferenceError` happens when JavaScript meets a name it does not know, such as a misspelled `console`. Here `console` is spelled correctly; the closing quote is missing.',
          c: 'Not quite. Because the closing quote is missing, JavaScript cannot read the line at all, so nothing is printed.',
          d: 'Not quite. JavaScript never prints your code itself. With the closing quote missing, it cannot read the line, so it stops with an error before printing anything.',
        },
        explanation:
          'The string `"Saved` is never closed with a second `"`. JavaScript cannot make sense of the line, so it reports a `SyntaxError` before running anything.',
      },
      {
        correct: ['b'],
        optionExplanations: {
          a: 'Not quite. This line is written correctly: the brackets and quotes are all closed. A `SyntaxError` would mean JavaScript could not read it.',
          b: 'This is the right answer. JavaScript cares about capital letters. It knows `console`, but not `Console`, so it reports `ReferenceError: Console is not defined`.',
          c: 'Not quite. `Console` with a capital C is a different name from `console`, and JavaScript does not know it, so the program stops before printing anything.',
          d: 'Not quite. JavaScript never prints your code itself. Here it stops with an error, because it does not know the name `Console`.',
        },
        explanation:
          'JavaScript treats `Console` and `console` as different names. It only knows `console`, all in lowercase, so `Console.log` causes a `ReferenceError`.',
      },
    ],
  },
];
