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
