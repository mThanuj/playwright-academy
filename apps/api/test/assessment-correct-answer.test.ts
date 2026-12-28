import request from './request.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadDefaultCurriculum } from '@academy/curriculum';
import { AssessmentResultResponseSchema, AssessmentStartResponseSchema } from '@academy/shared';
import { createApp } from '../src/app.ts';
import { createPrisma, runMigrations } from '../src/db.ts';
import { explanationWithAnswer } from '../src/grading/assessments.ts';
import { appPorts, fakeRunner } from './helpers.ts';

describe('explanationWithAnswer', () => {
  it('keeps a one-line answer in the sentence, as before', () => {
    expect(explanationWithAnswer('Because.', ['node report.js'])).toBe(
      'Because. Correct answer: node report.js.',
    );
    expect(explanationWithAnswer('Because.', ['`a`', '`b`'])).toBe(
      'Because. Correct answer: `a`, `b`.',
    );
  });
  it('puts an answer that spans lines in a fenced block, so each line stays on its own line', () => {
    expect(explanationWithAnswer('Because.', ['Login\npassed'])).toBe(
      'Because.\n\nCorrect answer:\n\n```\nLogin\npassed\n```',
    );
  });
  it('also fences an answer with Windows line endings', () => {
    expect(explanationWithAnswer('Because.', ['a\r\nb'])).toContain('```\na\r\nb\n```');
  });
  it('uses a longer fence when the answer itself holds backticks', () => {
    const out = explanationWithAnswer('Because.', ['x\n```\ny']);
    expect(out).toBe('Because.\n\nCorrect answer:\n\n````\nx\n```\ny\n````');
  });
});

// The real curriculum, with a fake runner: the question variants and answer keys under test are
// the ones the learner meets.
let dir: string;
let ctx: { app: ReturnType<typeof createApp>; db: ReturnType<typeof createPrisma> };
const curriculum = loadDefaultCurriculum();
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'academy-api-'));
  const databaseUrl = `file:${join(dir, 'test.db')}`;
  runMigrations(databaseUrl);
  const db = createPrisma(databaseUrl);
  const app = createApp({
    db,
    curriculum,
    runner: fakeRunner(() => ({})),
    ...appPorts,
    random: () => 0,
    now: () => new Date(),
  });
  ctx = { app, db };
});
afterEach(async () => {
  await ctx.db.$disconnect();
  await rm(dir, { recursive: true, force: true });
});

async function wrongAttempt(answers: Record<string, string>) {
  const start = AssessmentStartResponseSchema.parse(
    (await request(ctx.app).post('/api/assessments/getting-started-assessment/attempts').send({}))
      .body,
  );
  const res = await request(ctx.app)
    .post(`/api/assessments/attempts/${start.attemptId}/submit`)
    .send({
      answers: start.questions.map((q) => ({
        questionId: q.id,
        variantIndex: q.variantIndex,
        answer: [answers[q.id] ?? 'wrong'],
      })),
      code: {},
    })
    .expect(200);
  return { start, result: AssessmentResultResponseSchema.parse(res.body) };
}

describe('assessment results show the correct answer', () => {
  it('shows a predicted output of two lines on two lines (fenced), for the variant the learner got', async () => {
    const { start, result } = await wrongAttempt({});
    const q = start.questions.find((x) => x.id === 'q-assess-output')!;
    const key = curriculum.keyByQuestionId.get('q-assess-output')!.variants[q.variantIndex]!;
    const answer = key.correct[0]!;
    expect(answer).toContain('\n'); // the content really has a multi-line answer
    const item = result.items.find((i) => i.itemId === 'q-assess-output')!;
    expect(item.correct).toBe(false);
    expect(item.explanation).toContain(`Correct answer:\n\n\`\`\`\n${answer}\n\`\`\``);
    // the author's explanation still comes first
    expect(item.explanation.startsWith(key.explanation)).toBe(true);
    // and the one-line sentence form is not left behind
    expect(item.explanation).not.toContain(`Correct answer: ${answer.split('\n')[0]}`);
  });

  it('leaves a one-line answer in the sentence', async () => {
    const { result } = await wrongAttempt({});
    const item = result.items.find((i) => i.itemId === 'q-assess-node-run')!;
    expect(item.explanation).toMatch(/ Correct answer: node report\.js\.$/);
    expect(item.explanation).not.toContain('```');
  });
});
