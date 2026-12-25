import type { FsNode } from '../widgets/terminal-sim/engine.ts';

export const HOME = '/home/learner';
export const practiceTree: FsNode = {
  type: 'dir',
  children: {
    home: {
      type: 'dir',
      children: {
        learner: {
          type: 'dir',
          children: {
            Documents: { type: 'dir', children: { 'notes.txt': { type: 'file' } } },
            projects: {
              type: 'dir',
              children: {
                'playwright-practice': {
                  type: 'dir',
                  children: {
                    'package.json': { type: 'file' },
                    tests: { type: 'dir', children: { 'login.spec.js': { type: 'file' } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};
