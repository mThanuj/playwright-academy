# Task 4: Curriculum engine + fixture content

**Goal:** `@academy/curriculum` loads human-authored content (typed `.ts` data + Markdown lessons),
parses lesson Markdown into typed steps/blocks, validates every cross-reference and authoring rule
with precise messages, verifies that every reference solution passes and every starter fails, and
exposes public projections. Ships a small fixture curriculum other tasks test against.

**Files:**

- Create: `packages/curriculum/src/{index.ts,schema.ts,markdown.ts,assemble.ts,validate.ts,load.ts,public.ts,verify.ts,default.ts,testing.ts}`
- Create: `packages/curriculum/content/index.ts`, `packages/curriculum/content/grading.ts` (empty
  sources; Task 7 fills them)
- Create: `packages/curriculum/scripts/check-content.ts`, `packages/curriculum/vitest.config.ts`
- Create fixtures: `packages/curriculum/test/fixtures/content/{index.ts,grading.ts}`,
  `packages/curriculum/test/fixtures/content/lessons/{lesson-a.md,lesson-b.md,lesson-c.md}`,
  `packages/curriculum/test/fixtures/content/reference/fx-reference.md`
- Test: `packages/curriculum/test/{markdown.test.ts,validate.test.ts,load.test.ts,verify.test.ts,default-content.test.ts}`

**Interfaces:**

- Consumes: shared schemas (`PhaseSchema`, `CompetencySchema`, `QuestionDefinitionSchema`,
  `CodeGraderSchema`, `QuestionKeySchema`, `AcceptanceCriterionSchema`, `ReferenceSolutionSchema`,
  `LessonSchema`, `BlockSchema`, `DIAGRAM_NAMES`, `WIDGET_NAMES`, types), `evaluateCodeSubmission`,
  `evaluateQuizSubmission`, `gradeQuestion` from `@academy/evaluation`, `CodeRunner`.
- Produces:
  ```ts
  // schema.ts (authoring types)
  export type LessonDefinition, AssessmentDefinition, ModuleDefinition, JsExerciseDefinition,
    QuizExerciseDefinition, ExerciseDefinition, ReferencePageDefinition, ContentSource, GradingSource;
  // markdown.ts
  export function parseLessonMarkdown(source: string): { steps: LessonStep[]; errors: string[] };
  // assemble.ts
  export interface AssembledContent { phases; competencies; modules: ModuleDefinition[]; lessons: Lesson[];
    exercises: ExerciseDefinition[]; questions: QuestionDefinition[]; referencePages: ReferencePage[];
    graders: CodeGrader[]; questionKeys: QuestionKey[] }
  export function assembleContent(source: unknown, grading: unknown, readFile?: (path: string) => string):
    { assembled: AssembledContent | null; errors: string[] };
  // validate.ts
  export function validateCurriculum(c: AssembledContent): string[];
  // load.ts
  export interface Curriculum { version: string; phases: Phase[]; competencies: Competency[];
    competencyById: Map<string, Competency>; modules: ModuleSummary[]; moduleById: Map<string, ModuleSummary>;
    lessons: Lesson[]; lessonById: Map<string, Lesson>; exercises: ExerciseDefinition[];
    exerciseById: Map<string, ExerciseDefinition>; questionById: Map<string, QuestionDefinition>;
    assessments: CurriculumAssessment[]; assessmentById: Map<string, CurriculumAssessment>;
    referencePages: ReferencePage[]; referenceBySlug: Map<string, ReferencePage>;
    graderByExerciseId: Map<string, CodeGrader>; keyByQuestionId: Map<string, QuestionKey>;
    lessonIdByExerciseId: Map<string, string> }
  export type CurriculumAssessment = AssessmentDefinition & { moduleId: string };
  export class CurriculumError extends Error { readonly errors: string[] }
  export function loadCurriculum(source: unknown, grading: unknown, readFile?: (p: string) => string): Curriculum;
  // public.ts
  export function toPublicExercise(def: ExerciseDefinition): PublicExercise;
  export function resolveQuestion(def: QuestionDefinition, variantIndex: number): PublicQuestion;
  export function pickVariant(seed: number, questionId: string, count: number): number;
  // verify.ts
  export async function verifyCurriculum(c: Curriculum, runner: CodeRunner): Promise<string[]>;
  // default.ts / testing.ts
  export function loadDefaultCurriculum(): Curriculum;
  export function loadFixtureCurriculum(): Curriculum;   // from '@academy/curriculum/testing'
  ```

**Fixture IDs other tasks rely on (do not rename):**
phase `fx-phase`; competencies `fx-comp-a`, `fx-comp-b`, `fx-comp-c`; module `fx-module-1`
(lessons `fx-lesson-a` → quiz `fx-quiz-a` [questions `fx-q-single` (2 variants: v0 correct `b`,
v1 correct `a`), `fx-q-multi` (correct `a`,`c`), `fx-q-fill` (correct `pwd`)], passPercent 66;
`fx-lesson-b` → js-code `fx-js-hello` (prints exactly `Hello`, 2 hints), runnable example
`console.log("Example");`; assessment `fx-assessment-1` passPercent 70 = questions
`fx-q-assess-single` (v0 `yes`, v1 `no`), `fx-q-assess-predict` (answer `2`) + exercise
`fx-js-assess` (prints `A` then `B`)); module `fx-module-2` (prereq `fx-module-1`, lesson
`fx-lesson-c`, no assessment, no exercises); reference page `fx-reference`.

---

- [ ] **Step 1: Authoring schemas**

`packages/curriculum/src/schema.ts`:

