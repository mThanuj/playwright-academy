import type { QuestionDefinition } from '@academy/shared';

/** A terminal session for predict-output questions: a starting-folder note, then one command per line. */
const session = (start: string, commands: string[]) =>
  [`# You start in ${start}`, ...commands].join('\n');

const CD_PROMPT =
  'You type these commands into a terminal, one after another. The first line is a note for you, not a command. What does the last command, `pwd`, print?';

const ERROR_KIND_OPTIONS = [
  { id: 'a', text: '`SyntaxError`' },
  { id: 'b', text: '`ReferenceError`' },
  { id: 'c', text: 'No error: it prints `Saved`' },
  { id: 'd', text: 'No error: it prints `Saved);`' },
];

/** Questions used by the lesson quizzes, in lesson order. */
const lessonQuestions: QuestionDefinition[] = [
  // Lesson 1: welcome
  {
    id: 'q-welcome-program',
    version: 1,
    kind: 'single',
    competencyIds: ['automation-concepts'],
    variants: [
      {
        prompt: 'What is a program?',
        options: [
          { id: 'a', text: 'A website that you visit in a browser' },
          { id: 'b', text: 'A list of instructions a computer follows, in order' },
          { id: 'c', text: 'The screen, keyboard and other physical parts of a computer' },
          { id: 'd', text: 'A report that lists the defects found in an app' },
        ],
      },
    ],
  },
  {
    id: 'q-welcome-expected-actual',
    version: 1,
    kind: 'single',
    competencyIds: ['automation-concepts'],
    variants: [
      {
        prompt:
          'You are testing a login page. You type a correct email address and password, then click "Log in". You expect to see your account page, but the page shows the message "Something went wrong". Which sentence describes what you just did?',
        options: [
          { id: 'a', text: 'I fixed the login page so that it works' },
          { id: 'b', text: 'I checked whether the page design looks pleasant' },
          {
            id: 'c',
            text: 'I compared the expected result with the actual result, and they are different',
          },
          { id: 'd', text: 'I proved that the login page has no other problems' },
        ],
      },
    ],
  },
  {
    id: 'q-welcome-playwright',
    version: 1,
    kind: 'multi',
    competencyIds: ['automation-concepts'],
    variants: [
      {
        prompt: 'Which of these can a Playwright test do?',
        options: [
          { id: 'a', text: 'Open a browser and visit a web page' },
          { id: 'b', text: 'Decide whether a page design is pleasant to look at' },
          { id: 'c', text: 'Click buttons and type into fields' },
          { id: 'd', text: 'Fix bugs in the website for you' },
          { id: 'e', text: 'Check that the page shows what you expect' },
        ],
      },
    ],
  },
  {
    id: 'q-welcome-hints',
    version: 1,
    kind: 'single',
    competencyIds: ['automation-concepts'],
    variants: [
      {
        prompt: 'You are stuck on a code exercise, so you click "Show hint". What happens?',
        options: [
          { id: 'a', text: 'The full solution appears straight away' },
          { id: 'b', text: 'Your score for the exercise drops to zero' },
          { id: 'c', text: 'The exercise is locked until you repeat the lesson' },
          {
            id: 'd',
            text: 'The hint is recorded in your progress, and nothing is locked or lost',
          },
        ],
      },
    ],
  },

  // Lesson 2: files and folders
  {
    id: 'q-file-extension',
    version: 1,
    kind: 'single',
    competencyIds: ['files-and-paths'],
    variants: [
      {
        prompt: 'A test file is called `login.spec.js`. What does the ending `.js` tell you?',
        options: [
          { id: 'a', text: 'The file is a folder that holds other files' },
          { id: 'b', text: 'The test inside it has already passed' },
          { id: 'c', text: 'The file contains JavaScript code' },
          { id: 'd', text: 'The file can only be opened on Windows' },
        ],
      },
    ],
  },
  {
    id: 'q-folder-contents',
    version: 1,
    kind: 'multi',
    competencyIds: ['files-and-paths'],
    variants: [
      {
        prompt: 'Which of these sentences about files and folders are true?',
        options: [
          { id: 'a', text: 'A folder can contain files' },
          { id: 'b', text: 'A file can contain folders' },
          { id: 'c', text: 'A folder is a kind of text file' },
          { id: 'd', text: 'A folder can contain other folders' },
        ],
      },
    ],
  },
  {
    id: 'q-absolute-path',
    version: 1,
    kind: 'single',
    competencyIds: ['files-and-paths'],
    variants: [
      {
        prompt:
          "Sam uses a Mac. Sam's home folder is `/Users/sam`, and the file `notes.txt` is in the `projects` folder inside it. Which of these is an absolute path to `notes.txt`?",
        options: [
          { id: 'a', text: '`projects/notes.txt`' },
          { id: 'b', text: '`/Users/sam/projects/notes.txt`' },
          { id: 'c', text: '`../notes.txt`' },
          { id: 'd', text: '`notes.txt`' },
        ],
      },
      {
        prompt:
          "Sam uses a Windows computer. Sam's home folder is `C:\\Users\\sam`, and the file `notes.txt` is in the `projects` folder inside it. Which of these is an absolute path to `notes.txt`?",
        options: [
          { id: 'a', text: '`projects\\notes.txt`' },
          { id: 'b', text: '`..\\notes.txt`' },
          { id: 'c', text: '`notes.txt`' },
          { id: 'd', text: '`C:\\Users\\sam\\projects\\notes.txt`' },
        ],
      },
    ],
  },
  {
    id: 'q-relative-path',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['files-and-paths'],
    variants: [
      {
        prompt:
          'You are in the folder `/home/learner/projects`. Type the relative path to the file `/home/learner/projects/playwright-practice/tests/login.spec.js`. Use `/` between folder names.',
      },
      {
        prompt:
          'You are in the folder `/home/learner/projects/playwright-practice`. Type the relative path to the file `/home/learner/projects/playwright-practice/package.json`.',
      },
    ],
  },
  {
    id: 'q-parent-folder',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['files-and-paths'],
    variants: [
      {
        prompt:
          'What is the absolute path of the parent folder of `/home/learner/projects/playwright-practice`? Start your answer with `/`, and do not put a `/` at the end.',
      },
      {
        prompt:
          "Which folder contains the file `/home/learner/Documents/notes.txt`? Type the folder's absolute path. Start your answer with `/`, and do not put a `/` at the end.",
      },
    ],
  },

  // Lesson 3: terminal basics
  {
    id: 'q-cmd-pwd',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['terminal-basics'],
    variants: [
      {
        prompt:
          'Type the command that prints the absolute path of the folder you are in right now.',
      },
    ],
  },
  {
    id: 'q-cmd-list',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['terminal-basics'],
    variants: [
      {
        prompt: 'Type the command that lists the files and folders inside the folder you are in.',
      },
    ],
  },
  {
    id: 'q-cmd-mkdir',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['terminal-basics'],
    variants: [
      {
        prompt:
          'Type the command that creates a new folder called `reports` inside the folder you are in.',
      },
    ],
  },
  {
    id: 'q-cmd-cd-up',
    version: 1,
    kind: 'single',
    competencyIds: ['terminal-basics'],
    variants: [
      {
        prompt: 'What does the command `cd ..` do?',
        options: [
          { id: 'a', text: 'Deletes the folder you are in' },
          { id: 'b', text: 'Takes you back to your home folder' },
          {
            id: 'c',
            text: 'Moves you into the parent folder: the folder that contains the one you are in',
          },
          { id: 'd', text: 'Shows the last two folders you visited' },
        ],
      },
    ],
  },
  {
    id: 'q-cd-sequence',
    version: 1,
    kind: 'predict-output',
    competencyIds: ['terminal-basics'],
    variants: [
      {
        prompt: CD_PROMPT,
        code: session('/home/learner', ['cd projects', 'cd playwright-practice', 'cd ..', 'pwd']),
      },
      {
        prompt: CD_PROMPT,
        code: session('/home/learner', ['cd projects', 'cd ..', 'cd Documents', 'pwd']),
      },
      {
        prompt: CD_PROMPT,
        code: session('/home/learner', ['cd projects/playwright-practice/tests', 'cd ..', 'pwd']),
      },
    ],
  },

  // Lesson 4: installing Node.js
  {
    id: 'q-what-is-node',
    version: 1,
    kind: 'single',
    competencyIds: ['node-setup'],
    variants: [
      {
        prompt: 'What is Node.js?',
        options: [
          { id: 'a', text: 'A program that runs JavaScript outside a web browser' },
          { id: 'b', text: 'A web browser, like Chrome or Firefox' },
          { id: 'c', text: 'A website where you write and share code' },
          { id: 'd', text: 'Another name for the terminal' },
        ],
      },
    ],
  },
  {
    id: 'q-node-version-cmd',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['node-setup'],
    variants: [
      {
        prompt:
          'Type the command that shows which version of Node.js is installed on your computer.',
      },
    ],
  },
  {
    id: 'q-run-file-cmd',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['node-setup'],
    variants: [
      {
        prompt:
          'Your terminal is in the folder that contains the file `hello.js`. Type the command that runs this file with Node.js.',
      },
    ],
  },
  {
    id: 'q-lts',
    version: 1,
    kind: 'single',
    competencyIds: ['node-setup'],
    variants: [
      {
        prompt:
          'The Node.js download page can offer more than one version. Which one should you install for this course?',
        options: [
          { id: 'a', text: 'The oldest version you can find, because old software is more stable' },
          { id: 'b', text: 'The LTS (long-term support) version' },
          { id: 'c', text: 'Any version: they all behave the same' },
          {
            id: 'd',
            text: 'A preview version that is still being tested, to get new features first',
          },
        ],
      },
    ],
  },

  // Lesson 5: first program
  {
    id: 'q-predict-string-number',
    version: 1,
    kind: 'predict-output',
    competencyIds: ['first-programs'],
    variants: [
      { prompt: 'What does this program print?', code: 'console.log("2 + 3");' },
      { prompt: 'What does this program print?', code: 'console.log(2 + 3);' },
    ],
  },
  {
    id: 'q-predict-two-lines',
    version: 1,
    kind: 'predict-output',
    competencyIds: ['first-programs'],
    variants: [
      {
        prompt: 'What does this program print? Put each printed line on its own line.',
        code: 'console.log("Login");\nconsole.log("passed");',
      },
    ],
  },
  {
    id: 'q-comment-effect',
    version: 1,
    kind: 'single',
    competencyIds: ['first-programs'],
    variants: [
      {
        prompt: 'What does this program print?',
        code: '// console.log("Hi");',
        options: [
          { id: 'a', text: '`Hi`' },
          { id: 'b', text: 'Nothing: the whole line is a comment, so JavaScript skips it' },
          { id: 'c', text: '`console.log("Hi");`' },
          { id: 'd', text: 'An error, because the line starts with `//`' },
        ],
      },
    ],
  },
  {
    id: 'q-error-meaning',
    version: 1,
    kind: 'single',
    competencyIds: ['first-programs'],
    variants: [
      {
        prompt:
          'Your program stops with the error message shown below. What is the most likely cause?',
        code: 'ReferenceError: consle is not defined',
        options: [
          { id: 'a', text: 'The text inside the quotes is wrong' },
          { id: 'b', text: 'A closing bracket `)` is missing' },
          { id: 'c', text: 'The word `console` is misspelled' },
          { id: 'd', text: 'Node.js is not installed correctly' },
        ],
      },
    ],
  },
];

