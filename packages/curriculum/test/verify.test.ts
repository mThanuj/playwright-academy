import { describe, expect, it } from 'vitest';
import { createSandbox } from '@academy/sandbox';
import { verifyCurriculum } from '../src/index.ts';
import { loadFixtureCurriculum } from '../src/testing.ts';

describe('verifyCurriculum (real sandbox)', () => {
  const runner = createSandbox({ maxConcurrent: 4 });

  it('accepts the fixture', async () => {
    expect(await verifyCurriculum(loadFixtureCurriculum(), runner)).toEqual([]);
  });

  it('flags a reference solution that fails', async () => {
    const c = loadFixtureCurriculum();
    const ex = c.exerciseById.get('fx-js-hello')!;
    if (ex.kind !== 'js-code') throw new Error('fixture changed');
    ex.referenceSolution.code = 'console.log("Helo")';
    expect((await verifyCurriculum(c, runner)).join('\n')).toMatch(
      /Reference solution for "fx-js-hello" does not pass its grader/,
    );
  });

  it('flags starter code that already passes', async () => {
    const c = loadFixtureCurriculum();
    const ex = c.exerciseById.get('fx-js-hello')!;
    if (ex.kind !== 'js-code') throw new Error('fixture changed');
    ex.starterCode = 'console.log("Hello")';
    expect((await verifyCurriculum(c, runner)).join('\n')).toMatch(
      /Starter code for "fx-js-hello" already passes its grader/,
    );
  });

  it('flags an answer key the grader rejects', async () => {
    const c = loadFixtureCurriculum();
    c.keyByQuestionId.get('fx-q-assess-predict')!.variants[0]!.correct = [' '];
    expect((await verifyCurriculum(c, runner)).join('\n')).toMatch(
      /Answer key for question "fx-q-assess-predict" variant 0 is not accepted by the grader/,
    );
  });
});
