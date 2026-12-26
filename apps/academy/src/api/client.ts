import {
  ApiErrorSchema,
  AssessmentAttemptListResponseSchema,
  AssessmentResponseSchema,
  AssessmentResultResponseSchema,
  AssessmentStartResponseSchema,
  CurriculumResponseSchema,
  DashboardResponseSchema,
  ExerciseResponseSchema,
  ExerciseStateDtoSchema,
  HealthResponseSchema,
  HintResponseSchema,
  LearnerResponseSchema,
  LessonProgressDtoSchema,
  LessonResponseSchema,
  ReferenceListResponseSchema,
  ReferencePageResponseSchema,
  RunResponseSchema,
  SolutionResponseSchema,
  SubmissionDetailResponseSchema,
  SubmissionListResponseSchema,
  SubmissionResponseSchema,
  type AssessmentSubmitRequest,
  type LessonProgressUpdate,
  type SubmissionRequest,
} from '@academy/shared';
import { z } from 'zod';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<S extends z.ZodType>(
  schema: S,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<z.infer<S>> {
  let res: Response;
  const method = init.method ?? 'GET';
  try {
    res = await fetch(`/api${path}`, {
      method,
      // The API refuses every non-GET request without this header, even one with no body.
      headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK',
      "Can't reach the academy server. Is `npm start` still running in your terminal?",
    );
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(body);
    if (parsed.success)
      throw new ApiError(
        res.status,
        parsed.data.error.code,
        parsed.data.error.message,
        parsed.data.error.details,
      );
    throw new ApiError(
      res.status,
      'UNKNOWN',
      `The academy server answered with status ${res.status}.`,
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new ApiError(
      res.status,
      'BAD_RESPONSE',
      'The academy server sent an unexpected answer. Try reloading the page.',
    );
  return parsed.data;
}

const enc = encodeURIComponent;
const OkSchema = z.object({ ok: z.literal(true) });

export const api = {
  health: () => request(HealthResponseSchema, '/health'),
  curriculum: () => request(CurriculumResponseSchema, '/curriculum'),
  lesson: (id: string) => request(LessonResponseSchema, `/lessons/${enc(id)}`),
  updateLessonProgress: (id: string, body: LessonProgressUpdate) =>
    request(LessonProgressDtoSchema, `/lessons/${enc(id)}/progress`, { method: 'POST', body }),
  exercise: (id: string) => request(ExerciseResponseSchema, `/exercises/${enc(id)}`),
  saveDraft: (id: string, code: string) =>
    request(ExerciseStateDtoSchema, `/exercises/${enc(id)}/draft`, {
      method: 'PUT',
      body: { code },
    }),
  nextHint: (id: string) =>
    request(HintResponseSchema, `/exercises/${enc(id)}/hints/next`, { method: 'POST', body: {} }),
  run: (code: string) => request(RunResponseSchema, '/run', { method: 'POST', body: { code } }),
  submit: (id: string, body: SubmissionRequest) =>
    request(SubmissionResponseSchema, `/exercises/${enc(id)}/submissions`, {
      method: 'POST',
      body,
    }),
  solution: (id: string, confirm: boolean) =>
    request(
      SolutionResponseSchema,
      `/exercises/${enc(id)}/solution${confirm ? '?confirm=true' : ''}`,
    ),
  submissions: (params: { exerciseId?: string; limit?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.exerciseId) q.set('exerciseId', params.exerciseId);
    if (params.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return request(SubmissionListResponseSchema, `/submissions${qs ? `?${qs}` : ''}`);
  },
  submission: (id: string) => request(SubmissionDetailResponseSchema, `/submissions/${enc(id)}`),
  assessment: (id: string) => request(AssessmentResponseSchema, `/assessments/${enc(id)}`),
  startAssessment: (id: string) =>
    request(AssessmentStartResponseSchema, `/assessments/${enc(id)}/attempts`, {
      method: 'POST',
      body: {},
    }),
  submitAssessment: (attemptId: string, body: AssessmentSubmitRequest) =>
    request(AssessmentResultResponseSchema, `/assessments/attempts/${enc(attemptId)}/submit`, {
      method: 'POST',
      body,
    }),
  assessmentAttempts: () => request(AssessmentAttemptListResponseSchema, '/assessment-attempts'),
  assessmentAttempt: (attemptId: string) =>
    request(AssessmentResultResponseSchema, `/assessments/attempts/${enc(attemptId)}`),
  dashboard: () => request(DashboardResponseSchema, '/dashboard'),
  learner: () => request(LearnerResponseSchema, '/learner'),
  updateLearner: (name: string) =>
    request(LearnerResponseSchema, '/learner', { method: 'PATCH', body: { name } }),
  resetLearner: () =>
    request(OkSchema, '/learner/reset', { method: 'POST', body: { confirm: 'RESET' } }),
  referenceList: () => request(ReferenceListResponseSchema, '/reference'),
  referencePage: (slug: string) => request(ReferencePageResponseSchema, `/reference/${enc(slug)}`),
};
