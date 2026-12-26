import type { ExerciseDefinition } from '../../../../../src/schema.ts';

const quizCriterion = (needed: number, total: number) => ({
  id: 'score',
  text:
    needed === total
      ? `Answer ${total === 1 ? 'the question' : `all ${total} questions`} correctly.`
      : `Answer at least ${needed} of the ${total} questions correctly.`,
});

const quizzes: ExerciseDefinition[] = [
  {
    kind: 'quiz',
    id: 'quiz-welcome',
    version: 1,
    title: 'Check your understanding',
    prompt:
      'Four questions about this lesson. Choose your answers, then click "Check answers". You can try again as often as you like.',
    difficulty: 1,
    competencyIds: ['automation-concepts'],
    acceptanceCriteria: [quizCriterion(3, 4)],
    hints: [
      'Each question matches one Learn step of this lesson. If you are unsure, go back to that step and read it again.',
      'In the Playwright question, more than one answer is right. For each option, ask: could a person do this with a browser, or does it need human taste, or someone changing the code?',
    ],
    questionIds: [
      'q-welcome-program',
      'q-welcome-expected-actual',
      'q-welcome-playwright',
      'q-welcome-hints',
    ],
    passPercent: 75,
    referenceSolution: {
      explanation: [
        '- **Program:** a list of instructions that a computer follows, in order.',
        '- **Testing:** comparing the expected result with the actual result. In the login example they are different, so you have probably found a defect.',
        '- **Playwright:** it can open a browser, visit a page, click and type, and check that the page shows what you expect. It cannot judge whether a design is pleasant, and it does not fix bugs for you.',
        '- **Hints:** each hint you reveal is recorded in your progress, but nothing is locked or lost.',
      ].join('\n'),
      alternatives:
        'You may hear the same ideas in other words. A defect is often called a bug, and an automated test is sometimes called a check or a script. The meaning stays the same: compare what should happen with what really happens.',
      commonMistakes: [
        '- In the Playwright question, choosing only one answer. Three answers are right, and you need all three.',
        '- Choosing "I proved that the login page has no other problems". A test can show that a problem exists, but it can never prove that there are none.',
        '- Thinking that hints cost you something. They are recorded, but they never lower your score or lock anything.',
      ].join('\n'),
    },
  },
  {
    kind: 'quiz',
    id: 'quiz-files-guided',
    version: 1,
    title: 'Files, folders and absolute paths',
    prompt:
      'Three questions about files, folders and paths. Choose your answers, then click "Check answers".',
    difficulty: 1,
    competencyIds: ['files-and-paths'],
    acceptanceCriteria: [quizCriterion(2, 3)],
    hints: [
      'Look back at the steps "Files and file names" and "Paths". The extension is the part of a file name after the last dot.',
      'An absolute path starts at the very top of the tree: with `/` on macOS and Linux, or with a drive letter such as `C:\\` on Windows. A path that starts any other way is relative.',
    ],
    questionIds: ['q-file-extension', 'q-folder-contents', 'q-absolute-path'],
    passPercent: 66,
    referenceSolution: {
      explanation: [
        '- `.js` is the file extension, and it means the file contains JavaScript code.',
        '- A folder can contain files and other folders. A file holds content and never contains folders.',
        '- An absolute path starts at the top of the tree and names every folder on the way down: `/Users/sam/projects/notes.txt` on a Mac, `C:\\Users\\sam\\projects\\notes.txt` on Windows.',
      ].join('\n'),
      alternatives:
        'On Linux the same absolute path would start with `/home/sam` instead of `/Users/sam`, because Linux keeps home folders inside `/home`. The rule is the same on every system: an absolute path starts at the very top.',
      commonMistakes: [
        '- Thinking that `.spec` is the extension in `login.spec.js`. Only the part after the last dot is the extension.',
        '- Choosing `projects/notes.txt` as the absolute path. It names folders, but it does not start at the top, so it is relative.',
        '- Choosing only one true sentence about folders. Two are true.',
      ].join('\n'),
    },
  },
  {
    kind: 'quiz',
    id: 'quiz-files-challenge',
    version: 1,
    title: 'Path puzzles',
    prompt:
      'Two path puzzles. Type each answer exactly as a path, using `/` between names, then click "Check answers". Both answers must be right to pass.',
    difficulty: 2,
    competencyIds: ['files-and-paths'],
    acceptanceCriteria: [quizCriterion(2, 2)],
    hints: [
      'A relative path starts from the folder you are in: write only the folders you still need to go into, then the file name. Leave out the part of the path you are already in.',
      'To find a parent folder, remove the last name from the end of the path. You can check both answers in the folder tree in step 2: click the file or folder and compare the paths it shows.',
    ],
    questionIds: ['q-relative-path', 'q-parent-folder'],
    passPercent: 100,
    referenceSolution: {
      explanation: [
        '- **Relative path:** take the absolute path of the target and remove the part that is the folder you are in. What is left is the relative path. For example, from `/home/learner/projects`, the file `/home/learner/projects/playwright-practice/tests/login.spec.js` is at `playwright-practice/tests/login.spec.js`.',
        '- **Parent folder:** remove the last name from the end of the path. The parent of `/home/learner/projects/playwright-practice` is `/home/learner/projects`.',
      ].join('\n'),
      alternatives:
        'You can put `./` ("this folder") at the start of a relative path, for example `./package.json`. It means the same thing and is accepted.',
      commonMistakes: [
        '- Starting a relative path with `/`. That turns it into an absolute path that starts at the root folder, which points somewhere else.',
        '- Repeating the folder you are already in, for example `projects/playwright-practice/...` while you are in `projects`.',
        '- Adding a `/` at the end of a folder path, or using `\\` instead of `/`.',
      ].join('\n'),
    },
  },
  {
    kind: 'quiz',
    id: 'quiz-terminal-guided',
    version: 1,
    title: 'Name that command',
    prompt:
      'Four questions about terminal commands. Type each command exactly as you would type it after the prompt, then click "Check answers".',
    difficulty: 1,
    competencyIds: ['terminal-basics'],
    acceptanceCriteria: [quizCriterion(3, 4)],
    hints: [
      'The table in step 2, "Your first commands", lists every command these questions ask about.',
      'Type only the command, plus its argument if the question names one. Do not type the prompt in front of it. For example, the command that goes into a folder called `tests` is `cd tests`.',
    ],
    questionIds: ['q-cmd-pwd', 'q-cmd-list', 'q-cmd-mkdir', 'q-cmd-cd-up'],
    passPercent: 75,
    referenceSolution: {
      explanation: [
        '- `pwd` prints the folder you are in ("print working directory").',
        '- `ls` lists what is inside the folder you are in.',
        '- `mkdir reports` makes a new folder called `reports`. `mkdir` is the command and `reports` is its argument.',
        '- `cd ..` moves you up to the parent folder.',
      ].join('\n'),
      alternatives:
        'On Windows, `dir` lists the folder as well, and it is accepted. In the old Command Prompt, `dir` is the only one of the two that works.',
      commonMistakes: [
        '- Typing `mkdir` without a folder name. The command needs to know what to call the new folder.',
        '- Thinking that `cd ..` takes you home. It always goes up exactly one level; `cd ~` takes you home.',
        '- Typing the prompt, such as `$`, in front of the command.',
      ].join('\n'),
    },
  },
  {
    kind: 'quiz',
    id: 'quiz-terminal-challenge',
    version: 1,
    title: 'Where am I now?',
    prompt:
      'Follow a short terminal session in your head and work out where you end up. Type exactly what the last command prints, then click "Check answers".',
    difficulty: 2,
    competencyIds: ['terminal-basics'],
    acceptanceCriteria: [quizCriterion(1, 1)],
    hints: [
      'Go through the commands one at a time, and write down the folder you are in after each one.',
      '`cd ..` moves up exactly one level. `pwd` prints the full absolute path, starting with `/`. You can check your answer by typing the same commands into the practice terminal in step 3.',
    ],
    questionIds: ['q-cd-sequence'],
    passPercent: 100,
    referenceSolution: {
      explanation:
        'Keep track of one thing, the folder you are in, and update it after every command. `cd name` adds `/name` to the end of the path. `cd ..` removes the last name. `cd a/b/c` goes down several levels at once. At the end, `pwd` prints the path you have been tracking.',
      alternatives:
        'If you find it hard to do in your head, draw the folder tree on paper and move a finger along it, or type the commands into the practice terminal in step 3 and run `pwd` after each one.',
      commonMistakes: [
        '- Forgetting that the session starts in `/home/learner`, not at the root folder `/`.',
        '- Treating `cd ..` as "go back to where I was before". It always goes to the parent folder.',
        '- Typing only the last folder name, such as `projects`, instead of the full path that `pwd` prints.',
      ].join('\n'),
    },
  },
  {
    kind: 'quiz',
    id: 'quiz-node-guided',
    version: 1,
    title: 'Check your setup',
    prompt:
      'Four questions about Node.js and its commands. Choose or type your answers, then click "Check answers".',
    difficulty: 1,
    competencyIds: ['node-setup'],
    acceptanceCriteria: [quizCriterion(3, 4)],
    hints: [
      'Each question matches a step of this lesson: what Node.js is, which version to install, checking the version, and running a file.',
      'Commands that use Node.js start with `node` and a space. What comes after the space tells Node.js what to do: a short option to show the version, or the name of a file to run.',
    ],
    questionIds: ['q-what-is-node', 'q-node-version-cmd', 'q-run-file-cmd', 'q-lts'],
    passPercent: 75,
    referenceSolution: {
      explanation: [
        '- Node.js is a program that runs JavaScript outside a web browser.',
        '- `node -v` prints the installed version.',
        '- `node hello.js` runs the file `hello.js` in the folder you are in.',
        '- Install the LTS (long-term support) version, because it is stable and gets fixes for a long time.',
      ].join('\n'),
      alternatives:
        '`node --version` is the long form of `node -v`, and `node ./hello.js` is another way to write `node hello.js`. Both are accepted.',
      commonMistakes: [
        '- Typing `node -version` with one dash. The short form has one dash (`-v`); the long form has two (`--version`).',
        '- Typing only `hello.js` without `node` in front. The terminal does not know that the file should be run with Node.js.',
        '- Thinking Node.js is a browser. It runs JavaScript without any browser window.',
      ].join('\n'),
    },
  },
  {
    kind: 'quiz',
    id: 'quiz-first-program',
    version: 1,
    title: 'Predict the output',
    prompt:
      'Read each program and work out what it prints, without running it. When a question asks what is printed, put each printed line on its own line.',
    difficulty: 2,
    competencyIds: ['first-programs'],
    acceptanceCriteria: [quizCriterion(3, 4)],
    hints: [
      'Read each program one line at a time, from top to bottom. For each line, ask: is this text in quotes, a calculation with numbers, or a comment?',
      'Text in quotes is printed exactly as written, a calculation without quotes is worked out first, and a line that starts with `//` is skipped. For the error question, compare the name in the message with the spelling you learned.',
    ],
    questionIds: [
      'q-predict-string-number',
      'q-predict-two-lines',
      'q-comment-effect',
      'q-error-meaning',
    ],
    passPercent: 75,
    referenceSolution: {
      explanation: [
        '- `console.log("2 + 3");` prints `2 + 3`, because text in quotes is printed exactly as written. `console.log(2 + 3);` prints `5`, because without quotes JavaScript does the sum.',
        '- Two `console.log` statements print two lines, from top to bottom: `Login`, then `passed`.',
        '- A line that starts with `//` is a comment, so it prints nothing.',
        '- `ReferenceError: consle is not defined` means JavaScript does not know the name `consle`: `console` is misspelled.',
      ].join('\n'),
      alternatives:
        'You can always check a prediction afterwards by running the code in an example block or an exercise editor. Predict first, then run: comparing your expected result with the actual result is exactly what a tester does.',
      commonMistakes: [
        '- Writing `"2 + 3"` with the quotes. The quotes are not printed; they only mark where the text starts and ends.',
        '- Putting both printed lines on one line. Each `console.log` prints its own line.',
        '- Thinking a comment is printed, or that it causes an error.',
      ].join('\n'),
    },
  },
];

