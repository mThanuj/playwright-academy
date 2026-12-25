# Task 1: Workspace, tooling, shared contracts

**Goal:** A working npm-workspaces monorepo with every M1 dependency installed, lint/format/typecheck/test
commands green, and `@academy/shared` holding all cross-package zod contracts with tests.

**Files:**

- Create: `package.json`, `.nvmrc`, `.editorconfig`, `.prettierrc.json`, `.prettierignore`,
  `eslint.config.js`, `tsconfig.base.json`, `vitest.config.ts`
- Create: `packages/shared/{package.json,tsconfig.json}`, `packages/shared/src/{index.ts,ids.ts,registry.ts,content.ts,grading.ts,sandbox.ts,evaluation.ts,api.ts}`
- Create: `packages/shared/test/contracts.test.ts`
- Create skeleton manifests (deps only, no code yet): `packages/sandbox/package.json`,
  `packages/evaluation/package.json`, `packages/curriculum/package.json`, `apps/api/package.json`,
  `apps/academy/package.json`, each with a `tsconfig.json` and an `src/index.ts` (or `src/main.tsx`
  for academy) containing `export {};`
- Modify: `.gitignore` (add `apps/api/src/generated/`)

**Interfaces:**

- Consumes: nothing.
- Produces: every schema/type below, imported by later tasks as `import { X } from '@academy/shared'`.

---

- [ ] **Step 1: Root manifest and tooling files**

`package.json`:

```json
{
  "name": "playwright-academy",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "A self-contained, offline learning platform that teaches complete beginners Playwright test automation.",
  "engines": { "node": ">=26" },
  "workspaces": ["packages/*", "apps/*"],
  "scripts": {
    "postinstall": "npm run generate -w @academy/api --if-present",
    "build": "npm run build -w @academy/academy",
    "prestart": "npm run build",
    "start": "node apps/api/src/main.ts",
    "dev": "node scripts/dev.mjs",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "test": "vitest run",
    "test:watch": "vitest",
    "content:check": "node packages/curriculum/scripts/check-content.ts",
    "test:e2e": "npm run build && playwright test -c tests/e2e/playwright.config.ts",
    "verify": "npm run lint && npm run format:check && npm run typecheck && npm test && npm run content:check && npm run test:e2e"
  },
  "devDependencies": {
    "@axe-core/playwright": "^4.14.1",
    "@eslint/js": "^10.0.1",
    "@playwright/test": "1.66.1",
    "@types/node": "^26.6.12",
    "eslint": "^10.17.0",
    "eslint-config-prettier": "^10.2.0",
    "eslint-plugin-react-hooks": "^7.1.1",
    "globals": "^17.15.0",
    "prettier": "^3.10.3",
    "typescript": "~6.0.3",
    "typescript-eslint": "^8.76.0",
    "vitest": "^5.1.2"
  }
}
```

`.nvmrc`: `26`

`.editorconfig`:

```ini
root = true
[*]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 2
insert_final_newline = true
trim_trailing_whitespace = true
[*.md]
trim_trailing_whitespace = false
```

`.prettierrc.json`:

```json
{ "singleQuote": true, "printWidth": 100, "trailingComma": "all" }
```

`.prettierignore`:

```
node_modules
dist
data
coverage
test-results
playwright-report
apps/api/src/generated
apps/api/prisma/migrations
package-lock.json
```

`tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "lib": ["ES2024"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

`eslint.config.js`:

```js
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/generated/**',
      '**/test-results/**',
      '**/playwright-report/**',
      'data/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['apps/academy/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // Architectural boundary: UI may only import shared contracts from other workspaces.
    files: ['apps/academy/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '@academy/api*',
            '@academy/sandbox*',
            '@academy/evaluation*',
            '@academy/curriculum*',
          ],
        },
      ],
    },
  },
  {
    files: [
      'packages/shared/src/**/*.ts',
      'packages/evaluation/src/**/*.ts',
      'packages/sandbox/src/**/*.{ts,mjs}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@academy/api*', '@academy/curriculum*', '@academy/academy*'] },
      ],
    },
  },
  prettier,
);
```

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
  },
});
```