/** Questions used only by the module assessment. */
const assessmentQuestions: QuestionDefinition[] = [
  {
    id: 'q-assess-automation',
    version: 1,
    kind: 'multi',
    competencyIds: ['automation-concepts'],
    variants: [
      {
        prompt: 'Which of these tasks are a good fit for test automation?',
        options: [
          { id: 'a', text: 'Re-checking the same login steps on every new version of an app' },
          { id: 'b', text: 'Deciding whether a new page design looks pleasant' },
          { id: 'c', text: 'Running hundreds of checks quickly and the same way every time' },
          { id: 'd', text: 'Comparing actual results with expected results automatically' },
        ],
      },
    ],
  },
  {
    id: 'q-assess-path',
    version: 1,
    kind: 'single',
    competencyIds: ['files-and-paths'],
    variants: [
      {
        prompt:
          'You are in the folder `/home/sam/projects`. Which relative path points to the file `/home/sam/notes.txt`?',
        options: [
          { id: 'a', text: '`notes.txt`' },
          { id: 'b', text: '`../notes.txt`' },
          { id: 'c', text: '`/notes.txt`' },
          { id: 'd', text: '`projects/notes.txt`' },
        ],
      },
      {
        prompt:
          'You are in the folder `/home/sam`. Which relative path points to the file `/home/sam/projects/app/index.js`?',
        options: [
          { id: 'a', text: '`../projects/app/index.js`' },
          { id: 'b', text: '`/projects/app/index.js`' },
          { id: 'c', text: '`app/index.js`' },
          { id: 'd', text: '`projects/app/index.js`' },
        ],
      },
    ],
  },
  {
    id: 'q-assess-cd',
    version: 1,
    kind: 'predict-output',
    competencyIds: ['terminal-basics'],
    variants: [
      { prompt: CD_PROMPT, code: session('/home/learner', ['mkdir demo', 'cd demo', 'pwd']) },
      {
        prompt: CD_PROMPT,
        code: session('/home/learner/projects', ['cd ..', 'cd Documents', 'pwd']),
      },
    ],
  },
  {
    id: 'q-assess-node-run',
    version: 1,
    kind: 'fill-in',
    competencyIds: ['node-setup'],
    variants: [
      {
        prompt:
          'Your terminal is in the folder that contains the file `report.js`. Type the command that runs this file with Node.js.',
      },
    ],
  },
  {
    id: 'q-assess-output',
    version: 1,
    kind: 'predict-output',
    competencyIds: ['first-programs'],
    variants: [
      {
        prompt: 'What does this program print? Put each printed line on its own line.',
        code: 'console.log("10 + 5");\nconsole.log(10 + 5);',
      },
      {
        prompt: 'What does this program print? Put each printed line on its own line.',
        code: 'console.log(7);\n// console.log(8);\nconsole.log("done");',
      },
    ],
  },
  {
    id: 'q-assess-error',
    version: 1,
    kind: 'single',
    competencyIds: ['first-programs'],
    variants: [
      {
        prompt: 'This program has a mistake. Which kind of error does it cause?',
        code: 'console.log("Saved);',
        options: ERROR_KIND_OPTIONS,
      },
      {
        prompt: 'This program has a mistake. Which kind of error does it cause?',
        code: 'Console.log("Saved");',
        options: ERROR_KIND_OPTIONS,
      },
    ],
  },
];

export const gettingStartedQuestions: QuestionDefinition[] = [
  ...lessonQuestions,
  ...assessmentQuestions,
];