```ts
import { z } from 'zod';
import {
  AcceptanceCriterionSchema,
  CodeGraderSchema,
  CompetencySchema,
  IdSchema,
  PhaseSchema,
  QuestionDefinitionSchema,
  QuestionKeySchema,
  ReferenceSolutionSchema,
} from '@academy/shared';

const Text = z.string().min(1);

export const LessonDefinitionSchema = z.object({
  id: IdSchema,
  order: z.number().int().positive(),
  title: Text,
  summary: Text,
  objectives: z.array(Text).min(1),
  estimatedMinutes: z.number().int().positive(),
  competencyIds: z.array(IdSchema).min(1),
  /** Markdown file path relative to the module's sourceDir. */
  file: Text,
});
export type LessonDefinition = z.infer<typeof LessonDefinitionSchema>;

export const AssessmentDefinitionSchema = z.object({
  id: IdSchema,
  title: Text,
  passPercent: z.number().int().min(1).max(100),
  questionIds: z.array(IdSchema),
  exerciseIds: z.array(IdSchema),
});
export type AssessmentDefinition = z.infer<typeof AssessmentDefinitionSchema>;

export const ModuleDefinitionSchema = z.object({
  id: IdSchema,
  phaseId: IdSchema,
  order: z.number().int().positive(),
  title: Text,
  summary: Text,
  objectives: z.array(Text).min(1),
  competencyIds: z.array(IdSchema).min(1),
  prerequisiteModuleIds: z.array(IdSchema),
  estimatedMinutes: z.number().int().positive(),
  /** Absolute directory of the module (use import.meta.dirname). Not part of the content version. */
  sourceDir: Text,
  lessons: z.array(LessonDefinitionSchema).min(1),
  assessment: AssessmentDefinitionSchema.nullable(),
});
export type ModuleDefinition = z.infer<typeof ModuleDefinitionSchema>;

const ExerciseDefinitionBase = {
  id: IdSchema,
  version: z.number().int().positive(),
  title: Text,
  prompt: Text,
  difficulty: z.number().int().min(1).max(5),
  competencyIds: z.array(IdSchema).min(1),
  acceptanceCriteria: z.array(AcceptanceCriterionSchema).min(1),
  /** Progressive hints, gentlest first. */
  hints: z.array(Text).min(1),
};

export const JsExerciseDefinitionSchema = z.object({
  ...ExerciseDefinitionBase,
  kind: z.literal('js-code'),
  starterCode: z.string(),
  referenceSolution: ReferenceSolutionSchema.extend({ code: Text }),
});
export type JsExerciseDefinition = z.infer<typeof JsExerciseDefinitionSchema>;

export const QuizExerciseDefinitionSchema = z.object({
  ...ExerciseDefinitionBase,
  kind: z.literal('quiz'),
  questionIds: z.array(IdSchema).min(1),
  passPercent: z.number().int().min(1).max(100),
  referenceSolution: ReferenceSolutionSchema,
});
export type QuizExerciseDefinition = z.infer<typeof QuizExerciseDefinitionSchema>;

export const ExerciseDefinitionSchema = z.discriminatedUnion('kind', [
  JsExerciseDefinitionSchema,
  QuizExerciseDefinitionSchema,
]);
export type ExerciseDefinition = z.infer<typeof ExerciseDefinitionSchema>;

export const ReferencePageDefinitionSchema = z.object({
  slug: IdSchema,
  title: Text,
  summary: Text,
  sourceDir: Text,
  file: Text,
});
export type ReferencePageDefinition = z.infer<typeof ReferencePageDefinitionSchema>;

export const ContentSourceSchema = z.object({
  phases: z.array(PhaseSchema),
  competencies: z.array(CompetencySchema),
  modules: z.array(ModuleDefinitionSchema),
  exercises: z.array(ExerciseDefinitionSchema),
  questions: z.array(QuestionDefinitionSchema),
  referencePages: z.array(ReferencePageDefinitionSchema),
});
export type ContentSource = z.infer<typeof ContentSourceSchema>;

export const GradingSourceSchema = z.object({
  graders: z.array(CodeGraderSchema),
  questionKeys: z.array(QuestionKeySchema),
});
export type GradingSource = z.infer<typeof GradingSourceSchema>;
```