Each workspace that has tests gets its own `vitest.config.ts` (created by the task that adds tests);
for this task create `packages/shared/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { name: 'shared', include: ['test/**/*.test.ts'] } });
```

- [ ] **Step 2: Workspace manifests (all M1 dependencies installed now)**

`packages/shared/package.json`:

```json
{
  "name": "@academy/shared",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": { "typecheck": "tsc --noEmit -p tsconfig.json" },
  "dependencies": { "zod": "^4.6.7" }
}
```

`packages/sandbox/package.json`:

```json
{
  "name": "@academy/sandbox",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": { "typecheck": "tsc --noEmit -p tsconfig.json" },
  "dependencies": { "@academy/shared": "*" }
}
```

`packages/evaluation/package.json`:

```json
{
  "name": "@academy/evaluation",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": { "typecheck": "tsc --noEmit -p tsconfig.json" },
  "dependencies": { "@academy/shared": "*" }
}
```

`packages/curriculum/package.json`:

```json
{
  "name": "@academy/curriculum",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts", "./testing": "./src/testing.ts" },
  "scripts": { "typecheck": "tsc --noEmit -p tsconfig.json" },
  "dependencies": { "@academy/shared": "*", "@academy/evaluation": "*", "@academy/sandbox": "*" }
}
```

`apps/api/package.json`:

```json
{
  "name": "@academy/api",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "generate": "node -e \"process.exit(0)\"",
    "migrate:dev": "prisma migrate dev",
    "typecheck": "tsc --noEmit -p tsconfig.json"
  },
  "dependencies": {
    "@academy/curriculum": "*",
    "@academy/evaluation": "*",
    "@academy/sandbox": "*",
    "@academy/shared": "*",
    "@prisma/adapter-better-sqlite3": "7.10.1",
    "@prisma/client": "7.10.1",
    "better-sqlite3": "^13.2.0",
    "express": "^5.3.0",
    "prisma": "7.10.1",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@types/express": "^5.0.6",
    "@types/supertest": "^7.2.1",
    "supertest": "^7.3.2"
  }
}
```

(`prisma` is a runtime dependency because `main.ts` runs `prisma migrate deploy` on start.)

`apps/academy/package.json`:

```json
{
  "name": "@academy/academy",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit -p tsconfig.json"
  },
  "dependencies": {
    "@academy/shared": "*",
    "@monaco-editor/react": "4.7.0",
    "monaco-editor": "0.58.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-markdown": "^10.1.0",
    "react-router": "^8.5.5",
    "remark-gfm": "^4.0.1",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.5",
    "@types/react": "^19.3.4",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.1",
    "tailwindcss": "^4.3.5",
    "vite": "^8.4.4"
  }
}
```

Node workspace `tsconfig.json` (shared, sandbox, evaluation, curriculum, api: identical):

```json
{ "extends": "../../tsconfig.base.json", "include": ["src", "test", "scripts", "*.ts"] }
```

(The generated Prisma client under `apps/api/src/generated` is included in typecheck on purpose.)

`apps/academy/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2024", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "types": ["vite/client"]
  },
  "include": ["src", "test", "vite.config.ts"]
}
```

Placeholders: each `src/index.ts` = `export {};` (academy: `src/main.tsx` = `export {};`).
`prisma generate` fails without a schema, so in THIS task the api script is
`"generate": "node -e \"process.exit(0)\""`. Task 6 replaces it with `"generate": "prisma generate"`.

Append to `.gitignore`: `apps/api/src/generated/`.

- [ ] **Step 3: Install**

Run: `npm install`
Expected: exits 0; `node_modules/@academy/shared` is a symlink to `packages/shared`.

- [ ] **Step 4: Write the failing contract tests**

`packages/shared/test/contracts.test.ts`:

```ts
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
```

- [ ] **Step 5: Run to verify failure**

Run: `npx vitest run --project shared`
Expected: FAIL (imports missing from `../src/index.ts`).

- [ ] **Step 6: Implement `@academy/shared`**

`packages/shared/src/ids.ts`:

```ts
import { z } from 'zod';

export const IdSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'IDs must be lowercase kebab-case, for example "js-first-program-01".',
  );
export type Id = z.infer<typeof IdSchema>;
```

