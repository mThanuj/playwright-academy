import {
  pickVariant,
  toPublicExercise,
  type Curriculum,
  type CurriculumAssessment,
} from '@academy/curriculum';
import { evaluateCodeSubmission, gradeQuestion } from '@academy/evaluation';
import type {
  AssessmentAttemptSummary,
  AssessmentItemResult,
  AssessmentSubmitRequest,
  CodeRunner,
  PublicJsExercise,
  Recommendation,
} from '@academy/shared';
import type { AssessmentAttempt } from '../generated/prisma/client.ts';
import { lessonForCompetencies } from './recommend.ts';

export function assessmentInfo(c: Curriculum, assessment: CurriculumAssessment) {
  return {
    id: assessment.id,
    title: assessment.title,
    moduleId: assessment.moduleId,
    moduleTitle: c.moduleById.get(assessment.moduleId)?.title ?? assessment.moduleId,
    passPercent: assessment.passPercent,
    questionCount: assessment.questionIds.length,
    exerciseCount: assessment.exerciseIds.length,
  };
}

export function toAttemptSummary(c: Curriculum, row: AssessmentAttempt): AssessmentAttemptSummary {
  return {
    id: row.id,
    assessmentId: row.assessmentId,
    assessmentTitle: c.assessmentById.get(row.assessmentId)?.title ?? row.assessmentId,
    startedAt: row.startedAt.toISOString(),
    submittedAt: row.submittedAt?.toISOString() ?? null,
    scorePercent: row.scorePercent,
    passed: row.passed,
  };
}

export interface AssessmentGrade {
  items: AssessmentItemResult[];
  scorePercent: number;
  passed: boolean;
  recommendations: Recommendation[];
}

export async function gradeAssessment(args: {
  curriculum: Curriculum;
  assessment: CurriculumAssessment;
  seed: number;
  body: AssessmentSubmitRequest;
  runner: CodeRunner;
}): Promise<AssessmentGrade> {
  const { curriculum: c, assessment, seed, body, runner } = args;
  const items: AssessmentItemResult[] = [];

  for (const qid of assessment.questionIds) {
    const def = c.questionById.get(qid)!;
    // Variant comes from the SERVER seed (client variantIndex is ignored), so answers can't pick easier variants.
    const variantIndex = pickVariant(seed, qid, def.variants.length);
    const given = body.answers.find((a) => a.questionId === qid);
    const grade = gradeQuestion(
      def,
      c.keyByQuestionId.get(qid)!,
      given ? { ...given, variantIndex } : undefined,
    );
    items.push({
      itemId: qid,
      kind: 'question',
      title: def.variants[variantIndex]!.prompt,
      correct: grade.correct,
      earned: grade.correct ? 1 : 0,
      possible: 1,
      feedback: grade.feedback,
      explanation: `${grade.explanation} Correct answer: ${grade.correctAnswer.join(', ')}.`,
      competencyIds: def.competencyIds,
    });
  }

  for (const eid of assessment.exerciseIds) {
    const def = c.exerciseById.get(eid)!; // js-code (validator guarantees)
    const code = body.code[eid] ?? '';
    const result = await evaluateCodeSubmission({
      exercise: toPublicExercise(def) as PublicJsExercise,
      grader: c.graderByExerciseId.get(eid)!,
      code,
      runner,
    });
    const earned = Math.round(2 * result.score.percent) / 100; // up to 2 points, partial credit
    items.push({
      itemId: eid,
      kind: 'exercise',
      title: def.title,
      correct: result.status === 'passed',
      earned,
      possible: 2,
      feedback:
        result.status === 'passed' ? 'Passed.' : 'Not yet. See the requirement details below.',
      explanation: result.requirements.map((r) => `${r.text}: ${r.message}`).join(' '),
      competencyIds: def.competencyIds,
      result,
    });
  }

  const earned = items.reduce((n, i) => n + i.earned, 0);
  const possible = items.reduce((n, i) => n + i.possible, 0);
  const scorePercent = possible === 0 ? 0 : Math.round((100 * earned) / possible);
  const passed = scorePercent >= assessment.passPercent;

  const recommendations: Recommendation[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item.correct || recommendations.length >= 5) continue;
    const lesson = lessonForCompetencies(c, item.competencyIds);
    if (!lesson || seen.has(lesson.id)) continue;
    seen.add(lesson.id);
    recommendations.push({
      kind: 'lesson',
      id: lesson.id,
      title: lesson.title,
      reason: `Review this lesson: you missed "${item.title}".`,
    });
  }

  return { items, scorePercent, passed, recommendations };
}