- [ ] **Step 2: Fixture content** (exact files; other tasks' tests depend on them)

`packages/curriculum/test/fixtures/content/index.ts`:

```ts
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
```

`packages/curriculum/test/fixtures/content/grading.ts`:

```ts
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
```

`lessons/lesson-a.md`:

````md
## Learn: Questions

Questions check what you learned.

## Guided practice: Quiz

```exercise
fx-quiz-a
```
````

`lessons/lesson-b.md`:

````md
## Learn: Printing

`console.log` prints a line.

## Observe: An example

```js runnable
console.log('Example');
```

## Guided practice: Print Hello

```exercise
fx-js-hello
```

## Challenge: Same again

Try it without hints.

## Review: Common mistakes

```callout tip
Remember the quotes.
```
````

`lessons/lesson-c.md`:

````md
## Learn: Reading

Just reading.

```diagram
folder-tree
```
````

`reference/fx-reference.md`:

```md
## Fixture

Reference text.
```

- [ ] **Step 3: Write failing Markdown parser tests**

`packages/curriculum/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { name: 'curriculum', include: ['test/**/*.test.ts'], testTimeout: 30_000 },
});
```

`packages/curriculum/test/markdown.test.ts`:

````ts
import { describe, expect, it } from 'vitest';
import { parseLessonMarkdown } from '../src/index.ts';

describe('parseLessonMarkdown', () => {
  it('splits steps by "## Kind: Title" headings', () => {
    const { steps, errors } = parseLessonMarkdown(
      '## Learn: One\n\nText one.\n\n## Guided practice: Two\n\nText two.\n',
    );
    expect(errors).toEqual([]);
    expect(steps.map((s) => [s.kind, s.title])).toEqual([
      ['learn', 'One'],
      ['guided', 'Two'],
    ]);
    expect(steps[0]?.blocks).toEqual([{ type: 'markdown', markdown: 'Text one.' }]);
  });

  it('accepts every kind label case-insensitively', () => {
    const md = ['Learn', 'observe', 'Guided Practice', 'Challenge', 'Review', 'Apply']
      .map((k) => `## ${k}: T\n\nx\n`)
      .join('\n');
    expect(parseLessonMarkdown(md).steps.map((s) => s.kind)).toEqual([
      'learn',
      'observe',
      'guided',
      'challenge',
      'review',
      'apply',
    ]);
  });

  it('turns academy fences into blocks and keeps ordinary fences as markdown', () => {
    const md = [
      '## Observe: Blocks',
      'Before.',
      '```js runnable',
      'console.log(1);',
      '```',
      '```js example',
      'let a = 1;',
      '```',
      '```callout warning',
      'Careful **now**.',
      '```',
      '```diagram',
      'folder-tree',
      '```',
      '```widget',
      'terminal-sim',
      '```',
      '```exercise',
      'ex-one',
      '```',
      '```bash',
      'ls',
      '```',
      'After.',
    ].join('\n');
    const { steps, errors } = parseLessonMarkdown(md);
    expect(errors).toEqual([]);
    expect(steps[0]?.blocks).toEqual([
      { type: 'markdown', markdown: 'Before.' },
      { type: 'example', language: 'js', code: 'console.log(1);', runnable: true },
      { type: 'example', language: 'js', code: 'let a = 1;', runnable: false },
      { type: 'callout', tone: 'warning', markdown: 'Careful **now**.' },
      { type: 'diagram', name: 'folder-tree' },
      { type: 'widget', name: 'terminal-sim' },
      { type: 'exercise', exerciseId: 'ex-one' },
      { type: 'markdown', markdown: '```bash\nls\n```\nAfter.' },
    ]);
  });

  it('ignores ## inside ordinary code fences', () => {
    const { steps } = parseLessonMarkdown('## Learn: A\n\n```text\n## not a heading\n```\n');
    expect(steps).toHaveLength(1);
  });

  it('normalizes Windows line endings', () => {
    expect(parseLessonMarkdown('## Learn: A\r\n\r\nText\r\n').steps[0]?.blocks).toEqual([
      { type: 'markdown', markdown: 'Text' },
    ]);
  });

  it.each([
    [
      'text before the first step',
      'Hello\n## Learn: A\n\nx',
      /Line 1: content must start with a "## Learn: \.\.\." step heading/,
    ],
    [
      'an unknown step label',
      '## Lecture: A\n\nx',
      /Line 1: step heading "## Lecture: A" must start with one of/,
    ],
    ['a level-1 heading', '## Learn: A\n\n# Big\n', /Line 3: do not use "# " headings/],
    ['an unclosed fence', '## Learn: A\n\n```js\nx', /Line 3: this code fence is never closed/],
    ['an empty step', '## Learn: A\n\n## Review: B\n\nx', /Step "A" is empty/],
    [
      'an unknown diagram',
      '## Learn: A\n\n```diagram\nnope\n```',
      /Line 3: unknown diagram "nope"\. Known: folder-tree/,
    ],
    [
      'an unknown widget',
      '## Learn: A\n\n```widget\nnope\n```',
      /Line 3: unknown widget "nope"\. Known: terminal-sim/,
    ],
    [
      'an unknown callout tone',
      '## Learn: A\n\n```callout loud\nx\n```',
      /Line 3: callout tone must be tip, warning or note/,
    ],
    [
      'an empty exercise fence',
      '## Learn: A\n\n```exercise\n\n```',
      /Line 3: exercise block needs an exercise id/,
    ],
  ])('reports %s', (_label, md, pattern) => {
    expect(parseLessonMarkdown(md).errors.join('\n')).toMatch(pattern);
  });
});
````

- [ ] **Step 4: Run to verify failure**

Run: `npx vitest run --project curriculum test/markdown.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 5: Implement the parser**

`packages/curriculum/src/markdown.ts`:

````ts
import {
  DIAGRAM_NAMES,
  WIDGET_NAMES,
  type Block,
  type LessonStep,
  type StepKind,
} from '@academy/shared';

const KIND_LABELS: Record<string, StepKind> = {
  learn: 'learn',
  observe: 'observe',
  'guided practice': 'guided',
  challenge: 'challenge',
  review: 'review',
  apply: 'apply',
};
const LABEL_LIST = 'Learn, Observe, Guided practice, Challenge, Review, Apply';

type Draft = { kind: StepKind; title: string; blocks: Block[]; markdown: string[] };

export function parseLessonMarkdown(source: string): { steps: LessonStep[]; errors: string[] } {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const errors: string[] = [];
  const steps: Draft[] = [];
  let current: Draft | undefined;
  let fence: { info: string; startLine: number; body: string[]; academy: boolean } | undefined;

  const flushMarkdown = () => {
    if (!current) return;
    const text = current.markdown.join('\n').trim();
    if (text) current.blocks.push({ type: 'markdown', markdown: text });
    current.markdown = [];
  };

  const academyBlock = (info: string, body: string, line: number): Block | undefined => {
    const [word, arg] = info.split(/\s+/);
    if (word === 'js' && (arg === 'runnable' || arg === 'example')) {
      return { type: 'example', language: 'js', code: body, runnable: arg === 'runnable' };
    }
    if (word === 'callout') {
      if (arg !== 'tip' && arg !== 'warning' && arg !== 'note') {
        errors.push(`Line ${line}: callout tone must be tip, warning or note.`);
        return undefined;
      }
      return { type: 'callout', tone: arg, markdown: body.trim() };
    }
    const name = body.trim();
    if (word === 'diagram') {
      if (!(DIAGRAM_NAMES as readonly string[]).includes(name)) {
        errors.push(`Line ${line}: unknown diagram "${name}". Known: ${DIAGRAM_NAMES.join(', ')}.`);
        return undefined;
      }
      return {
        type: 'diagram',
        name: name as Block & { type: 'diagram' } extends { name: infer N } ? N : never,
      };
    }
    if (word === 'widget') {
      if (!(WIDGET_NAMES as readonly string[]).includes(name)) {
        errors.push(`Line ${line}: unknown widget "${name}". Known: ${WIDGET_NAMES.join(', ')}.`);
        return undefined;
      }
      return {
        type: 'widget',
        name: name as Block & { type: 'widget' } extends { name: infer N } ? N : never,
      };
    }
    if (word === 'exercise') {
      if (!name) {
        errors.push(`Line ${line}: exercise block needs an exercise id on its own line.`);
        return undefined;
      }
      return { type: 'exercise', exerciseId: name };
    }
    return undefined;
  };

  const isAcademyInfo = (info: string) => {
    const [word, arg] = info.split(/\s+/);
    return (
      (word === 'js' && (arg === 'runnable' || arg === 'example')) ||
      ['callout', 'diagram', 'widget', 'exercise'].includes(word ?? '')
    );
  };

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    if (fence) {
      if (/^```\s*$/.test(line)) {
        if (fence.academy) {
          const block = academyBlock(fence.info, fence.body.join('\n'), fence.startLine);
          if (block && current) current.blocks.push(block);
        } else {
          current?.markdown.push(line);
        }
        fence = undefined;
      } else if (fence.academy) {
        fence.body.push(line);
      } else {
        current?.markdown.push(line);
      }
      return;
    }
    const fenceOpen = line.match(/^```(.*)$/);
    if (fenceOpen) {
      const info = (fenceOpen[1] ?? '').trim();
      const academy = isAcademyInfo(info);
      fence = { info, startLine: lineNo, body: [], academy };
      if (!current)
        errors.push(`Line ${lineNo}: content must start with a "## Learn: ..." step heading.`);
      if (academy) flushMarkdown();
      else current?.markdown.push(line);
      return;
    }
    const heading = line.match(/^## (.+)$/);
    if (heading) {
      flushMarkdown();
      const text = heading[1]!.trim();
      const colon = text.indexOf(':');
      const label = colon === -1 ? '' : text.slice(0, colon).trim().toLowerCase();
      const title = colon === -1 ? '' : text.slice(colon + 1).trim();
      const kind = KIND_LABELS[label];
      if (!kind || !title) {
        errors.push(
          `Line ${lineNo}: step heading "## ${text}" must start with one of: ${LABEL_LIST}, followed by a colon and a title.`,
        );
        current = undefined;
        return;
      }
      current = { kind, title, blocks: [], markdown: [] };
      steps.push(current);
      return;
    }
    if (/^# /.test(line)) {
      errors.push(
        `Line ${lineNo}: do not use "# " headings; the lesson title comes from module.ts. Use "### " inside a step.`,
      );
      return;
    }
    if (!current) {
      if (line.trim())
        errors.push(`Line ${lineNo}: content must start with a "## Learn: ..." step heading.`);
      return;
    }
    current.markdown.push(line);
  });

  if (fence) errors.push(`Line ${fence.startLine}: this code fence is never closed.`);
  flushMarkdown();
  for (const step of steps)
    if (step.blocks.length === 0) errors.push(`Step "${step.title}" is empty.`);

  return { steps: steps.map(({ kind, title, blocks }) => ({ kind, title, blocks })), errors };
}
````

(The conditional-type casts narrow to the `DiagramName`/`WidgetName` literal unions; simpler
equivalent: `import type { DiagramName, WidgetName } from '@academy/shared'` and cast `name as DiagramName`.
Prefer the simpler form.)

- [ ] **Step 6: Run parser tests**

Run: `npx vitest run --project curriculum test/markdown.test.ts`
Expected: PASS.

- [ ] **Step 7: Write failing assemble/validate/load tests**

`packages/curriculum/test/validate.test.ts`:

```ts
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
  ])('reports %s', (_name, mutate, pattern) => {
    expect(errorsAfter(mutate)).toMatch(pattern);
  });
});
```

Note for the implementer: `AssembledContent.lessons` is the parsed `Lesson[]` (with `moduleId`
and `steps`), and `modules[].lessons` is still the `LessonDefinition[]`. Rules about lesson orders
use `modules[].lessons`; rules about steps use `lessons`.

`packages/curriculum/test/load.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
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
```

`packages/curriculum/test/verify.test.ts`:

```ts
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
```

`packages/curriculum/test/default-content.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createSandbox } from '@academy/sandbox';
import { loadDefaultCurriculum, verifyCurriculum } from '../src/index.ts';

