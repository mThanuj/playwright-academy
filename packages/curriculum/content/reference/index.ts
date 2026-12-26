import type { ReferencePageDefinition } from '../../src/schema.ts';

const sourceDir = import.meta.dirname;

export const referencePages: ReferencePageDefinition[] = [
  {
    slug: 'terminal-and-node',
    title: 'Terminal and Node.js cheat sheet',
    summary:
      'The terminal commands, path shortcuts, Node.js commands and keyboard tips from the Getting started module, on one page.',
    sourceDir,
    file: 'terminal-and-node.md',
  },
  {
    slug: 'glossary',
    title: 'Glossary',
    summary: 'Plain-English explanations of every term introduced in the lessons, from A to Z.',
    sourceDir,
    file: 'glossary.md',
  },
];