const codeExercises: ExerciseDefinition[] = [
  {
    kind: 'js-code',
    id: 'js-first-program-01',
    version: 1,
    title: 'Say hello',
    prompt: [
      'Write a program that prints exactly this line:',
      '',
      '```text',
      'Hello, Playwright!',
      '```',
      '',
      'Capital letters, the comma, the space and the `!` all count.',
      '',
      '1. Click in the editor, on the empty line below the comment.',
      '2. Type one line of code.',
      '3. Click "Run" to see what your program prints.',
      '4. When the output looks right, click "Submit" to have it checked.',
    ].join('\n'),
    difficulty: 1,
    competencyIds: ['first-programs'],
    acceptanceCriteria: [{ id: 'prints-greeting', text: 'Prints exactly: Hello, Playwright!' }],
    hints: [
      'To print a line, use `console.log(...)`. Whatever you put between the brackets is printed.',
      'Text has to go inside quotes, so that JavaScript knows it is text and not code. Then compare your text with the task, character by character: capital H, capital P, a comma, a space and a `!`.',
      'Your line starts with `console.log(` and ends with `);`. Between the brackets goes the text `Hello, Playwright!`, wrapped in double quotes.',
    ],
    starterCode: '// Write one line of code below that prints: Hello, Playwright!\n',
    referenceSolution: {
      code: 'console.log("Hello, Playwright!");\n',
      explanation: [
        'The program is a single statement:',
        '',
        '- `console.log` is the instruction "print a line".',
        '- `(` and `)` hold what should be printed.',
        '- `"Hello, Playwright!"` is a string. The quotes tell JavaScript that this is text, so it prints the words exactly as written. The quotes themselves are not printed.',
        '- `;` marks the end of the statement.',
        '',
        'If you kept the comment line from the starter code, that is fine: JavaScript skips comments.',
      ].join('\n'),
      alternatives:
        "Single quotes work in exactly the same way: `console.log('Hello, Playwright!');`. Use whichever you like, as long as both ends of the text use the same kind. You could also leave out the semicolon and the program would still work; this course writes it so that the end of every statement is clear.",
      commonMistakes: [
        '- Different capital letters or punctuation, such as `hello, playwright!` or `Hello Playwright!`. The output is compared exactly, so the result says "Line 1 is different" and shows your output next to the expected one.',
        '- Leaving out the quotes: `console.log(Hello, Playwright!);` stops with `SyntaxError: missing ) after argument list`, because JavaScript tries to read the words as code.',
        '- Writing `Console.log` with a capital C. The program stops with `ReferenceError: Console is not defined`.',
        '- Opening a quote but not closing it, as in `console.log("Hello, Playwright!);`. The program stops with `SyntaxError: Invalid or unexpected token`.',
      ].join('\n'),
    },
  },
  {
    kind: 'js-code',
    id: 'js-first-program-02',
    version: 1,
    title: 'A test report header',
    prompt: [
      'Test reports often start with a header. Write a program that prints exactly these three lines:',
      '',
      '```text',
      'Test Report',
      '===========',
      'Suite: Login page',
      '```',
      '',
      'The second line is 11 equals signs (`=`). Print nothing else, not even an empty line.',
    ].join('\n'),
    difficulty: 2,
    competencyIds: ['first-programs'],
    acceptanceCriteria: [
      { id: 'prints-title', text: 'Prints the line: Test Report' },
      { id: 'prints-underline', text: 'Prints a line of 11 equals signs: ===========' },
      { id: 'prints-suite', text: 'Prints the line: Suite: Login page' },
      {
        id: 'exact-output',
        text: 'Prints exactly these three lines, in this order, and nothing else',
      },
    ],
    hints: [
      'Each `console.log(...)` statement prints one line. To print three lines, write three statements, one below the other, in the order the lines should appear.',
      'Every line is text, so each one goes inside quotes, including the underline. Count the `=` signs: there must be exactly 11, the same as the number of characters in `Test Report` (the space counts).',
      'Your second statement prints the underline: `console.log("`, then eleven `=` signs, then `");`. The third statement prints `Suite: Login page`, with a colon and one space after `Suite`.',
    ],
    starterCode: [
      '// Challenge: print a test report header.',
      '// Your program must print exactly three lines:',
      '//   1. the title:      Test Report',
      '//   2. an underline:   11 equals signs',
      '//   3. the suite name: Suite: Login page',
      '// Write your code below.',
      '',
    ].join('\n'),
    referenceSolution: {
      code: [
        'console.log("Test Report");',
        'console.log("===========");',
        'console.log("Suite: Login page");',
        '',
      ].join('\n'),
      explanation: [
        'Three statements print three lines, from top to bottom:',
        '',
        '1. `console.log("Test Report");` prints the title.',
        '2. `console.log("===========");` prints the underline. The equals signs are text here, so they go inside quotes like any other text.',
        '3. `console.log("Suite: Login page");` prints the suite name. The colon and the space are part of the text, so they are printed too.',
      ].join('\n'),
      alternatives:
        'Inside a string, `\\n` means "start a new line here", so one statement can print all three lines: `console.log("Test Report\\n===========\\nSuite: Login page");`. The output is the same, but three separate statements are easier to read and to change, so they are the better choice here.',
      commonMistakes: [
        '- Printing 10 or 12 equals signs. The underline requirement is not met, and the result shows the line it expected to see.',
        "- Leaving out the quotes around the underline: `console.log(===========);` stops with `SyntaxError: Unexpected token '==='`, because `=` means something special in JavaScript code.",
        '- Printing the lines in a different order. Each line is found, but the last requirement says "Line 1 is different".',
        '- Writing `Suite:Login page` without the space. The result points at the difference with "Check the spaces".',
      ].join('\n'),
    },
  },
  {
    kind: 'js-code',
    id: 'js-first-program-03',
    version: 1,
    title: 'Print a test result summary',
    prompt: [
      'After a test runs, a report summarises what happened. Write a program that prints exactly these four lines:',
      '',
      '```text',
      'Test: Login page shows the title',
      'Result: PASSED',
      'Checks: 3',
      'Duration: 1.5 seconds',
      '```',
      '',
      'This time the editor gives you no step-by-step help. Plan the lines, write the statements, then run your program and compare its output with the lines above before you submit.',
    ].join('\n'),
    difficulty: 2,
    competencyIds: ['first-programs'],
    acceptanceCriteria: [
      { id: 'prints-test-name', text: 'Prints the line: Test: Login page shows the title' },
      { id: 'prints-result', text: 'Prints the line: Result: PASSED' },
      { id: 'prints-checks', text: 'Prints the line: Checks: 3' },
      { id: 'prints-duration', text: 'Prints the line: Duration: 1.5 seconds' },
      {
        id: 'exact-output',
        text: 'Prints exactly these four lines, in this order, and nothing else',
      },
    ],
    hints: [
      'This is the same pattern as the report header: one `console.log(...)` statement for each line, in order, with each line of text in quotes.',
      'Check each line character by character. `PASSED` is all capital letters, every label is followed by a colon and one space, and the duration is `1.5`, with a dot, not a comma.',
      'Your third statement could be `console.log("Checks: 3");`. Write the other three in the same way, copying their text exactly.',
    ],
    starterCode: '// Print the test result summary from the task: four lines, exactly as shown.\n',
    referenceSolution: {
      code: [
        'console.log("Test: Login page shows the title");',
        'console.log("Result: PASSED");',
        'console.log("Checks: 3");',
        'console.log("Duration: 1.5 seconds");',
        '',
      ].join('\n'),
      explanation: [
        'Four statements print four lines, from top to bottom. Each line is a string, so JavaScript prints it exactly as written:',
        '',
        '1. `"Test: Login page shows the title"` names the test.',
        '2. `"Result: PASSED"` gives the result, in capital letters as many reports do.',
        '3. `"Checks: 3"` says how many checks the test made. The `3` is inside the quotes, so here it is part of the text.',
        '4. `"Duration: 1.5 seconds"` says how long the test took.',
      ].join('\n'),
      alternatives: [
        '`console.log` can print several values at once if you separate them with commas, and it puts one space between them. So `console.log("Checks:", 3);` prints `Checks: 3`, and `console.log("Duration:", 1.5, "seconds");` prints `Duration: 1.5 seconds`. Here `3` and `1.5` are real numbers, not text.',
        '',
        'That style is useful when a value is calculated or changes from one test run to the next. When every line is fixed text, as in this exercise, plain strings are the simplest choice.',
      ].join('\n'),
      commonMistakes: [
        '- Writing `Result: passed` in lowercase. The result requirement is not met, and the exact-output requirement says "Check capital letters".',
        '- Writing `Duration: 1,5 seconds` with a comma instead of a dot.',
        '- Combining both styles: `console.log("Checks: ", 3);` prints `Checks:  3` with two spaces, because you typed one space and the comma adds another. The result says "Check the spaces".',
        '- Leaving out a line. If it is the last line, the result says your program printed 3 lines, but 4 were expected.',
      ].join('\n'),
    },
  },
  {
    kind: 'js-code',
    id: 'js-getting-started-assessment',
    version: 1,
    title: 'Print a setup checklist',
    prompt: [
      'Write a program that prints exactly these three lines:',
      '',
      '```text',
      'Checklist:',
      '- Node.js installed',
      '- First program written',
      '```',
      '',
      'Each item line starts with a dash and a space. Print nothing else.',
    ].join('\n'),
    difficulty: 2,
    competencyIds: ['first-programs'],
    acceptanceCriteria: [
      { id: 'prints-heading', text: 'Prints the heading line: Checklist:' },
      { id: 'prints-items', text: 'Prints both checklist items, in order' },
      {
        id: 'exact-output',
        text: 'Prints exactly these three lines, in this order, and nothing else',
      },
    ],
    hints: [
      'Use one `console.log(...)` statement for each line, in order.',
      'Each line is text, so put it inside quotes. The dash and the space at the start of an item line are part of the text.',
      'The first statement is `console.log("Checklist:");`. Write the two item lines in the same way.',
    ],
    starterCode: '// Print the checklist from the task, one line per statement.\n',
    referenceSolution: {
      code: [
        'console.log("Checklist:");',
        'console.log("- Node.js installed");',
        'console.log("- First program written");',
        '',
      ].join('\n'),
      explanation:
        'Three statements print three lines, from top to bottom. Each line is a string, so everything inside the quotes is printed exactly, including the colon after `Checklist` and the dash and space at the start of each item.',
      alternatives:
        'Single quotes work as well. You could also print both items with one statement by putting `\\n` ("new line") inside the string: `console.log("- Node.js installed\\n- First program written");`. One statement per line is easier to read.',
      commonMistakes: [
        '- Leaving out the space after the dash, as in `-Node.js installed`. The items requirement is not met.',
        '- Changing the capital letters, as in `node.js installed`. The output must match exactly.',
        '- Forgetting the colon after `Checklist`.',
        '- Printing the items in the other order. Both lines are printed, but not in the order the task asks for.',
      ].join('\n'),
    },
  },
];

export const gettingStartedExercises: ExerciseDefinition[] = [...quizzes, ...codeExercises];
