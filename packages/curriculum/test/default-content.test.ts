import { describe, expect, it } from 'vitest';
import { createSandbox } from '@academy/sandbox';
import { loadDefaultCurriculum, verifyCurriculum } from '../src/index.ts';

describe('shipped curriculum', () => {
  it('loads, validates, and verifies', async () => {
    const c = loadDefaultCurriculum();
    expect(await verifyCurriculum(c, createSandbox({ maxConcurrent: 4 }))).toEqual([]);
  });
});