`packages/shared/src/registry.ts`:

```ts
/** Names of diagram components the academy UI can render. Validator and UI both use this list. */
export const DIAGRAM_NAMES = ['folder-tree'] as const;
/** Names of interactive widgets the academy UI can render. */
export const WIDGET_NAMES = ['terminal-sim'] as const;
export type DiagramName = (typeof DIAGRAM_NAMES)[number];
export type WidgetName = (typeof WIDGET_NAMES)[number];
```

`packages/shared/src/content.ts`:

```ts
import { z } from 'zod';
import { IdSchema } from './ids.ts';
import { DIAGRAM_NAMES, WIDGET_NAMES } from './registry.ts';

const Text = z.string().min(1);

export const StepKindSchema = z.enum([
  'learn',
  'observe',
  'guided',
  'challenge',
  'review',
  'apply',
]);
export type StepKind = z.infer<typeof StepKindSchema>;

export const BlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('markdown'), markdown: Text }),
  z.object({
    type: z.literal('callout'),
    tone: z.enum(['tip', 'warning', 'note']),
    markdown: Text,
  }),
  z.object({
    type: z.literal('example'),
    language: z.literal('js'),
    code: Text,
    runnable: z.boolean(),
  }),
  z.object({ type: z.literal('diagram'), name: z.enum(DIAGRAM_NAMES) }),
  z.object({ type: z.literal('widget'), name: z.enum(WIDGET_NAMES) }),
  z.object({ type: z.literal('exercise'), exerciseId: IdSchema }),
]);
export type Block = z.infer<typeof BlockSchema>;

export const LessonStepSchema = z.object({
  kind: StepKindSchema,
  title: Text,
  blocks: z.array(BlockSchema).min(1),
});
export type LessonStep = z.infer<typeof LessonStepSchema>;

export const CompetencySchema = z.object({
  id: IdSchema,
  title: Text,
  description: Text,
  phaseId: IdSchema,
});
export type Competency = z.infer<typeof CompetencySchema>;

export const PhaseSchema = z.object({
  id: IdSchema,
  order: z.number().int().positive(),
  title: Text,
  summary: Text,
});
export type Phase = z.infer<typeof PhaseSchema>;

export const ModuleSummarySchema = z.object({
  id: IdSchema,
  phaseId: IdSchema,
  order: z.number().int().positive(),
  title: Text,
  summary: Text,
  objectives: z.array(Text).min(1),
  competencyIds: z.array(IdSchema).min(1),
  prerequisiteModuleIds: z.array(IdSchema),
  estimatedMinutes: z.number().int().positive(),
  lessonIds: z.array(IdSchema).min(1),
  assessmentId: IdSchema.nullable(),
});
export type ModuleSummary = z.infer<typeof ModuleSummarySchema>;

export const LessonSchema = z.object({
  id: IdSchema,
  moduleId: IdSchema,
  order: z.number().int().positive(),
  title: Text,
  summary: Text,
  objectives: z.array(Text).min(1),
  estimatedMinutes: z.number().int().positive(),
  competencyIds: z.array(IdSchema).min(1),
  steps: z.array(LessonStepSchema).min(1),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const HintSchema = z.object({ index: z.number().int().min(0), markdown: Text });
export type Hint = z.infer<typeof HintSchema>;

export const AcceptanceCriterionSchema = z.object({ id: IdSchema, text: Text });
export type AcceptanceCriterion = z.infer<typeof AcceptanceCriterionSchema>;

const ExerciseBase = {
  id: IdSchema,
  version: z.number().int().positive(),
  title: Text,
  prompt: Text,
  difficulty: z.number().int().min(1).max(5),
  competencyIds: z.array(IdSchema).min(1),
  acceptanceCriteria: z.array(AcceptanceCriterionSchema).min(1),
  hintCount: z.number().int().min(1),
};

export const PublicJsExerciseSchema = z.object({
  ...ExerciseBase,
  kind: z.literal('js-code'),
  language: z.literal('js'),
  starterCode: z.string(),
});
export type PublicJsExercise = z.infer<typeof PublicJsExerciseSchema>;

export const PublicQuizExerciseSchema = z.object({
  ...ExerciseBase,
  kind: z.literal('quiz'),
  questionIds: z.array(IdSchema).min(1),
  passPercent: z.number().int().min(1).max(100),
});
export type PublicQuizExercise = z.infer<typeof PublicQuizExerciseSchema>;

export const PublicExerciseSchema = z.discriminatedUnion('kind', [
  PublicJsExerciseSchema,
  PublicQuizExerciseSchema,
]);
export type PublicExercise = z.infer<typeof PublicExerciseSchema>;

export const QuestionKindSchema = z.enum(['single', 'multi', 'fill-in', 'predict-output']);
export type QuestionKind = z.infer<typeof QuestionKindSchema>;

export const QuestionOptionSchema = z.object({ id: IdSchema, text: Text });
export type QuestionOption = z.infer<typeof QuestionOptionSchema>;

export const QuestionVariantSchema = z.object({
  prompt: Text,
  code: z.string().optional(),
  options: z.array(QuestionOptionSchema).optional(),
});
export type QuestionVariant = z.infer<typeof QuestionVariantSchema>;

/** Authoring + server shape. Never sent to the browser whole; see PublicQuestion. */
export const QuestionDefinitionSchema = z.object({
  id: IdSchema,
  version: z.number().int().positive(),
  kind: QuestionKindSchema,
  competencyIds: z.array(IdSchema).min(1),
  variants: z.array(QuestionVariantSchema).min(1),
});
export type QuestionDefinition = z.infer<typeof QuestionDefinitionSchema>;

/** One resolved variant, safe to send to the browser (no answers). */
export const PublicQuestionSchema = z.object({
  id: IdSchema,
  kind: QuestionKindSchema,
  variantIndex: z.number().int().min(0),
  prompt: Text,
  code: z.string().optional(),
  options: z.array(QuestionOptionSchema).optional(),
  competencyIds: z.array(IdSchema),
});
export type PublicQuestion = z.infer<typeof PublicQuestionSchema>;

export const ReferenceSolutionSchema = z.object({
  code: z.string().optional(),
  explanation: Text,
  alternatives: Text,
  commonMistakes: Text,
});
export type ReferenceSolution = z.infer<typeof ReferenceSolutionSchema>;

export const ReferencePageSummarySchema = z.object({ slug: IdSchema, title: Text, summary: Text });
export type ReferencePageSummary = z.infer<typeof ReferencePageSummarySchema>;
export const ReferencePageSchema = ReferencePageSummarySchema.extend({ markdown: Text });
export type ReferencePage = z.infer<typeof ReferencePageSchema>;
```

