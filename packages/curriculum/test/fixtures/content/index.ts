import type { ContentSource } from '../../../src/schema.ts';

const dir = import.meta.dirname;

export const fixtureContent: ContentSource = {
  phases: [{ id: 'fx-phase', order: 1, title: 'Fixture phase', summary: 'Phase used by tests.' }],
  competencies: [
    { id: 'fx-comp-a', title: 'Competency A', description: 'Quiz skills.', phaseId: 'fx-phase' },
    { id: 'fx-comp-b', title: 'Competency B', description: 'Code skills.', phaseId: 'fx-phase' },
    {
      id: 'fx-comp-c',
      title: 'Competency C',
      description: 'Later module skills.',
      phaseId: 'fx-phase',
    },
  ],
  modules: [
    {
      id: 'fx-module-1',
      phaseId: 'fx-phase',
      order: 1,
      title: 'Fixture module 1',
      summary: 'First module.',
      objectives: ['Learn A and B'],
      competencyIds: ['fx-comp-a', 'fx-comp-b'],
      prerequisiteModuleIds: [],
      estimatedMinutes: 30,
      sourceDir: dir,
      lessons: [
        {
          id: 'fx-lesson-a',
          order: 1,
          title: 'Lesson A',
          summary: 'Quiz lesson.',
          objectives: ['Answer questions'],
          estimatedMinutes: 10,
          competencyIds: ['fx-comp-a'],
          file: 'lessons/lesson-a.md',
        },
        {
          id: 'fx-lesson-b',
          order: 2,
          title: 'Lesson B',
          summary: 'Code lesson.',
          objectives: ['Print Hello'],
          estimatedMinutes: 15,
          competencyIds: ['fx-comp-b'],
          file: 'lessons/lesson-b.md',
        },
      ],
      assessment: {
        id: 'fx-assessment-1',
        title: 'Fixture assessment',
        passPercent: 70,
        questionIds: ['fx-q-assess-single', 'fx-q-assess-predict'],
        exerciseIds: ['fx-js-assess'],
      },
    },
    {
      id: 'fx-module-2',
      phaseId: 'fx-phase',
      order: 2,
      title: 'Fixture module 2',
      summary: 'Second module.',
      objectives: ['Learn C'],
      competencyIds: ['fx-comp-c'],
      prerequisiteModuleIds: ['fx-module-1'],
      estimatedMinutes: 10,
      sourceDir: dir,
      lessons: [
        {
          id: 'fx-lesson-c',
          order: 1,
          title: 'Lesson C',
          summary: 'Reading only.',
          objectives: ['Read'],
          estimatedMinutes: 5,
          competencyIds: ['fx-comp-c'],
          file: 'lessons/lesson-c.md',
        },
      ],
      assessment: null,
    },
  ],
  exercises: [
    {
      kind: 'quiz',
      id: 'fx-quiz-a',
      version: 1,
      title: 'Quiz A',
      prompt: 'Answer the questions.',
      difficulty: 1,
      competencyIds: ['fx-comp-a'],
      acceptanceCriteria: [{ id: 'score', text: 'Answer at least 2 of 3 questions correctly.' }],
      hints: ['Read each option carefully.'],
      questionIds: ['fx-q-single', 'fx-q-multi', 'fx-q-fill'],
      passPercent: 66,
      referenceSolution: {
        explanation: 'See each answer explanation.',
        alternatives: 'None.',
        commonMistakes: 'Rushing.',
      },
    },
    {
      kind: 'js-code',
      id: 'fx-js-hello',
      version: 1,
      title: 'Print Hello',
      prompt: 'Print `Hello`.',
      difficulty: 1,
      competencyIds: ['fx-comp-b'],
      acceptanceCriteria: [{ id: 'prints-hello', text: 'Prints Hello' }],
      hints: ['Use console.log.', 'Put Hello in quotes.'],
      starterCode: '// Print Hello below\n',
      referenceSolution: {
        code: 'console.log("Hello");\n',
        explanation: 'console.log prints text.',
        alternatives: "Single quotes work too: console.log('Hello').",
        commonMistakes: 'Forgetting the quotes.',
      },
    },
    {
      kind: 'js-code',
      id: 'fx-js-assess',
      version: 1,
      title: 'Print A and B',
      prompt: 'Print `A` then `B`.',
      difficulty: 1,
      competencyIds: ['fx-comp-b'],
      acceptanceCriteria: [{ id: 'prints-a-b', text: 'Prints A then B' }],
      hints: ['Use two console.log calls.', 'Print A first.'],
      starterCode: '',
      referenceSolution: {
        code: 'console.log("A");\nconsole.log("B");\n',
        explanation: 'Two lines.',
        alternatives: 'None.',
        commonMistakes: 'Wrong order.',
      },
    },
  ],
  questions: [
    {
      id: 'fx-q-single',
      version: 1,
      kind: 'single',
      competencyIds: ['fx-comp-a'],
      variants: [
        {
          prompt: 'Variant 0: pick B',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
        },
        {
          prompt: 'Variant 1: pick A',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
        },
      ],
    },
    {
      id: 'fx-q-multi',
      version: 1,
      kind: 'multi',
      competencyIds: ['fx-comp-a'],
      variants: [
        {
          prompt: 'Pick A and C',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
            { id: 'c', text: 'C' },
          ],
        },
      ],
    },
    {
      id: 'fx-q-fill',
      version: 1,
      kind: 'fill-in',
      competencyIds: ['fx-comp-a'],
      variants: [{ prompt: 'Type pwd' }],
    },
    {
      id: 'fx-q-assess-single',
      version: 1,
      kind: 'single',
      competencyIds: ['fx-comp-a'],
      variants: [
        {
          prompt: 'Assess variant 0: pick yes',
          options: [
            { id: 'yes', text: 'Yes' },
            { id: 'no', text: 'No' },
          ],
        },
        {
          prompt: 'Assess variant 1: pick no',
          options: [
            { id: 'yes', text: 'Yes' },
            { id: 'no', text: 'No' },
          ],
        },
      ],
    },
    {
      id: 'fx-q-assess-predict',
      version: 1,
      kind: 'predict-output',
      competencyIds: ['fx-comp-b'],
      variants: [{ prompt: 'What does this print?', code: 'console.log(1 + 1)' }],
    },
  ],
  referencePages: [
    {
      slug: 'fx-reference',
      title: 'Fixture reference',
      summary: 'Reference used by tests.',
      sourceDir: dir,
      file: 'reference/fx-reference.md',
    },
  ],
};
