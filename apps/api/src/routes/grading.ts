import { pickVariant, resolveQuestion, toPublicExercise } from '@academy/curriculum';
import {
  QuizInputError,
  evaluateCodeSubmission,
  evaluateQuizSubmission,
  explainSandboxOutcome,
  toResultLogs,
} from '@academy/evaluation';
import {
  AssessmentAttemptListResponseSchema,
  AssessmentResponseSchema,
  AssessmentResultResponseSchema,
  AssessmentStartResponseSchema,
  AssessmentSubmitRequestSchema,
  EvaluationResultSchema,
  RunRequestSchema,
  RunResponseSchema,
  SolutionResponseSchema,
  SubmissionDetailResponseSchema,
  SubmissionListResponseSchema,
  SubmissionRequestSchema,
  SubmissionResponseSchema,
  type AssessmentResultResponse,
  type EvaluationResult,
  type PublicJsExercise,
  type PublicQuizExercise,
  type SubmissionRequest,
} from '@academy/shared';
import { Router } from 'express';
import type { AppDeps } from '../app.ts';
import { HttpError, notFound, parseBody } from '../errors.ts';
import { assessmentInfo, gradeAssessment, toAttemptSummary } from '../grading/assessments.ts';
import { recommendationsForFailure } from '../grading/recommend.ts';
import { toSubmissionSummary } from '../grading/submissions.ts';
import { requireAssessment, requireLessonExercise } from '../lookups.ts';
import { ensureLearner, exerciseStateDto } from '../progress.ts';

const queryString = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

