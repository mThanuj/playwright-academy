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