`packages/shared/src/grading.ts`:

```ts
import { z } from 'zod';
import { IdSchema } from './ids.ts';

/** Checks what the learner's program printed with console.log. */
export const StdoutCaseSchema = z.object({
  id: IdSchema,
  criterionId: IdSchema,
  kind: z.literal('stdout'),
  description: z.string().min(1),
  expectedLines: z.array(z.string()),
  /** exact: printed lines must equal expectedLines. includes-lines: each expected line appears, in order. */
  match: z.enum(['exact', 'includes-lines']),
  ignoreCase: z.boolean().optional(),
});
export type StdoutCase = z.infer<typeof StdoutCaseSchema>;

export const CodeGraderSchema = z.object({
  exerciseId: IdSchema,
  cases: z.array(StdoutCaseSchema).min(1),
});
export type CodeGrader = z.infer<typeof CodeGraderSchema>;

export const QuestionKeyVariantSchema = z.object({
  /** Option ids (single/multi) or accepted answers (fill-in/predict-output). */
  correct: z.array(z.string().min(1)).min(1),
  /** Why each option is right or wrong. Required for single/multi by the validator. */
  optionExplanations: z.record(z.string(), z.string().min(1)).optional(),
  explanation: z.string().min(1),
});
export type QuestionKeyVariant = z.infer<typeof QuestionKeyVariantSchema>;

export const QuestionKeySchema = z.object({
  questionId: IdSchema,
  variants: z.array(QuestionKeyVariantSchema).min(1),
});
export type QuestionKey = z.infer<typeof QuestionKeySchema>;
```

`packages/shared/src/sandbox.ts`:

