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