describe('shipped curriculum', () => {
  it('loads, validates, and verifies', async () => {
    const c = loadDefaultCurriculum();
    expect(await verifyCurriculum(c, createSandbox({ maxConcurrent: 4 }))).toEqual([]);
  });
});
```

- [ ] **Step 8: Run to verify failure**

Run: `npx vitest run --project curriculum`
Expected: FAIL (missing exports).

- [ ] **Step 9: Implement assemble, validate, load, public, verify, default, testing**

`packages/curriculum/src/assemble.ts`:

```ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  CodeGrader,
  Competency,
  Lesson,
  Phase,
  QuestionDefinition,
  QuestionKey,
  ReferencePage,
} from '@academy/shared';
import type { z } from 'zod';
import { parseLessonMarkdown } from './markdown.ts';
import {
  ContentSourceSchema,
  GradingSourceSchema,
  type ExerciseDefinition,
  type ModuleDefinition,
} from './schema.ts';

export interface AssembledContent {
  phases: Phase[];
  competencies: Competency[];
  modules: ModuleDefinition[];
  lessons: Lesson[];
  exercises: ExerciseDefinition[];
  questions: QuestionDefinition[];
  referencePages: ReferencePage[];
  graders: CodeGrader[];
  questionKeys: QuestionKey[];
}

const formatIssues = (prefix: string, error: z.ZodError) =>
  error.issues.map((i) => `${[prefix, ...i.path].join('.')}: ${i.message}`);

