import { describe, expect, it } from 'vitest';
import { createTerminal, runCommand } from '../src/widgets/terminal-sim/engine.ts';

const run = (cmds: string[]) => {
  let state = createTerminal();
  const outputs: string[][] = [];
  for (const c of cmds) {
    const r = runCommand(state, c);
    state = r.state;
    outputs.push(r.output);
  }
  return { state, outputs };
};

describe('terminal engine', () => {
  it('starts in the home folder', () => {
    expect(run(['pwd']).outputs[0]).toEqual(['/home/learner']);
  });
  it('lists folders with a trailing slash, sorted', () => {
    expect(run(['ls']).outputs[0]).toEqual(['Documents/', 'projects/']);
    expect(run(['ls projects/playwright-practice']).outputs[0]).toEqual(['package.json', 'tests/']);
  });
  it('changes folders with relative, nested, .., ., ~ and absolute paths', () => {
    expect(run(['cd projects', 'cd playwright-practice', 'cd ..', 'pwd']).outputs[3]).toEqual([
      '/home/learner/projects',
    ]);
    expect(run(['cd projects/playwright-practice/tests', 'cd ../..', 'pwd']).outputs[2]).toEqual([
      '/home/learner/projects',
    ]);
    expect(run(['cd /home/learner/Documents', 'cd .', 'pwd']).outputs[2]).toEqual([
      '/home/learner/Documents',
    ]);
    expect(run(['cd projects', 'cd ~', 'pwd']).outputs[2]).toEqual(['/home/learner']);
    expect(run(['cd projects', 'cd', 'pwd']).outputs[2]).toEqual(['/home/learner']);
    expect(run(['cd ..', 'cd ..', 'cd ..', 'pwd']).outputs[3]).toEqual(['/']);
  });
  it('explains missing folders, files, and case mistakes', () => {
    expect(run(['cd nope']).outputs[0]).toEqual(['cd: no such file or directory: nope']);
    expect(run(['cd Documents/notes.txt']).outputs[0]).toEqual([
      'cd: not a directory: Documents/notes.txt',
    ]);
    expect(run(['cd documents']).outputs[0]).toEqual([
      'cd: no such file or directory: documents',
      'Tip: capital letters matter. Did you mean "Documents"?',
    ]);
  });
  it('creates folders and refuses duplicates', () => {
    const r = run(['mkdir reports', 'ls', 'mkdir reports', 'mkdir']);
    expect(r.outputs[1]).toEqual(['Documents/', 'projects/', 'reports/']);
    expect(r.outputs[2]).toEqual(['mkdir: reports: File exists']);
    expect(r.outputs[3]).toEqual(['mkdir: missing folder name. Example: mkdir reports']);
  });
  it('does not mutate the previous state', () => {
    const s0 = createTerminal();
    runCommand(s0, 'mkdir x');
    expect(runCommand(s0, 'ls').output).toEqual(['Documents/', 'projects/']);
  });
  it('supports clear, help, empty input and unknown commands', () => {
    expect(runCommand(createTerminal(), 'clear').clear).toBe(true);
    expect(runCommand(createTerminal(), 'help').output.join('\n')).toMatch(
      /pwd.*ls.*cd.*mkdir.*clear/s,
    );
    expect(runCommand(createTerminal(), '   ').output).toEqual([]);
    expect(runCommand(createTerminal(), 'rm -rf /').output).toEqual([
      'command not found: rm. Type help to see the commands this practice terminal knows.',
    ]);
  });
});
