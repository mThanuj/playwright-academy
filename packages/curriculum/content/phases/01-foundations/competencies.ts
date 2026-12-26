import type { Competency } from '@academy/shared';

export const foundationsCompetencies: Competency[] = [
  {
    id: 'automation-concepts',
    title: 'Test automation concepts',
    description:
      'Explain what a program, a test and test automation are, and what a tool like Playwright can and cannot do.',
    phaseId: 'foundations',
  },
  {
    id: 'files-and-paths',
    title: 'Files, folders and paths',
    description:
      'Find files and folders in the folder tree and write absolute and relative paths to them.',
    phaseId: 'foundations',
  },
  {
    id: 'terminal-basics',
    title: 'Terminal basics',
    description:
      'Use a terminal to see where you are, list what is there, move between folders and create new ones.',
    phaseId: 'foundations',
  },
  {
    id: 'node-setup',
    title: 'Running JavaScript with Node.js',
    description:
      'Install Node.js, check which version is installed, and run a JavaScript file from the terminal.',
    phaseId: 'foundations',
  },
  {
    id: 'first-programs',
    title: 'Writing first programs',
    description:
      'Write short JavaScript programs that print text and numbers, and use error messages to fix them.',
    phaseId: 'foundations',
  },
];