export function assembleContent(
  source: unknown,
  grading: unknown,
  readFile: (path: string) => string = (p) => readFileSync(p, 'utf8'),
): { assembled: AssembledContent | null; errors: string[] } {
  const content = ContentSourceSchema.safeParse(source);
  const graded = GradingSourceSchema.safeParse(grading);
  const errors = [
    ...(content.success ? [] : formatIssues('content', content.error)),
    ...(graded.success ? [] : formatIssues('grading', graded.error)),
  ];
  if (!content.success || !graded.success) return { assembled: null, errors };

  const lessons: Lesson[] = [];
  for (const mod of content.data.modules) {
    for (const def of mod.lessons) {
      let markdown: string;
      try {
        markdown = readFile(join(mod.sourceDir, def.file));
      } catch {
        errors.push(`Lesson "${def.id}": cannot read ${def.file} (looked in ${mod.sourceDir}).`);
        continue;
      }
      const parsed = parseLessonMarkdown(markdown);
      errors.push(...parsed.errors.map((e) => `Lesson "${def.id}" (${def.file}): ${e}`));
      const { file: _file, ...rest } = def;
      lessons.push({ ...rest, moduleId: mod.id, steps: parsed.steps });
    }
  }

  const referencePages: ReferencePage[] = [];
  for (const page of content.data.referencePages) {
    try {
      const markdown = readFile(join(page.sourceDir, page.file)).trim();
      referencePages.push({ slug: page.slug, title: page.title, summary: page.summary, markdown });
    } catch {
      errors.push(`Reference page "${page.slug}": cannot read ${page.file}.`);
    }
  }

  return {
    assembled: {
      phases: content.data.phases,
      competencies: content.data.competencies,
      modules: content.data.modules,
      lessons,
      exercises: content.data.exercises,
      questions: content.data.questions,
      referencePages,
      graders: graded.data.graders,
      questionKeys: graded.data.questionKeys,
    },
    errors,
  };
}
```

`packages/curriculum/src/validate.ts`:

```ts
import type { AssembledContent } from './assemble.ts';

function duplicates(kind: string, ids: string[], errors: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`Duplicate ${kind} id "${id}".`);
    seen.add(id);
  }
}