```ts
import { z } from 'zod';

export const SandboxOutcomeKindSchema = z.enum([
  'ok',
  'runtime-error',
  'syntax-error',
  'timeout',
  'memory-limit',
  'output-limit',
  'internal-error',
]);
export type SandboxOutcomeKind = z.infer<typeof SandboxOutcomeKindSchema>;

export const SandboxLogSchema = z.object({
  stream: z.enum(['stdout', 'stderr']),
  text: z.string(),
});
export type SandboxLog = z.infer<typeof SandboxLogSchema>;

export const SandboxErrorInfoSchema = z.object({
  name: z.string(),
  message: z.string(),
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
});
export type SandboxErrorInfo = z.infer<typeof SandboxErrorInfoSchema>;

export const SandboxOutcomeSchema = z.object({
  kind: SandboxOutcomeKindSchema,
  logs: z.array(SandboxLogSchema),
  error: SandboxErrorInfoSchema.optional(),
  durationMs: z.number().nonnegative(),
  truncated: z.boolean(),
  internalMessage: z.string().optional(),
});
export type SandboxOutcome = z.infer<typeof SandboxOutcomeSchema>;

export const SandboxLimitsSchema = z.object({
  timeoutMs: z.number().int().min(100).max(10_000),
  memoryMb: z.number().int().min(16).max(512),
  maxOutputBytes: z.number().int().min(1_000).max(1_000_000),
});
export type SandboxLimits = z.infer<typeof SandboxLimitsSchema>;

/** Anything that can execute learner JavaScript. The sandbox implements it; tests fake it. */
export interface CodeRunner {
  run(code: string, limits?: Partial<SandboxLimits>): Promise<SandboxOutcome>;
}
```

`packages/shared/src/evaluation.ts`:

```ts
import { z } from 'zod';
import { IdSchema } from './ids.ts';

export const CategorySchema = z.enum([
  'correctness',
  'coverage',
  'reliability',
  'robustness',
  'quality',
  'defect-detection',
]);
export type Category = z.infer<typeof CategorySchema>;

export const RequirementResultSchema = z.object({
  criterionId: IdSchema,
  text: z.string(),
  status: z.enum(['met', 'not-met', 'not-evaluated']),
  message: z.string(),
  expected: z.string().optional(),
  actual: z.string().optional(),
});
export type RequirementResult = z.infer<typeof RequirementResultSchema>;

export const ResultErrorSchema = z.object({
  kind: z.string(),
  message: z.string(),
  explanation: z.string(),
  line: z.number().int().positive().optional(),
});
export type ResultError = z.infer<typeof ResultErrorSchema>;

export const ResultLogSchema = z.object({
  stream: z.enum(['stdout', 'stderr']),
  text: z.string(),
  truncated: z.boolean(),
});
export type ResultLog = z.infer<typeof ResultLogSchema>;

export const FindingSchema = z.object({
  ruleId: z.string(),
  category: CategorySchema,
  severity: z.enum(['info', 'warning', 'error']),
  advisory: z.boolean(),
  message: z.string(),
  line: z.number().int().positive().optional(),
});
export type Finding = z.infer<typeof FindingSchema>;

export const RecommendationSchema = z.object({
  kind: z.enum(['lesson', 'exercise', 'module', 'reference']),
  id: IdSchema,
  title: z.string(),
  reason: z.string(),
  /** For kind "exercise": the lesson that contains it, so the UI can link there. */
  lessonId: IdSchema.optional(),
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

export const EvaluationResultSchema = z.object({
  status: z.enum(['passed', 'failed', 'error']),
  score: z.object({
    percent: z.number().int().min(0).max(100),
    breakdown: z.array(
      z.object({
        category: CategorySchema,
        earned: z.number().nonnegative(),
        possible: z.number().nonnegative(),
      }),
    ),
  }),
  requirements: z.array(RequirementResultSchema),
  errors: z.array(ResultErrorSchema),
  logs: z.array(ResultLogSchema),
  findings: z.array(FindingSchema),
  defects: z.object({ detected: z.array(z.string()), missed: z.array(z.string()) }).optional(),
  artifacts: z
    .array(z.object({ kind: z.enum(['screenshot', 'trace', 'report']), path: z.string() }))
    .optional(),
  recommendations: z.array(RecommendationSchema),
  limitations: z.array(z.string()),
});
export type EvaluationResult = z.infer<typeof EvaluationResultSchema>;
```

