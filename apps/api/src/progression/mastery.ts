import type { Curriculum } from '@academy/curriculum';
import type { CompetencyLevel, LessonStatus, Recommendation } from '@academy/shared';
import { unmetPrerequisites } from '../routes/curriculum.ts';
import type { ProgressFacts } from './facts.ts';

const lessonStatus = (f: ProgressFacts, id: string): LessonStatus =>
  f.lessons.get(id)?.status ?? 'not-started';
const exercisePassed = (f: ProgressFacts, id: string): boolean =>
  f.exercises.get(id)?.status === 'passed';

/** Exercises embedded in lessons, in learning-path order. */
function embeddedExercises(c: Curriculum) {
  const lessonOrder = new Map(c.lessons.map((l, i) => [l.id, i]));
  return c.exercises
    .filter((e) => c.lessonIdByExerciseId.has(e.id))
    .sort(
      (a, b) =>
        lessonOrder.get(c.lessonIdByExerciseId.get(a.id)!)! -
        lessonOrder.get(c.lessonIdByExerciseId.get(b.id)!)!,
    );
}

function relatedLessons(c: Curriculum, competencyId: string) {
  return c.lessons.filter((l) => l.competencyIds.includes(competencyId));
}
function relatedExercises(c: Curriculum, competencyId: string) {
  return embeddedExercises(c).filter((e) => e.competencyIds.includes(competencyId));
}

export function competencyLevels(c: Curriculum, f: ProgressFacts): Map<string, CompetencyLevel> {
  const levels = new Map<string, CompetencyLevel>();
  for (const comp of c.competencies) {
    const lessons = relatedLessons(c, comp.id);
    const exercises = relatedExercises(c, comp.id);
    const completedLessonIds = new Set(
      lessons.filter((l) => lessonStatus(f, l.id) === 'completed').map((l) => l.id),
    );
    const proficient =
      completedLessonIds.size >= 1 &&
      exercises
        .filter((e) => completedLessonIds.has(c.lessonIdByExerciseId.get(e.id)!))
        .every((e) => exercisePassed(f, e.id)) &&
      (exercises.length === 0 || exercises.some((e) => exercisePassed(f, e.id)));
    const covered = c.assessments.some(
      (a) =>
        c.moduleById.get(a.moduleId)?.competencyIds.includes(comp.id) &&
        f.assessments.get(a.id)?.passed === true,
    );

    let level: CompetencyLevel;
    if (proficient && covered) level = 'mastered';
    else if (proficient) level = 'proficient';
    else if (exercises.some((e) => exercisePassed(f, e.id))) level = 'practicing';
    else if (lessons.some((l) => lessonStatus(f, l.id) !== 'not-started')) level = 'introduced';
    else level = 'not-started';
    levels.set(comp.id, level);
  }
  return levels;
}

export function weakAreas(
  c: Curriculum,
  f: ProgressFacts,
): { competencyId: string; reason: string }[] {
  const out: { competencyId: string; reason: string }[] = [];
  for (const comp of c.competencies) {
    const failing = relatedExercises(c, comp.id).filter(
      (e) => !exercisePassed(f, e.id) && (f.exercises.get(e.id)?.failedAttempts ?? 0) > 0,
    );
    const failed = failing.reduce((sum, e) => sum + f.exercises.get(e.id)!.failedAttempts, 0);
    if (failed >= 2) {
      out.push({
        competencyId: comp.id,
        reason: `${failed} unsuccessful attempts on ${failing.map((e) => e.title).join(', ')}`,
      });
      continue;
    }
    const missed = c.assessments.find((a) =>
      f.assessments.get(a.id)?.latestFailedCompetencies.includes(comp.id),
    );
    if (missed) {
      out.push({ competencyId: comp.id, reason: `Missed questions in ${missed.title}` });
    }
  }
  return out;
}

export function continueLesson(c: Curriculum, f: ProgressFacts): string | null {
  const inProgress = c.lessons
    .filter((l) => lessonStatus(f, l.id) === 'in-progress')
    .sort(
      (a, b) => f.lessons.get(b.id)!.updatedAt.getTime() - f.lessons.get(a.id)!.updatedAt.getTime(),
    );
  if (inProgress[0]) return inProgress[0].id;
  return c.lessons.find((l) => lessonStatus(f, l.id) !== 'completed')?.id ?? null;
}

export function recommendations(c: Curriculum, f: ProgressFacts, limit = 5): Recommendation[] {
  const out: Recommendation[] = [];
  const seen = new Set<string>();
  const add = (r: Recommendation) => {
    const key = `${r.kind}:${r.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(r);
  };
  const exercises = embeddedExercises(c);

  // 1. Review lessons for attempted-but-unpassed exercises, plus extra practice.
  for (const ex of exercises) {
    if (f.exercises.get(ex.id)?.status !== 'attempted') continue;
    const lesson = c.lessonById.get(c.lessonIdByExerciseId.get(ex.id)!)!;
    add({
      kind: 'lesson',
      id: lesson.id,
      title: lesson.title,
      reason: `Review "${lesson.title}" before trying "${ex.title}" again.`,
    });
    const other = exercises.find(
      (o) =>
        o.id !== ex.id &&
        !exercisePassed(f, o.id) &&
        o.competencyIds.some((k) => ex.competencyIds.includes(k)),
    );
    if (other) {
      add({
        kind: 'exercise',
        id: other.id,
        title: other.title,
        lessonId: c.lessonIdByExerciseId.get(other.id)!,
        reason: 'Extra practice on the same skill.',
      });
    }
  }

  // 2. Weak areas.
  for (const w of weakAreas(c, f)) {
    const lessons = relatedLessons(c, w.competencyId);
    const lesson = lessons.find((l) => lessonStatus(f, l.id) !== 'completed') ?? lessons[0];
    if (!lesson) continue;
    add({
      kind: 'lesson',
      id: lesson.id,
      title: lesson.title,
      reason: `Weak area: ${c.competencyById.get(w.competencyId)?.title ?? w.competencyId}.`,
    });
  }

  // 3 + 4. Prerequisites of, then, the continue lesson itself.
  const nextId = continueLesson(c, f);
  const next = nextId ? c.lessonById.get(nextId) : undefined;
  if (next) {
    const mod = c.moduleById.get(next.moduleId)!;
    for (const pre of unmetPrerequisites(c, mod.id, (id) => lessonStatus(f, id))) {
      add({
        kind: 'module',
        id: pre.id,
        title: pre.title,
        reason: `Recommended before "${mod.title}".`,
      });
    }
    add({ kind: 'lesson', id: next.id, title: next.title, reason: 'Next on your learning path.' });
  }

  // 5. Finished lessons but no passed assessment.
  for (const mod of c.modules) {
    const assessment = mod.assessmentId ? c.assessmentById.get(mod.assessmentId) : undefined;
    if (!assessment) continue;
    if (
      mod.lessonIds.every((id) => lessonStatus(f, id) === 'completed') &&
      f.assessments.get(assessment.id)?.passed !== true
    ) {
      add({
        kind: 'module',
        id: mod.id,
        title: assessment.title,
        reason: 'You finished the lessons. Take the assessment to show mastery.',
      });
    }
  }

  return out.slice(0, limit);
}
