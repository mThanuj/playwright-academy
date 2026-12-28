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

// `title` and `feedback` are inline Markdown (code spans only); see RequirementResultSchema.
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