export function validateCurriculum(c: AssembledContent): string[] {
  const errors: string[] = [];
  const assessments = c.modules.flatMap((m) =>
    m.assessment ? [{ ...m.assessment, moduleId: m.id }] : [],
  );

  duplicates(
    'phase',
    c.phases.map((p) => p.id),
    errors,
  );
  duplicates(
    'competency',
    c.competencies.map((x) => x.id),
    errors,
  );
  duplicates(
    'module',
    c.modules.map((m) => m.id),
    errors,
  );
  duplicates(
    'lesson',
    c.lessons.map((l) => l.id),
    errors,
  );
  duplicates(
    'exercise',
    c.exercises.map((e) => e.id),
    errors,
  );
  duplicates(
    'question',
    c.questions.map((q) => q.id),
    errors,
  );
  duplicates(
    'assessment',
    assessments.map((a) => a.id),
    errors,
  );
  duplicates(
    'reference page',
    c.referencePages.map((r) => r.slug),
    errors,
  );
  duplicates(
    'grader',
    c.graders.map((g) => g.exerciseId),
    errors,
  );
  duplicates(
    'answer key',
    c.questionKeys.map((k) => k.questionId),
    errors,
  );

  const phases = new Set(c.phases.map((p) => p.id));
  const competencies = new Set(c.competencies.map((x) => x.id));
  const modules = new Map(c.modules.map((m) => [m.id, m]));
  const exercises = new Map(c.exercises.map((e) => [e.id, e]));
  const questions = new Map(c.questions.map((q) => [q.id, q]));
  const keys = new Map(c.questionKeys.map((k) => [k.questionId, k]));
  const graders = new Map(c.graders.map((g) => [g.exerciseId, g]));

  const checkCompetencies = (owner: string, ids: string[]) => {
    for (const id of ids)
      if (!competencies.has(id)) errors.push(`${owner} refers to unknown competency "${id}".`);
  };

  for (const comp of c.competencies)
    if (!phases.has(comp.phaseId))
      errors.push(`Competency "${comp.id}" refers to unknown phase "${comp.phaseId}".`);

  for (const m of c.modules) {
    if (!phases.has(m.phaseId))
      errors.push(`Module "${m.id}" refers to unknown phase "${m.phaseId}".`);
    checkCompetencies(`Module "${m.id}"`, m.competencyIds);
    for (const p of m.prerequisiteModuleIds)
      if (!modules.has(p))
        errors.push(`Module "${m.id}" lists unknown prerequisite module "${p}".`);
    const orders = new Set<number>();
    for (const l of m.lessons) {
      if (orders.has(l.order))
        errors.push(`Module "${m.id}" has two lessons with order ${l.order}.`);
      orders.add(l.order);
    }
  }

  // Prerequisite cycles (DFS).
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string, path: string[]) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') {
      const start = path.indexOf(id);
      errors.push(`Module prerequisites form a cycle: ${[...path.slice(start), id].join(' -> ')}.`);
      return;
    }
    state.set(id, 'visiting');
    for (const p of modules.get(id)?.prerequisiteModuleIds ?? [])
      if (modules.has(p)) visit(p, [...path, id]);
    state.set(id, 'done');
  };
  for (const m of c.modules) visit(m.id, []);

  const usedExercises = new Set<string>();
  const usedQuestions = new Set<string>();

  for (const lesson of c.lessons) {
    checkCompetencies(`Lesson "${lesson.id}"`, lesson.competencyIds);
    let hasCode = false;
    lesson.steps.forEach((step, i) => {
      for (const block of step.blocks) {
        if (block.type !== 'exercise') continue;
        const ex = exercises.get(block.exerciseId);
        if (!ex) {
          errors.push(
            `Lesson "${lesson.id}" step ${i + 1} embeds unknown exercise "${block.exerciseId}".`,
          );
          continue;
        }
        usedExercises.add(ex.id);
        if (ex.kind === 'js-code') hasCode = true;
      }
    });
    const kinds = new Set(lesson.steps.map((s) => s.kind));
    if (!kinds.has('learn')) errors.push(`Lesson "${lesson.id}" needs at least one Learn step.`);
    if (hasCode) {
      const missing = (['guided', 'challenge', 'review'] as const).filter((k) => !kinds.has(k));
      if (missing.length)
        errors.push(
          `Lesson "${lesson.id}" has code exercises, so it needs guided, challenge and review steps (missing: ${missing.join(', ')}).`,
        );
    }
  }

  for (const a of assessments) {
    if (a.questionIds.length + a.exerciseIds.length === 0)
      errors.push(`Assessment "${a.id}" has no questions or exercises.`);
    for (const q of a.questionIds) {
      if (!questions.has(q)) errors.push(`Assessment "${a.id}" refers to unknown question "${q}".`);
      usedQuestions.add(q);
    }
    for (const e of a.exerciseIds) {
      const ex = exercises.get(e);
      if (!ex) errors.push(`Assessment "${a.id}" refers to unknown exercise "${e}".`);
      else if (ex.kind !== 'js-code')
        errors.push(`Assessment "${a.id}" can only include js-code exercises; "${e}" is a quiz.`);
      usedExercises.add(e);
    }
  }

  for (const ex of c.exercises) {
    checkCompetencies(`Exercise "${ex.id}"`, ex.competencyIds);
    if (!usedExercises.has(ex.id))
      errors.push(`Exercise "${ex.id}" is not used by any lesson or assessment.`);
    if (ex.kind === 'js-code') {
      if (ex.hints.length < 2)
        errors.push(`Exercise "${ex.id}" needs at least 2 hints (it has ${ex.hints.length}).`);
      const grader = graders.get(ex.id);
      if (!grader) {
        errors.push(`Exercise "${ex.id}" has no grader.`);
        continue;
      }
      const criteria = new Set(ex.acceptanceCriteria.map((k) => k.id));
      for (const kase of grader.cases) {
        if (!criteria.has(kase.criterionId))
          errors.push(
            `Grader for "${ex.id}" case "${kase.id}" refers to unknown criterion "${kase.criterionId}".`,
          );
      }
      for (const k of criteria) {
        if (!grader.cases.some((kase) => kase.criterionId === k))
          errors.push(
            `Acceptance criterion "${k}" of exercise "${ex.id}" is not checked by any grader case.`,
          );
      }
    } else {
      for (const q of ex.questionIds) {
        if (!questions.has(q)) errors.push(`Quiz "${ex.id}" refers to unknown question "${q}".`);
        usedQuestions.add(q);
      }
    }
  }

  for (const g of c.graders) {
    const ex = exercises.get(g.exerciseId);
    if (!ex) errors.push(`Grader refers to unknown exercise "${g.exerciseId}".`);
    else if (ex.kind !== 'js-code')
      errors.push(
        `Grader for "${g.exerciseId}" is not allowed: only js-code exercises have graders.`,
      );
  }

  for (const k of c.questionKeys)
    if (!questions.has(k.questionId))
      errors.push(`Answer key refers to unknown question "${k.questionId}".`);

  for (const q of c.questions) {
    checkCompetencies(`Question "${q.id}"`, q.competencyIds);
    if (!usedQuestions.has(q.id))
      errors.push(`Question "${q.id}" is not used by any quiz or assessment.`);
    const key = keys.get(q.id);
    if (!key) {
      errors.push(`Question "${q.id}" has no answer key.`);
      continue;
    }
    if (key.variants.length !== q.variants.length) {
      errors.push(
        `Answer key for "${q.id}" has ${key.variants.length} variants but the question has ${q.variants.length}.`,
      );
      continue;
    }
    q.variants.forEach((variant, v) => {
      const kv = key.variants[v]!;
      const isChoice = q.kind === 'single' || q.kind === 'multi';
      if (isChoice) {
        const options = variant.options ?? [];
        if (options.length < 2)
          errors.push(`Question "${q.id}" variant ${v} needs at least 2 options.`);
        const ids = new Set<string>();
        for (const o of options) {
          if (ids.has(o.id))
            errors.push(`Question "${q.id}" variant ${v} has duplicate option id "${o.id}".`);
          ids.add(o.id);
        }
        for (const id of kv.correct)
          if (!ids.has(id))
            errors.push(
              `Answer key for "${q.id}" variant ${v} marks unknown option "${id}" as correct.`,
            );
        if (q.kind === 'single' && kv.correct.length !== 1) {
          errors.push(
            `Single-choice question "${q.id}" variant ${v} must have exactly one correct option (has ${kv.correct.length}).`,
          );
        }
        for (const id of ids) {
          if (!kv.optionExplanations?.[id])
            errors.push(
              `Answer key for "${q.id}" variant ${v} is missing an explanation for option "${id}".`,
            );
        }
      } else {
        if (variant.options?.length)
          errors.push(`Question "${q.id}" (${q.kind}) must not have options.`);
        if (q.kind === 'predict-output' && !variant.code)
          errors.push(`Predict-output question "${q.id}" variant ${v} needs a code snippet.`);
      }
    });
  }

  return errors;
}
```

`packages/curriculum/src/load.ts`:

```ts
import { createHash } from 'node:crypto';
import type {
  CodeGrader,
  Competency,
  Lesson,
  ModuleSummary,
  Phase,
  QuestionDefinition,
  QuestionKey,
  ReferencePage,
} from '@academy/shared';
import { assembleContent } from './assemble.ts';
import type { AssessmentDefinition, ExerciseDefinition } from './schema.ts';
import { validateCurriculum } from './validate.ts';

export type CurriculumAssessment = AssessmentDefinition & { moduleId: string };

export interface Curriculum {
  version: string;
  phases: Phase[];
  competencies: Competency[];
  competencyById: Map<string, Competency>;
  modules: ModuleSummary[];
  moduleById: Map<string, ModuleSummary>;
  lessons: Lesson[];
  lessonById: Map<string, Lesson>;
  exercises: ExerciseDefinition[];
  exerciseById: Map<string, ExerciseDefinition>;
  questionById: Map<string, QuestionDefinition>;
  assessments: CurriculumAssessment[];
  assessmentById: Map<string, CurriculumAssessment>;
  referencePages: ReferencePage[];
  referenceBySlug: Map<string, ReferencePage>;
  graderByExerciseId: Map<string, CodeGrader>;
  keyByQuestionId: Map<string, QuestionKey>;
  lessonIdByExerciseId: Map<string, string>;
}