`packages/shared/src/api.ts`:

```ts
import { z } from 'zod';
import {
  HintSchema,
  LessonSchema,
  ModuleSummarySchema,
  PublicExerciseSchema,
  PublicJsExerciseSchema,
  PublicQuestionSchema,
  ReferencePageSchema,
  ReferencePageSummarySchema,
  ReferenceSolutionSchema,
} from './content.ts';
import {
  EvaluationResultSchema,
  RecommendationSchema,
  ResultErrorSchema,
  ResultLogSchema,
} from './evaluation.ts';
import { IdSchema } from './ids.ts';
import { SandboxOutcomeKindSchema } from './sandbox.ts';

export const ApiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorSchema>;

export const LessonStatusSchema = z.enum(['not-started', 'in-progress', 'completed']);
export type LessonStatus = z.infer<typeof LessonStatusSchema>;
export const ExerciseStatusSchema = z.enum(['not-started', 'attempted', 'passed']);
export type ExerciseStatus = z.infer<typeof ExerciseStatusSchema>;
export const CompetencyLevelSchema = z.enum([
  'not-started',
  'introduced',
  'practicing',
  'proficient',
  'mastered',
]);
export type CompetencyLevel = z.infer<typeof CompetencyLevelSchema>;

const IsoDate = z.string();
const Code = z
  .string()
  .max(50_000, 'Your code is longer than 50 000 characters. Please shorten it.');

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  contentVersion: z.string(),
});

export const PrerequisiteRefSchema = z.object({ id: IdSchema, title: z.string() });

export const CurriculumResponseSchema = z.object({
  contentVersion: z.string(),
  phases: z.array(
    z.object({
      id: IdSchema,
      order: z.number().int(),
      title: z.string(),
      summary: z.string(),
      modules: z.array(
        ModuleSummarySchema.extend({
          status: LessonStatusSchema,
          lessons: z.array(
            z.object({
              id: IdSchema,
              order: z.number().int(),
              title: z.string(),
              summary: z.string(),
              estimatedMinutes: z.number().int(),
              status: LessonStatusSchema,
            }),
          ),
          assessment: z
            .object({
              id: IdSchema,
              title: z.string(),
              passPercent: z.number().int(),
              bestPercent: z.number().int().nullable(),
              passed: z.boolean(),
            })
            .nullable(),
          unmetPrerequisites: z.array(PrerequisiteRefSchema),
        }),
      ),
    }),
  ),
});
export type CurriculumResponse = z.infer<typeof CurriculumResponseSchema>;

export const LessonProgressDtoSchema = z.object({
  lessonId: IdSchema,
  status: LessonStatusSchema,
  lastStepIndex: z.number().int().min(0),
  timeSpentSec: z.number().int().min(0),
  completedAt: IsoDate.nullable(),
});
export type LessonProgressDto = z.infer<typeof LessonProgressDtoSchema>;

export const LessonProgressUpdateSchema = z.object({
  status: z.enum(['in-progress', 'completed']).optional(),
  lastStepIndex: z.number().int().min(0).optional(),
  timeSpentDeltaSec: z.number().int().min(0).max(60).optional(),
});
export type LessonProgressUpdate = z.infer<typeof LessonProgressUpdateSchema>;

export const LessonResponseSchema = z.object({
  lesson: LessonSchema,
  module: z.object({ id: IdSchema, title: z.string() }),
  progress: LessonProgressDtoSchema,
  exercises: z.array(PublicExerciseSchema),
  unmetPrerequisites: z.array(PrerequisiteRefSchema),
  previousLessonId: IdSchema.nullable(),
  nextLessonId: IdSchema.nullable(),
});
export type LessonResponse = z.infer<typeof LessonResponseSchema>;

export const SolutionAvailabilitySchema = z.object({
  available: z.boolean(),
  requiresConfirmation: z.boolean(),
  reason: z.string(),
});
export type SolutionAvailability = z.infer<typeof SolutionAvailabilitySchema>;

export const ExerciseStateDtoSchema = z.object({
  exerciseId: IdSchema,
  status: ExerciseStatusSchema,
  attempts: z.number().int().min(0),
  hintsRevealed: z.array(HintSchema),
  draftCode: z.string().nullable(),
  bestScore: z.number().int().min(0).max(100).nullable(),
  solution: SolutionAvailabilitySchema,
});
export type ExerciseStateDto = z.infer<typeof ExerciseStateDtoSchema>;

export const ExerciseResponseSchema = z.object({
  exercise: PublicExerciseSchema,
  questions: z.array(PublicQuestionSchema),
  state: ExerciseStateDtoSchema,
});
export type ExerciseResponse = z.infer<typeof ExerciseResponseSchema>;

export const DraftRequestSchema = z.object({ code: Code });
export const HintResponseSchema = z.object({
  hint: HintSchema,
  hintsRevealed: z.number().int(),
  hintCount: z.number().int(),
});
export type HintResponse = z.infer<typeof HintResponseSchema>;

export const RunRequestSchema = z.object({ code: Code });
export const RunResponseSchema = z.object({
  outcome: SandboxOutcomeKindSchema,
  logs: z.array(ResultLogSchema),
  errors: z.array(ResultErrorSchema),
  durationMs: z.number().nonnegative(),
});
export type RunResponse = z.infer<typeof RunResponseSchema>;

export const QuizAnswerSchema = z.object({
  questionId: IdSchema,
  variantIndex: z.number().int().min(0),
  answer: z.array(z.string().max(500)).max(20),
});
export type QuizAnswer = z.infer<typeof QuizAnswerSchema>;

export const SubmissionRequestSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('code'), code: Code }),
  z.object({ kind: z.literal('quiz'), answers: z.array(QuizAnswerSchema).min(1).max(50) }),
]);
export type SubmissionRequest = z.infer<typeof SubmissionRequestSchema>;

export const SubmissionSummarySchema = z.object({
  id: z.string(),
  exerciseId: IdSchema,
  exerciseTitle: z.string(),
  lessonId: IdSchema.nullable(),
  source: z.enum(['editor', 'quiz', 'cli']),
  status: z.enum(['passed', 'failed', 'error']),
  scorePercent: z.number().int().min(0).max(100),
  createdAt: IsoDate,
});
export type SubmissionSummary = z.infer<typeof SubmissionSummarySchema>;

export const SubmissionResponseSchema = z.object({
  submissionId: z.string(),
  result: EvaluationResultSchema,
  state: ExerciseStateDtoSchema,
});
export type SubmissionResponse = z.infer<typeof SubmissionResponseSchema>;

export const SolutionResponseSchema = z.object({ solution: ReferenceSolutionSchema });
export type SolutionResponse = z.infer<typeof SolutionResponseSchema>;

export const SubmissionListResponseSchema = z.object({
  submissions: z.array(SubmissionSummarySchema),
});
export const SubmissionDetailResponseSchema = z.object({
  submission: SubmissionSummarySchema.extend({ payload: SubmissionRequestSchema }),
  result: EvaluationResultSchema,
});
export type SubmissionDetailResponse = z.infer<typeof SubmissionDetailResponseSchema>;

export const AssessmentAttemptSummarySchema = z.object({
  id: z.string(),
  assessmentId: IdSchema,
  assessmentTitle: z.string(),
  startedAt: IsoDate,
  submittedAt: IsoDate.nullable(),
  scorePercent: z.number().int().nullable(),
  passed: z.boolean().nullable(),
});
export type AssessmentAttemptSummary = z.infer<typeof AssessmentAttemptSummarySchema>;

export const AssessmentInfoSchema = z.object({
  id: IdSchema,
  title: z.string(),
  moduleId: IdSchema,
  moduleTitle: z.string(),
  passPercent: z.number().int(),
  questionCount: z.number().int(),
  exerciseCount: z.number().int(),
});

export const AssessmentResponseSchema = z.object({
  assessment: AssessmentInfoSchema,
  attempts: z.array(AssessmentAttemptSummarySchema),
  bestPercent: z.number().int().nullable(),
  passed: z.boolean(),
});
export type AssessmentResponse = z.infer<typeof AssessmentResponseSchema>;

export const AssessmentStartResponseSchema = z.object({
  attemptId: z.string(),
  assessment: AssessmentInfoSchema,
  questions: z.array(PublicQuestionSchema),
  exercises: z.array(PublicJsExerciseSchema),
});
export type AssessmentStartResponse = z.infer<typeof AssessmentStartResponseSchema>;

export const AssessmentSubmitRequestSchema = z.object({
  answers: z.array(QuizAnswerSchema).max(50),
  code: z.record(IdSchema, Code),
});
export type AssessmentSubmitRequest = z.infer<typeof AssessmentSubmitRequestSchema>;

export const AssessmentItemResultSchema = z.object({
  itemId: IdSchema,
  kind: z.enum(['question', 'exercise']),
  title: z.string(),
  correct: z.boolean(),
  earned: z.number().nonnegative(),
  possible: z.number().positive(),
  feedback: z.string(),
  explanation: z.string(),
  competencyIds: z.array(IdSchema),
  result: EvaluationResultSchema.optional(),
});
export type AssessmentItemResult = z.infer<typeof AssessmentItemResultSchema>;

export const AssessmentResultResponseSchema = z.object({
  attemptId: z.string(),
  assessment: AssessmentInfoSchema,
  scorePercent: z.number().int().min(0).max(100),
  passed: z.boolean(),
  submittedAt: IsoDate,
  items: z.array(AssessmentItemResultSchema),
  recommendations: z.array(RecommendationSchema),
});
export type AssessmentResultResponse = z.infer<typeof AssessmentResultResponseSchema>;

export const AssessmentAttemptListResponseSchema = z.object({
  attempts: z.array(AssessmentAttemptSummarySchema),
});

export const DashboardResponseSchema = z.object({
  learnerName: z.string(),
  overall: z.object({
    lessonsCompleted: z.number().int(),
    lessonsTotal: z.number().int(),
    exercisesPassed: z.number().int(),
    exercisesTotal: z.number().int(),
    percent: z.number().int().min(0).max(100),
  }),
  continueLesson: z
    .object({
      lessonId: IdSchema,
      title: z.string(),
      moduleTitle: z.string(),
      status: LessonStatusSchema,
    })
    .nullable(),
  recommendations: z.array(RecommendationSchema),
  competencies: z.array(
    z.object({ id: IdSchema, title: z.string(), level: CompetencyLevelSchema }),
  ),
  weakAreas: z.array(z.object({ competencyId: IdSchema, title: z.string(), reason: z.string() })),
  recentSubmissions: z.array(SubmissionSummarySchema),
  upcomingAssessments: z.array(
    z.object({
      id: IdSchema,
      title: z.string(),
      moduleTitle: z.string(),
      ready: z.boolean(),
      bestPercent: z.number().int().nullable(),
    }),
  ),
});
export type DashboardResponse = z.infer<typeof DashboardResponseSchema>;

export const LearnerResponseSchema = z.object({ name: z.string(), createdAt: IsoDate });
export type LearnerResponse = z.infer<typeof LearnerResponseSchema>;
export const LearnerUpdateSchema = z.object({ name: z.string().trim().min(1).max(60) });
export const LearnerResetRequestSchema = z.object({ confirm: z.literal('RESET') });

export const ReferenceListResponseSchema = z.object({ pages: z.array(ReferencePageSummarySchema) });
export const ReferencePageResponseSchema = z.object({ page: ReferencePageSchema });
```

`packages/shared/src/index.ts`:

```ts
export * from './ids.ts';
export * from './registry.ts';
export * from './content.ts';
export * from './grading.ts';
export * from './sandbox.ts';
export * from './evaluation.ts';
export * from './api.ts';
```

- [ ] **Step 7: Run tests, lint, format, typecheck**

Run: `npx vitest run --project shared && npm run lint && npx prettier --write . && npm run typecheck`
Expected: all tests PASS; lint 0 problems; typecheck exits 0 for every workspace.

- [ ] **Step 8: Hand back to controller** (controller commits:
      `git add -A && git commit -m "Set up workspace tooling and shared contracts"`).
