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

/**
 * Inline Markdown in learner-facing strings. The grading code writes some feedback strings with
 * `code spans` (backticks) around exact text, commands and file names, and the UI shows only code
 * spans: everything else in the string is plain text. Do not put other Markdown (emphasis, links,
 * lists) in these fields; it is not rendered. The strings with code spans are:
 * - `RequirementResult.text` and `RequirementResult.message`
 * - `ResultError.explanation`
 * - `Recommendation.reason`
 * - `AssessmentItemResult.title` and `AssessmentItemResult.feedback` (in `api.ts`)
 * These strings can contain text the learner produced (a printed line, a typed answer), so the UI
 * must never read it as HTML or as full Markdown. All other string fields are plain text, shown
 * as written: `expected`, `actual`, `ResultError.message`, `ResultLog.text` and `limitations`.
 * (`AssessmentItemResult.explanation` is different: the UI renders it as full Markdown.)
 */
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
