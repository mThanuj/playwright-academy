import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  assembleContent,
  CurriculumError,
  loadCurriculum,
  pickVariant,
  resolveQuestion,
  toPublicExercise,
} from '../src/index.ts';
import { loadFixtureCurriculum } from '../src/testing.ts';
import { fixtureContent } from './fixtures/content/index.ts';
import { fixtureGrading } from './fixtures/content/grading.ts';

describe('loadCurriculum', () => {
  const c = loadFixtureCurriculum();

  it('orders modules and lessons along the default path', () => {
    expect(c.modules.map((m) => m.id)).toEqual(['fx-module-1', 'fx-module-2']);
    expect(c.lessons.map((l) => l.id)).toEqual(['fx-lesson-a', 'fx-lesson-b', 'fx-lesson-c']);
    expect(c.moduleById.get('fx-module-1')?.lessonIds).toEqual(['fx-lesson-a', 'fx-lesson-b']);
    expect(c.moduleById.get('fx-module-1')?.assessmentId).toBe('fx-assessment-1');
  });

  it('parses lesson steps from Markdown and sets moduleId', () => {
    const b = c.lessonById.get('fx-lesson-b')!;
    expect(b.moduleId).toBe('fx-module-1');
    expect(b.steps.map((s) => s.kind)).toEqual([
      'learn',
      'observe',
      'guided',
      'challenge',
      'review',
    ]);
  });

  it('indexes graders, keys, assessments, references and exercise lessons', () => {
    expect(c.graderByExerciseId.get('fx-js-hello')?.cases).toHaveLength(1);
    expect(c.keyByQuestionId.get('fx-q-multi')?.variants[0]?.correct).toEqual(['a', 'c']);
    expect(c.assessmentById.get('fx-assessment-1')?.moduleId).toBe('fx-module-1');
    expect(c.referenceBySlug.get('fx-reference')?.markdown).toContain('Reference text.');
    expect(c.lessonIdByExerciseId.get('fx-js-hello')).toBe('fx-lesson-b');
    expect(c.lessonIdByExerciseId.has('fx-js-assess')).toBe(false);
  });

  it('computes a stable 12-character version', () => {
    expect(c.version).toMatch(/^[0-9a-f]{12}$/);
    expect(loadFixtureCurriculum().version).toBe(c.version);
  });

  it('throws CurriculumError listing every problem', () => {
    const broken = structuredClone(fixtureContent);
    broken.modules[0]!.phaseId = 'nope';
    broken.modules[0]!.lessons[0]!.file = 'lessons/missing.md';
    try {
      loadCurriculum(broken, fixtureGrading);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(CurriculumError);
      const text = (e as CurriculumError).errors.join('\n');
      expect(text).toMatch(/Lesson "fx-lesson-a": cannot read lessons\/missing\.md/);
    }
  });

  it('reports schema problems with their path', () => {
    const broken = structuredClone(fixtureContent) as unknown as { phases: { title: string }[] };
    broken.phases[0]!.title = '';
    expect(() => loadCurriculum(broken, fixtureGrading)).toThrow(/content\.phases\.0\.title/);
  });

  it('gives the same version for a Windows (CRLF) checkout', () => {
    const crlf = (p: string) => readFileSync(p, 'utf8').replace(/\n/g, '\r\n');
    const fromCrlf = loadCurriculum(fixtureContent, fixtureGrading, crlf);
    expect(fromCrlf.version).toBe(c.version);
    expect(fromCrlf.referenceBySlug.get('fx-reference')?.markdown).not.toContain('\r');
  });
});

describe('assembleContent lesson schema backstop', () => {
  // Swap in a different Markdown body for lesson A; every other file is read as usual.
  const withLessonA = (markdown: string) =>
    assembleContent(fixtureContent, fixtureGrading, (p) =>
      p.endsWith('lesson-a.md') ? markdown : readFileSync(p, 'utf8'),
    ).errors;

  it('accepts the fixture lessons', () => {
    expect(assembleContent(fixtureContent, fixtureGrading).errors).toEqual([]);
  });

  it('reports a lesson with no steps against the shared LessonSchema', () => {
    expect(withLessonA('')).toEqual([
      'Lesson "fx-lesson-a" (lessons/lesson-a.md): steps: Too small: expected array to have >=1 items',
    ]);
  });

  it('reports block problems the parser lets through, with the step and block index', () => {
    const errors = withLessonA(
      '## Learn: Intro\n\nHello.\n\n## Guided practice: Quiz\n\n```exercise\nNot An Id\n```\n',
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(
      /^Lesson "fx-lesson-a" \(lessons\/lesson-a\.md\): steps\[1\]\.blocks\[0\]\.exerciseId: IDs must be lowercase kebab-case/,
    );
  });
});

describe('public projections', () => {
  const c = loadFixtureCurriculum();
  it('strips hints and solutions from exercises', () => {
    const pub = toPublicExercise(c.exerciseById.get('fx-js-hello')!);
    expect(pub).toMatchObject({
      kind: 'js-code',
      hintCount: 2,
      starterCode: '// Print Hello below\n',
    });
    expect(pub).not.toHaveProperty('hints');
    expect(pub).not.toHaveProperty('referenceSolution');
  });
  it('resolves one question variant without answers', () => {
    const q = resolveQuestion(c.questionById.get('fx-q-single')!, 1);
    expect(q).toEqual({
      id: 'fx-q-single',
      kind: 'single',
      variantIndex: 1,
      prompt: 'Variant 1: pick A',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
      competencyIds: ['fx-comp-a'],
    });
    expect(() => resolveQuestion(c.questionById.get('fx-q-single')!, 2)).toThrow();
  });
  it('picks variants deterministically within range', () => {
    expect(pickVariant(42, 'q', 3)).toBe(pickVariant(42, 'q', 3));
    const seen = new Set(
      Array.from({ length: 50 }, (_, seed) => pickVariant(seed, 'fx-q-single', 2)),
    );
    expect(seen).toEqual(new Set([0, 1]));
    expect(pickVariant(7, 'q', 1)).toBe(0);
  });
});
