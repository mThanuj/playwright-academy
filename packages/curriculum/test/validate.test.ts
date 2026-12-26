import { describe, expect, it } from 'vitest';
import { assembleContent, validateCurriculum, type AssembledContent } from '../src/index.ts';
import { fixtureContent } from './fixtures/content/index.ts';
import { fixtureGrading } from './fixtures/content/grading.ts';

const base = (): AssembledContent => {
  const { assembled, errors } = assembleContent(fixtureContent, fixtureGrading);
  expect(errors).toEqual([]);
  return structuredClone(assembled!);
};
const errorsAfter = (mutate: (c: AssembledContent) => void) => {
  const c = base();
  mutate(c);
  return validateCurriculum(c).join('\n');
};

describe('validateCurriculum', () => {
  it('accepts the fixture', () => {
    expect(validateCurriculum(base())).toEqual([]);
  });

  it.each<[string, (c: AssembledContent) => void, RegExp]>([
    [
      'duplicate lesson ids',
      (c) => {
        c.lessons[1]!.id = 'fx-lesson-a';
      },
      /Duplicate lesson id "fx-lesson-a"/,
    ],
    [
      'duplicate exercise ids',
      (c) => {
        c.exercises[1]!.id = 'fx-quiz-a';
      },
      /Duplicate exercise id "fx-quiz-a"/,
    ],
    [
      'unknown phase',
      (c) => {
        c.modules[0]!.phaseId = 'nope';
      },
      /Module "fx-module-1" refers to unknown phase "nope"/,
    ],
    [
      'unknown competency on a lesson',
      (c) => {
        c.lessons[0]!.competencyIds = ['nope'];
      },
      /Lesson "fx-lesson-a" refers to unknown competency "nope"/,
    ],
    [
      'unknown prerequisite',
      (c) => {
        c.modules[1]!.prerequisiteModuleIds = ['nope'];
      },
      /Module "fx-module-2" lists unknown prerequisite module "nope"/,
    ],
    [
      'a prerequisite cycle',
      (c) => {
        c.modules[0]!.prerequisiteModuleIds = ['fx-module-2'];
      },
      /Module prerequisites form a cycle: fx-module-1 -> fx-module-2 -> fx-module-1/,
    ],
    [
      'an embedded unknown exercise',
      (c) => {
        c.lessons[0]!.steps[1]!.blocks = [{ type: 'exercise', exerciseId: 'nope' }];
      },
      /Lesson "fx-lesson-a" step 2 embeds unknown exercise "nope"/,
    ],
    [
      'an unused exercise',
      (c) => {
        c.lessons[0]!.steps[1]!.blocks = [{ type: 'markdown', markdown: 'x' }];
      },
      /Exercise "fx-quiz-a" is not used by any lesson or assessment/,
    ],
    [
      'too few hints on code',
      (c) => {
        c.exercises[1]!.hints = ['one'];
      },
      /Exercise "fx-js-hello" needs at least 2 hints \(it has 1\)/,
    ],
    [
      'a missing grader',
      (c) => {
        c.graders = c.graders.filter((g) => g.exerciseId !== 'fx-js-hello');
      },
      /Exercise "fx-js-hello" has no grader/,
    ],
    [
      'a grader for an unknown exercise',
      (c) => {
        c.graders[0]!.exerciseId = 'nope';
      },
      /Grader refers to unknown exercise "nope"/,
    ],
    [
      'a grader on a quiz',
      (c) => {
        c.graders.push({
          exerciseId: 'fx-quiz-a',
          cases: [
            {
              id: 'x',
              criterionId: 'score',
              kind: 'stdout',
              description: 'x',
              expectedLines: [],
              match: 'exact',
            },
          ],
        });
      },
      /Grader for "fx-quiz-a" is not allowed: only js-code exercises have graders/,
    ],
    [
      'a case for an unknown criterion',
      (c) => {
        c.graders[0]!.cases[0]!.criterionId = 'nope';
      },
      /Grader for "fx-js-hello" case "hello" refers to unknown criterion "nope"/,
    ],
    [
      'an unchecked criterion',
      (c) => {
        (
          c.exercises[1] as { acceptanceCriteria: { id: string; text: string }[] }
        ).acceptanceCriteria.push({ id: 'extra', text: 'Extra' });
      },
      /Acceptance criterion "extra" of exercise "fx-js-hello" is not checked by any grader case/,
    ],
    [
      'an unknown quiz question',
      (c) => {
        (c.exercises[0] as { questionIds: string[] }).questionIds.push('nope');
      },
      /Quiz "fx-quiz-a" refers to unknown question "nope"/,
    ],
    [
      'a question without a key',
      (c) => {
        c.questionKeys = c.questionKeys.filter((k) => k.questionId !== 'fx-q-fill');
      },
      /Question "fx-q-fill" has no answer key/,
    ],
    [
      'a key variant-count mismatch',
      (c) => {
        c.questionKeys[0]!.variants.pop();
      },
      /Answer key for "fx-q-single" has 1 variants but the question has 2/,
    ],
    [
      'too few options',
      (c) => {
        c.questions[0]!.variants[0]!.options = [{ id: 'b', text: 'B' }];
      },
      /Question "fx-q-single" variant 0 needs at least 2 options/,
    ],
    [
      'an unknown correct option',
      (c) => {
        c.questionKeys[0]!.variants[0]!.correct = ['z'];
      },
      /Answer key for "fx-q-single" variant 0 marks unknown option "z" as correct/,
    ],
    [
      'two correct options on single choice',
      (c) => {
        c.questionKeys[0]!.variants[0]!.correct = ['a', 'b'];
      },
      /Single-choice question "fx-q-single" variant 0 must have exactly one correct option \(has 2\)/,
    ],
    [
      'a missing option explanation',
      (c) => {
        delete c.questionKeys[0]!.variants[0]!.optionExplanations!['a'];
      },
      /Answer key for "fx-q-single" variant 0 is missing an explanation for option "a"/,
    ],
    [
      'options on fill-in',
      (c) => {
        c.questions[2]!.variants[0]!.options = [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ];
      },
      /Question "fx-q-fill" \(fill-in\) must not have options/,
    ],
    [
      'predict-output without code',
      (c) => {
        delete c.questions[4]!.variants[0]!.code;
      },
      /Predict-output question "fx-q-assess-predict" variant 0 needs a code snippet/,
    ],
    [
      'a quiz in an assessment',
      (c) => {
        c.modules[0]!.assessment!.exerciseIds.push('fx-quiz-a');
      },
      /Assessment "fx-assessment-1" can only include js-code exercises; "fx-quiz-a" is a quiz/,
    ],
    [
      'an empty assessment',
      (c) => {
        c.modules[0]!.assessment!.questionIds = [];
        c.modules[0]!.assessment!.exerciseIds = [];
      },
      /Assessment "fx-assessment-1" has no questions or exercises/,
    ],
    [
      'a code lesson without review',
      (c) => {
        c.lessons[1]!.steps = c.lessons[1]!.steps.filter((s) => s.kind !== 'review');
      },
      /Lesson "fx-lesson-b" has code exercises, so it needs guided, challenge and review steps \(missing: review\)/,
    ],
    [
      'a lesson without learn',
      (c) => {
        c.lessons[2]!.steps[0]!.kind = 'apply';
      },
      /Lesson "fx-lesson-c" needs at least one Learn step/,
    ],
    [
      'an unused question',
      (c) => {
        (c.exercises[0] as { questionIds: string[] }).questionIds = ['fx-q-single', 'fx-q-multi'];
      },
      /Question "fx-q-fill" is not used by any quiz or assessment/,
    ],
    [
      'duplicate lesson order',
      (c) => {
        c.modules[0]!.lessons[1]!.order = 1;
      },
      /Module "fx-module-1" has two lessons with order 1/,
    ],
    [
      'duplicate option ids',
      (c) => {
        c.questions[1]!.variants[0]!.options![1]!.id = 'a';
      },
      /Question "fx-q-multi" variant 0 has duplicate option id "a"/,
    ],
    [
      'a duplicate acceptance-criterion id within one exercise',
      (c) => {
        (
          c.exercises[1] as { acceptanceCriteria: { id: string; text: string }[] }
        ).acceptanceCriteria.push({ id: 'prints-hello', text: 'Also prints Hello' });
      },
      /Duplicate acceptance criterion id "prints-hello" in exercise "fx-js-hello"\./,
    ],
    [
      'the same question twice in one quiz',
      (c) => {
        (c.exercises[0] as { questionIds: string[] }).questionIds.push('fx-q-single');
      },
      /Duplicate question id "fx-q-single" in quiz "fx-quiz-a"\./,
    ],
    [
      'the same question twice in an assessment',
      (c) => {
        c.modules[0]!.assessment!.questionIds.push('fx-q-assess-single');
      },
      /Duplicate question id "fx-q-assess-single" in assessment "fx-assessment-1"\./,
    ],
    [
      'the same exercise twice in an assessment',
      (c) => {
        c.modules[0]!.assessment!.exerciseIds.push('fx-js-assess');
      },
      /Duplicate exercise id "fx-js-assess" in assessment "fx-assessment-1"\./,
    ],
    [
      'a duplicate grader case id',
      (c) => {
        c.graders[0]!.cases.push({ ...c.graders[0]!.cases[0]! });
      },
      /Duplicate grader case id "hello" in the grader for "fx-js-hello"\./,
    ],
  ])('reports %s', (_name, mutate, pattern) => {
    expect(errorsAfter(mutate)).toMatch(pattern);
  });
});
