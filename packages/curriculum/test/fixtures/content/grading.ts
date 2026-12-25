import type { GradingSource } from '../../../src/schema.ts';

export const fixtureGrading: GradingSource = {
  graders: [
    {
      exerciseId: 'fx-js-hello',
      cases: [
        {
          id: 'hello',
          criterionId: 'prints-hello',
          kind: 'stdout',
          description: 'Prints Hello',
          expectedLines: ['Hello'],
          match: 'exact',
        },
      ],
    },
    {
      exerciseId: 'fx-js-assess',
      cases: [
        {
          id: 'a-b',
          criterionId: 'prints-a-b',
          kind: 'stdout',
          description: 'Prints A then B',
          expectedLines: ['A', 'B'],
          match: 'exact',
        },
      ],
    },
  ],
  questionKeys: [
    {
      questionId: 'fx-q-single',
      variants: [
        {
          correct: ['b'],
          optionExplanations: { a: 'A is wrong here.', b: 'B is right.' },
          explanation: 'Variant 0 wants B.',
        },
        {
          correct: ['a'],
          optionExplanations: { a: 'A is right.', b: 'B is wrong here.' },
          explanation: 'Variant 1 wants A.',
        },
      ],
    },
    {
      questionId: 'fx-q-multi',
      variants: [
        {
          correct: ['a', 'c'],
          optionExplanations: { a: 'A yes.', b: 'B no.', c: 'C yes.' },
          explanation: 'A and C.',
        },
      ],
    },
    {
      questionId: 'fx-q-fill',
      variants: [{ correct: ['pwd'], explanation: 'pwd prints the working directory.' }],
    },
    {
      questionId: 'fx-q-assess-single',
      variants: [
        {
          correct: ['yes'],
          optionExplanations: { yes: 'Correct for variant 0.', no: 'Not for variant 0.' },
          explanation: 'Variant 0: yes.',
        },
        {
          correct: ['no'],
          optionExplanations: { yes: 'Not for variant 1.', no: 'Correct for variant 1.' },
          explanation: 'Variant 1: no.',
        },
      ],
    },
    {
      questionId: 'fx-q-assess-predict',
      variants: [{ correct: ['2'], explanation: '1 + 1 is 2.' }],
    },
  ],
};