export function gradingRouter(deps: AppDeps): Router {
  const r = Router();
  const c = deps.curriculum;
  const now = () => (deps.now ?? (() => new Date()))();
  const random = () => (deps.random ?? Math.random)();

  r.post('/run', async (req, res) => {
    const body = parseBody(RunRequestSchema, req.body);
    const outcome = await deps.runner.run(body.code);
    res.json(
      RunResponseSchema.parse({
        outcome: outcome.kind,
        logs: toResultLogs(outcome),
        errors: explainSandboxOutcome(outcome),
        durationMs: outcome.durationMs,
      }),
    );
  });

  r.post('/exercises/:exerciseId/submissions', async (req, res) => {
    const def = requireLessonExercise(c, req.params.exerciseId);
    const body: SubmissionRequest = parseBody(SubmissionRequestSchema, req.body);
    const expected = def.kind === 'js-code' ? 'code' : 'quiz';
    if (body.kind !== expected) {
      throw new HttpError(
        400,
        'WRONG_SUBMISSION_KIND',
        `This exercise expects ${expected === 'code' ? 'code' : 'quiz answers'}.`,
      );
    }

    let result: EvaluationResult;
    if (body.kind === 'code' && def.kind === 'js-code') {
      result = await evaluateCodeSubmission({
        exercise: toPublicExercise(def) as PublicJsExercise,
        grader: c.graderByExerciseId.get(def.id)!,
        code: body.code,
        runner: deps.runner,
      });
    } else if (body.kind === 'quiz' && def.kind === 'quiz') {
      try {
        result = evaluateQuizSubmission({
          exercise: toPublicExercise(def) as PublicQuizExercise,
          questions: def.questionIds.map((id) => c.questionById.get(id)!),
          keys: def.questionIds.map((id) => c.keyByQuestionId.get(id)!),
          answers: body.answers,
        });
      } catch (err) {
        if (err instanceof QuizInputError) {
          throw new HttpError(400, 'INVALID_ANSWER', err.message);
        }
        throw err;
      }
    } else {
      throw new HttpError(
        400,
        'WRONG_SUBMISSION_KIND',
        'This submission does not fit the exercise.',
      );
    }
    const passed = result.status === 'passed';
    if (!passed) result = { ...result, recommendations: recommendationsForFailure(c, def.id) };

    await ensureLearner(deps.db);
    const submissionId = await deps.db.$transaction(async (tx) => {
      const submission = await tx.submission.create({
        data: {
          exerciseId: def.id,
          exerciseVersion: def.version,
          source: body.kind === 'code' ? 'editor' : 'quiz',
          payload: JSON.stringify(body),
          result: JSON.stringify(result),
          status: result.status,
          scorePercent: result.score.percent,
        },
      });
      const existing = await tx.exerciseProgress.findUnique({ where: { exerciseId: def.id } });
      const status = passed || existing?.status === 'passed' ? 'passed' : 'attempted';
      const bestScore = Math.max(existing?.bestScore ?? 0, result.score.percent);
      const draft = body.kind === 'code' ? { draftCode: body.code } : {};
      await tx.exerciseProgress.upsert({
        where: { exerciseId: def.id },
        create: {
          exerciseId: def.id,
          attempts: 1,
          failedAttempts: passed ? 0 : 1,
          status,
          bestScore,
          ...draft,
        },
        update: {
          attempts: (existing?.attempts ?? 0) + 1,
          failedAttempts: (existing?.failedAttempts ?? 0) + (passed ? 0 : 1),
          status,
          bestScore,
          ...draft,
        },
      });
      return submission.id;
    });

    res.status(201).json(
      SubmissionResponseSchema.parse({
        submissionId,
        result,
        state: await exerciseStateDto(deps.db, c, def.id),
      }),
    );
  });

  r.get('/exercises/:exerciseId/solution', async (req, res) => {
    const def = requireLessonExercise(c, req.params.exerciseId);
    const { solution } = await exerciseStateDto(deps.db, c, def.id);
    if (!solution.available) {
      throw new HttpError(403, 'SOLUTION_LOCKED', solution.reason);
    }
    if (solution.requiresConfirmation && queryString(req.query.confirm) !== 'true') {
      throw new HttpError(409, 'CONFIRMATION_REQUIRED', solution.reason);
    }
    await ensureLearner(deps.db);
    const row = await deps.db.exerciseProgress.findUnique({ where: { exerciseId: def.id } });
    if (!row?.solutionViewedAt) {
      await deps.db.exerciseProgress.upsert({
        where: { exerciseId: def.id },
        create: { exerciseId: def.id, solutionViewedAt: now() },
        update: { solutionViewedAt: now() },
      });
    }
    res.json(SolutionResponseSchema.parse({ solution: def.referenceSolution }));
  });

  r.get('/submissions', async (req, res) => {
    const exerciseId = queryString(req.query.exerciseId);
    const requested = Number.parseInt(queryString(req.query.limit) ?? '', 10);
    const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 100) : 20;
    const rows = await deps.db.submission.findMany({
      where: exerciseId ? { exerciseId } : {},
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    res.json(
      SubmissionListResponseSchema.parse({
        submissions: rows.map((row) => toSubmissionSummary(c, row)),
      }),
    );
  });

  r.get('/submissions/:submissionId', async (req, res) => {
    const row = await deps.db.submission.findUnique({ where: { id: req.params.submissionId } });
    if (!row) throw notFound('that submission');
    res.json(
      SubmissionDetailResponseSchema.parse({
        submission: { ...toSubmissionSummary(c, row), payload: JSON.parse(row.payload) },
        result: EvaluationResultSchema.parse(JSON.parse(row.result)),
      }),
    );
  });

  r.get('/assessment-attempts', async (_req, res) => {
    const rows = await deps.db.assessmentAttempt.findMany({
      where: { submittedAt: { not: null } },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      take: 20,
    });
    res.json(
      AssessmentAttemptListResponseSchema.parse({
        attempts: rows.map((row) => toAttemptSummary(c, row)),
      }),
    );
  });

  r.get('/assessments/attempts/:attemptId', async (req, res) => {
    const row = await deps.db.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
    });
    if (!row) throw notFound('that assessment attempt');
    if (!row.submittedAt || !row.result) {
      // The details name the assessment, so the page can link back to it.
      throw new HttpError(
        409,
        'NOT_SUBMITTED',
        'This attempt has not been submitted yet, so there are no results to show.',
        { assessmentId: row.assessmentId },
      );
    }
    res.json(AssessmentResultResponseSchema.parse(JSON.parse(row.result)));
  });

  r.post('/assessments/attempts/:attemptId/submit', async (req, res) => {
    const row = await deps.db.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
    });
    if (!row) throw notFound('that assessment attempt');
    const alreadySubmitted = () =>
      new HttpError(
        409,
        'ALREADY_SUBMITTED',
        'This attempt was already submitted. Start a new attempt to try again.',
      );
    if (row.submittedAt) throw alreadySubmitted();
    const body = parseBody(AssessmentSubmitRequestSchema, req.body);
    const assessment = requireAssessment(c, row.assessmentId);

    const grade = await gradeAssessment({
      curriculum: c,
      assessment,
      seed: row.seed,
      body,
      runner: deps.runner,
    });
    const submittedAt = now();
    const response: AssessmentResultResponse = AssessmentResultResponseSchema.parse({
      attemptId: row.id,
      assessment: assessmentInfo(c, assessment),
      scorePercent: grade.scorePercent,
      passed: grade.passed,
      submittedAt: submittedAt.toISOString(),
      items: grade.items,
      recommendations: grade.recommendations,
    });
    // Guard against two submissions of the same attempt racing each other while grading ran.
    const updated = await deps.db.assessmentAttempt.updateMany({
      where: { id: row.id, submittedAt: null },
      data: {
        submittedAt,
        scorePercent: grade.scorePercent,
        passed: grade.passed,
        answers: JSON.stringify(body),
        result: JSON.stringify(response),
      },
    });
    if (updated.count === 0) throw alreadySubmitted();
    res.json(response);
  });

  r.get('/assessments/:assessmentId', async (req, res) => {
    const assessment = requireAssessment(c, req.params.assessmentId);
    const rows = await deps.db.assessmentAttempt.findMany({
      where: { assessmentId: assessment.id },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    });
    const scores = rows.flatMap((row) => (row.scorePercent === null ? [] : [row.scorePercent]));
    res.json(
      AssessmentResponseSchema.parse({
        assessment: assessmentInfo(c, assessment),
        attempts: rows.map((row) => toAttemptSummary(c, row)),
        bestPercent: scores.length ? Math.max(...scores) : null,
        passed: rows.some((row) => row.passed === true),
      }),
    );
  });

  r.post('/assessments/:assessmentId/attempts', async (req, res) => {
    const assessment = requireAssessment(c, req.params.assessmentId);
    await ensureLearner(deps.db);
    const seed = Math.floor(random() * 2 ** 31);
    const attempt = await deps.db.assessmentAttempt.create({
      data: { assessmentId: assessment.id, seed },
    });
    res.status(201).json(
      AssessmentStartResponseSchema.parse({
        attemptId: attempt.id,
        assessment: assessmentInfo(c, assessment),
        questions: assessment.questionIds.map((qid) => {
          const q = c.questionById.get(qid)!;
          return resolveQuestion(q, pickVariant(seed, q.id, q.variants.length));
        }),
        exercises: assessment.exerciseIds.map((eid) => toPublicExercise(c.exerciseById.get(eid)!)),
      }),
    );
  });

  return r;
}
