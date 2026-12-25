import { describe, expect, it } from 'vitest';
import { solutionAvailability } from '../src/solution-policy.ts';

describe('solutionAvailability', () => {
  it('unlocks without confirmation after passing', () => {
    expect(
      solutionAvailability({ status: 'passed', attempts: 1, hintsRevealed: 0, hintCount: 2 }),
    ).toMatchObject({ available: true, requiresConfirmation: false });
  });
  it('unlocks with confirmation after 3 attempts', () => {
    expect(
      solutionAvailability({ status: 'attempted', attempts: 3, hintsRevealed: 0, hintCount: 2 }),
    ).toMatchObject({ available: true, requiresConfirmation: true });
  });
  it('unlocks with confirmation after all hints', () => {
    expect(
      solutionAvailability({ status: 'attempted', attempts: 1, hintsRevealed: 2, hintCount: 2 }),
    ).toMatchObject({ available: true, requiresConfirmation: true });
  });
  it('stays locked otherwise and explains progress toward unlocking', () => {
    const r = solutionAvailability({
      status: 'attempted',
      attempts: 1,
      hintsRevealed: 1,
      hintCount: 2,
    });
    expect(r.available).toBe(false);
    expect(r.reason).toContain('1/3');
    expect(r.reason).toContain('1/2');
  });
});