export class CurriculumError extends Error {
  readonly errors: string[];
  constructor(errors: string[]) {
    super(`The curriculum has ${errors.length} problem(s):\n- ${errors.join('\n- ')}`);
    this.name = 'CurriculumError';
    this.errors = errors;
  }
}

export function loadCurriculum(
  source: unknown,
  grading: unknown,
  readFile?: (path: string) => string,
): Curriculum {
  const { assembled, errors } = assembleContent(source, grading, readFile);
  if (!assembled) throw new CurriculumError(errors);
  const all = [...errors, ...validateCurriculum(assembled)];
  if (all.length) throw new CurriculumError(all);

  const phases = [...assembled.phases].sort((a, b) => a.order - b.order);
  const phaseOrder = new Map(phases.map((p, i) => [p.id, i]));
  const moduleDefs = [...assembled.modules].sort(
    (a, b) => phaseOrder.get(a.phaseId)! - phaseOrder.get(b.phaseId)! || a.order - b.order,
  );
  const lessonById = new Map(assembled.lessons.map((l) => [l.id, l]));

  const modules: ModuleSummary[] = moduleDefs.map((m) => ({
    id: m.id,
    phaseId: m.phaseId,
    order: m.order,
    title: m.title,
    summary: m.summary,
    objectives: m.objectives,
    competencyIds: m.competencyIds,
    prerequisiteModuleIds: m.prerequisiteModuleIds,
    estimatedMinutes: m.estimatedMinutes,
    lessonIds: [...m.lessons].sort((a, b) => a.order - b.order).map((l) => l.id),
    assessmentId: m.assessment?.id ?? null,
  }));
  const lessons = modules.flatMap((m) => m.lessonIds.map((id) => lessonById.get(id)!));
  const assessments = moduleDefs.flatMap((m) =>
    m.assessment ? [{ ...m.assessment, moduleId: m.id }] : [],
  );

  const lessonIdByExerciseId = new Map<string, string>();
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      for (const block of step.blocks) {
        if (block.type === 'exercise' && !lessonIdByExerciseId.has(block.exerciseId))
          lessonIdByExerciseId.set(block.exerciseId, lesson.id);
      }
    }
  }

  const versionSource = {
    ...assembled,
    modules: assembled.modules.map(({ sourceDir: _sourceDir, ...rest }) => rest),
  };
  const version = createHash('sha256')
    .update(JSON.stringify(versionSource))
    .digest('hex')
    .slice(0, 12);

  return {
    version,
    phases,
    competencies: assembled.competencies,
    competencyById: new Map(assembled.competencies.map((x) => [x.id, x])),
    modules,
    moduleById: new Map(modules.map((m) => [m.id, m])),
    lessons,
    lessonById,
    exercises: assembled.exercises,
    exerciseById: new Map(assembled.exercises.map((e) => [e.id, e])),
    questionById: new Map(assembled.questions.map((q) => [q.id, q])),
    assessments,
    assessmentById: new Map(assessments.map((a) => [a.id, a])),
    referencePages: assembled.referencePages,
    referenceBySlug: new Map(assembled.referencePages.map((r) => [r.slug, r])),
    graderByExerciseId: new Map(assembled.graders.map((g) => [g.exerciseId, g])),
    keyByQuestionId: new Map(assembled.questionKeys.map((k) => [k.questionId, k])),
    lessonIdByExerciseId,
  };
}
```

`packages/curriculum/src/public.ts`:

```ts
import type { PublicExercise, PublicQuestion, QuestionDefinition } from '@academy/shared';
import type { ExerciseDefinition } from './schema.ts';

export function toPublicExercise(def: ExerciseDefinition): PublicExercise {
  const base = {
    id: def.id,
    version: def.version,
    title: def.title,
    prompt: def.prompt,
    difficulty: def.difficulty,
    competencyIds: def.competencyIds,
    acceptanceCriteria: def.acceptanceCriteria,
    hintCount: def.hints.length,
  };
  return def.kind === 'js-code'
    ? { ...base, kind: 'js-code', language: 'js', starterCode: def.starterCode }
    : { ...base, kind: 'quiz', questionIds: def.questionIds, passPercent: def.passPercent };
}

export function resolveQuestion(def: QuestionDefinition, variantIndex: number): PublicQuestion {
  const variant = def.variants[variantIndex];
  if (!variant) throw new RangeError(`Question "${def.id}" has no variant ${variantIndex}.`);
  const q: PublicQuestion = {
    id: def.id,
    kind: def.kind,
    variantIndex,
    prompt: variant.prompt,
    competencyIds: def.competencyIds,
  };
  if (variant.code !== undefined) q.code = variant.code;
  if (variant.options !== undefined) q.options = variant.options;
  return q;
}

