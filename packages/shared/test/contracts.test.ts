import { describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  BlockSchema,
  EvaluationResultSchema,
  IdSchema,
  PublicExerciseSchema,
  QuestionDefinitionSchema,
  QuestionKeySchema,
  SandboxOutcomeSchema,
  SubmissionRequestSchema,
  LessonProgressUpdateSchema,
  DIAGRAM_NAMES,
  WIDGET_NAMES,
} from '../src/index.ts';

describe('IdSchema', () => {
  it('accepts kebab-case', () => {
    expect(IdSchema.parse('js-first-program-01')).toBe('js-first-program-01');
  });
  it.each(['Hello', 'with space', 'trailing-', '-leading', 'double--dash', ''])(
    'rejects %j',
    (bad) => {
      expect(IdSchema.safeParse(bad).success).toBe(false);
    },
  );
});

describe('BlockSchema', () => {
  it('accepts every block type', () => {
    const blocks = [
      { type: 'markdown', markdown: 'Hi' },
      { type: 'callout', tone: 'tip', markdown: 'Tip' },
      { type: 'example', language: 'js', code: 'console.log(1)', runnable: true },
      { type: 'diagram', name: DIAGRAM_NAMES[0] },
      { type: 'widget', name: WIDGET_NAMES[0] },
      { type: 'exercise', exerciseId: 'ex-1' },
    ];
    for (const b of blocks) expect(BlockSchema.safeParse(b).success).toBe(true);
  });
  it('rejects unknown diagram names', () => {
    expect(BlockSchema.safeParse({ type: 'diagram', name: 'nope' }).success).toBe(false);
  });
});

describe('PublicExerciseSchema', () => {
  const base = {
    id: 'ex-1',
    version: 1,
    title: 'T',
    prompt: 'P',
    difficulty: 1,
    competencyIds: ['c-1'],
    acceptanceCriteria: [{ id: 'prints-hello', text: 'Prints Hello' }],
    hintCount: 2,
  };
  it('discriminates js-code and quiz', () => {
    expect(
      PublicExerciseSchema.parse({ ...base, kind: 'js-code', language: 'js', starterCode: '' })
        .kind,
    ).toBe('js-code');
    expect(
      PublicExerciseSchema.parse({ ...base, kind: 'quiz', questionIds: ['q-1'], passPercent: 80 })
        .kind,
    ).toBe('quiz');
  });
  it('requires at least one acceptance criterion', () => {
    expect(
      PublicExerciseSchema.safeParse({
        ...base,
        acceptanceCriteria: [],
        kind: 'js-code',
        language: 'js',
        starterCode: '',
      }).success,
    ).toBe(false);
  });
});

describe('questions', () => {
  it('requires at least one variant', () => {
    expect(
      QuestionDefinitionSchema.safeParse({
        id: 'q-1',
        version: 1,
        kind: 'single',
        competencyIds: ['c'],
        variants: [],
      }).success,
    ).toBe(false);
  });
  it('accepts a key with option explanations', () => {
    const key = {
      questionId: 'q-1',
      variants: [
        { correct: ['a'], optionExplanations: { a: 'yes', b: 'no' }, explanation: 'because' },
      ],
    };
    expect(QuestionKeySchema.parse(key).variants[0]?.correct).toEqual(['a']);
  });
});

describe('SandboxOutcomeSchema', () => {
  it('accepts a timeout outcome with partial logs', () => {
    const o = {
      kind: 'timeout',
      logs: [{ stream: 'stdout', text: '1' }],
      durationMs: 3001,
      truncated: false,
    };
    expect(SandboxOutcomeSchema.parse(o).kind).toBe('timeout');
  });
});

describe('EvaluationResultSchema', () => {
  it('round-trips a minimal failed result', () => {
    const r = {
      status: 'failed',
      score: { percent: 0, breakdown: [{ category: 'correctness', earned: 0, possible: 1 }] },
      requirements: [
        {
          criterionId: 'prints-hello',
          text: 'Prints Hello',
          status: 'not-met',
          message: 'Line 1 is different.',
        },
      ],
      errors: [],
      logs: [],
      findings: [],
      recommendations: [],
      limitations: ['Code style is not evaluated.'],
    };
    expect(EvaluationResultSchema.parse(r)).toEqual(r);
  });
  it('rejects percent above 100', () => {
    expect(
      EvaluationResultSchema.safeParse({
        status: 'passed',
        score: { percent: 101, breakdown: [] },
        requirements: [],
        errors: [],
        logs: [],
        findings: [],
        recommendations: [],
        limitations: [],
      }).success,
    ).toBe(false);
  });
});

describe('API requests', () => {
  it('limits code size to 50 000 characters', () => {
    expect(
      SubmissionRequestSchema.safeParse({ kind: 'code', code: 'x'.repeat(50_001) }).success,
    ).toBe(false);
  });
  it('caps heartbeat deltas at 60 seconds', () => {
    expect(LessonProgressUpdateSchema.safeParse({ timeSpentDeltaSec: 61 }).success).toBe(false);
    expect(LessonProgressUpdateSchema.safeParse({ timeSpentDeltaSec: 30 }).success).toBe(true);
  });
  it('parses the error envelope', () => {
    expect(ApiErrorSchema.parse({ error: { code: 'NOT_FOUND', message: 'x' } }).error.code).toBe(
      'NOT_FOUND',
    );
  });
});