/** Deterministic variant choice: FNV-1a hash of "seed:questionId" modulo count. */
export function pickVariant(seed: number, questionId: string, count: number): number {
  let hash = 0x811c9dc5;
  for (const ch of `${seed}:${questionId}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % count;
}
```

(The `resolveQuestion` test expects key order `id, kind, variantIndex, prompt, options, competencyIds`;
`toEqual` ignores key order, so the shape above passes.)

`packages/curriculum/src/verify.ts`:

```ts
import type { CodeRunner, QuizAnswer } from '@academy/shared';
import { evaluateCodeSubmission, evaluateQuizSubmission, gradeQuestion } from '@academy/evaluation';
import type { Curriculum } from './load.ts';
import { toPublicExercise } from './public.ts';

/** Executes content: reference solutions must pass, starters must fail, answer keys must grade as correct. */
export async function verifyCurriculum(c: Curriculum, runner: CodeRunner): Promise<string[]> {
  const problems: string[] = [];
  await Promise.all(
    c.exercises.map(async (ex) => {
      if (ex.kind !== 'js-code') return;
      const exercise = toPublicExercise(ex);
      if (exercise.kind !== 'js-code') return;
      const grader = c.graderByExerciseId.get(ex.id)!;
      const reference = await evaluateCodeSubmission({
        exercise,
        grader,
        code: ex.referenceSolution.code,
        runner,
      });
      if (reference.status !== 'passed') {
        const why =
          reference.errors[0]?.message ??
          reference.requirements.find((r) => r.status !== 'met')?.message ??
          reference.status;
        problems.push(`Reference solution for "${ex.id}" does not pass its grader: ${why}`);
      }
      const starter = await evaluateCodeSubmission({
        exercise,
        grader,
        code: ex.starterCode,
        runner,
      });
      if (starter.status === 'passed')
        problems.push(
          `Starter code for "${ex.id}" already passes its grader, so the exercise teaches nothing.`,
        );
    }),
  );

  for (const q of c.questionById.values()) {
    const key = c.keyByQuestionId.get(q.id)!;
    key.variants.forEach((kv, v) => {
      const answer: QuizAnswer = {
        questionId: q.id,
        variantIndex: v,
        answer: q.kind === 'single' || q.kind === 'multi' ? kv.correct : [kv.correct[0]!],
      };
      if (!gradeQuestion(q, key, answer).correct)
        problems.push(
          `Answer key for question "${q.id}" variant ${v} is not accepted by the grader.`,
        );
    });
  }

  for (const ex of c.exercises) {
    if (ex.kind !== 'quiz') continue;
    const exercise = toPublicExercise(ex);
    if (exercise.kind !== 'quiz') continue;
    const questions = ex.questionIds.map((id) => c.questionById.get(id)!);
    const keys = ex.questionIds.map((id) => c.keyByQuestionId.get(id)!);
    const answers = questions.map((q, i) => ({
      questionId: q.id,
      variantIndex: 0,
      answer:
        q.kind === 'single' || q.kind === 'multi'
          ? keys[i]!.variants[0]!.correct
          : [keys[i]!.variants[0]!.correct[0]!],
    }));
    const r = evaluateQuizSubmission({ exercise, questions, keys, answers });
    if (r.score.percent !== 100)
      problems.push(`Answer key for quiz "${ex.id}" does not score 100%.`);
  }
  return problems.sort();
}
```

`packages/curriculum/content/index.ts` (empty until Task 7):

```ts
import type { ContentSource } from '../src/schema.ts';

export const content: ContentSource = {
  phases: [],
  competencies: [],
  modules: [],
  exercises: [],
  questions: [],
  referencePages: [],
};
```

`packages/curriculum/content/grading.ts`:

```ts
import type { GradingSource } from '../src/schema.ts';

/** PRIVATE: graders and answer keys. Never send this to the browser. */
export const grading: GradingSource = { graders: [], questionKeys: [] };
```

`packages/curriculum/src/default.ts`:

```ts
import { content } from '../content/index.ts';
import { grading } from '../content/grading.ts';
import { loadCurriculum, type Curriculum } from './load.ts';

export function loadDefaultCurriculum(): Curriculum {
  return loadCurriculum(content, grading);
}
```

`packages/curriculum/src/testing.ts`:

```ts
import { fixtureGrading } from '../test/fixtures/content/grading.ts';
import { fixtureContent } from '../test/fixtures/content/index.ts';
import { loadCurriculum, type Curriculum } from './load.ts';

/** Small, stable curriculum for tests in other workspaces. IDs are documented in the M1 plan, Task 4. */
export function loadFixtureCurriculum(): Curriculum {
  return loadCurriculum(fixtureContent, fixtureGrading);
}
```

`packages/curriculum/src/index.ts`:

```ts
export * from './schema.ts';
export { parseLessonMarkdown } from './markdown.ts';
export { assembleContent, type AssembledContent } from './assemble.ts';
export { validateCurriculum } from './validate.ts';
export {
  CurriculumError,
  loadCurriculum,
  type Curriculum,
  type CurriculumAssessment,
} from './load.ts';
export { pickVariant, resolveQuestion, toPublicExercise } from './public.ts';
export { verifyCurriculum } from './verify.ts';
export { loadDefaultCurriculum } from './default.ts';
```

`packages/curriculum/scripts/check-content.ts`:

```ts
import { createSandbox } from '@academy/sandbox';
import { CurriculumError, loadDefaultCurriculum, verifyCurriculum } from '../src/index.ts';

try {
  const c = loadDefaultCurriculum();
  const problems = await verifyCurriculum(c, createSandbox({ maxConcurrent: 4 }));
  if (problems.length) {
    console.error(`Content verification found ${problems.length} problem(s):`);
    for (const p of problems) console.error(`- ${p}`);
    process.exit(1);
  }
  console.log(
    `Content OK (version ${c.version}): ${c.phases.length} phase(s), ${c.modules.length} module(s), ` +
      `${c.lessons.length} lesson(s), ${c.exercises.length} exercise(s), ${c.questionById.size} question(s), ` +
      `${c.assessments.length} assessment(s), ${c.referencePages.length} reference page(s).`,
  );
} catch (error) {
  if (error instanceof CurriculumError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
```

- [ ] **Step 10: Run all curriculum tests and the check script**

Run: `npx vitest run --project curriculum && npm run content:check`
Expected: tests PASS; script prints `Content OK (version …): 0 phase(s), 0 module(s), …` (content is empty until Task 7).

- [ ] **Step 11: Lint, format, typecheck**

Run: `npm run lint && npx prettier --write packages/curriculum && npm run typecheck -w @academy/curriculum`
Expected: clean.

- [ ] **Step 12: Commit on your branch**: `git add -A && git commit -m "Add curriculum loader, validator, and verifier"`.
