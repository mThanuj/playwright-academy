import { createHash } from 'node:crypto';
import type {
  CodeGrader,
  Competency,
  Lesson,
  ModuleSummary,
  Phase,
  QuestionDefinition,
  QuestionKey,
  ReferencePage,
} from '@academy/shared';
import { assembleContent } from './assemble.ts';
import type { AssessmentDefinition, ExerciseDefinition } from './schema.ts';
import { validateCurriculum } from './validate.ts';

export type CurriculumAssessment = AssessmentDefinition & { moduleId: string };

export interface Curriculum {
  version: string;
  phases: Phase[];
  competencies: Competency[];
  competencyById: Map<string, Competency>;
  modules: ModuleSummary[];
  moduleById: Map<string, ModuleSummary>;
  lessons: Lesson[];
  lessonById: Map<string, Lesson>;
  exercises: ExerciseDefinition[];
  exerciseById: Map<string, ExerciseDefinition>;
  questionById: Map<string, QuestionDefinition>;
  assessments: CurriculumAssessment[];
  assessmentById: Map<string, CurriculumAssessment>;
  referencePages: ReferencePage[];
  referenceBySlug: Map<string, ReferencePage>;
  graderByExerciseId: Map<string, CodeGrader>;
  keyByQuestionId: Map<string, QuestionKey>;
  lessonIdByExerciseId: Map<string, string>;
}

export class CurriculumError extends Error {
  readonly errors: string[];
  constructor(errors: string[]) {
    super(`The curriculum has ${errors.length} problem(s):\n- ${errors.join('\n- ')}`);
    this.name = 'CurriculumError';
    this.errors = errors;
  }
}

export function loadCurriculum(
  source: unknown,
  grading: unknown,
  readFile?: (path: string) => string,
): Curriculum {
  const { assembled, errors } = assembleContent(source, grading, readFile);
  if (!assembled) throw new CurriculumError(errors);
  const all = [...errors, ...validateCurriculum(assembled)];
  if (all.length) throw new CurriculumError(all);

  const phases = [...assembled.phases].sort((a, b) => a.order - b.order);
  const phaseOrder = new Map(phases.map((p, i) => [p.id, i]));
  const moduleDefs = [...assembled.modules].sort(
    (a, b) => phaseOrder.get(a.phaseId)! - phaseOrder.get(b.phaseId)! || a.order - b.order,
  );
  const lessonById = new Map(assembled.lessons.map((l) => [l.id, l]));

  const modules: ModuleSummary[] = moduleDefs.map((m) => ({
    id: m.id,
    phaseId: m.phaseId,
    order: m.order,
    title: m.title,
    summary: m.summary,
    objectives: m.objectives,
    competencyIds: m.competencyIds,
    prerequisiteModuleIds: m.prerequisiteModuleIds,
    estimatedMinutes: m.estimatedMinutes,
    lessonIds: [...m.lessons].sort((a, b) => a.order - b.order).map((l) => l.id),
    assessmentId: m.assessment?.id ?? null,
  }));
  const lessons = modules.flatMap((m) => m.lessonIds.map((id) => lessonById.get(id)!));
  const assessments = moduleDefs.flatMap((m) =>
    m.assessment ? [{ ...m.assessment, moduleId: m.id }] : [],
  );

  const lessonIdByExerciseId = new Map<string, string>();
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      for (const block of step.blocks) {
        if (block.type === 'exercise' && !lessonIdByExerciseId.has(block.exerciseId))
          lessonIdByExerciseId.set(block.exerciseId, lesson.id);
      }
    }
  }

  const versionSource = {
    ...assembled,
    modules: assembled.modules.map(({ sourceDir: _sourceDir, ...rest }) => rest),
  };
  const version = createHash('sha256')
    .update(JSON.stringify(versionSource))
    .digest('hex')
    .slice(0, 12);

  return {
    version,
    phases,
    competencies: assembled.competencies,
    competencyById: new Map(assembled.competencies.map((x) => [x.id, x])),
    modules,
    moduleById: new Map(modules.map((m) => [m.id, m])),
    lessons,
    lessonById,
    exercises: assembled.exercises,
    exerciseById: new Map(assembled.exercises.map((e) => [e.id, e])),
    questionById: new Map(assembled.questions.map((q) => [q.id, q])),
    assessments,
    assessmentById: new Map(assessments.map((a) => [a.id, a])),
    referencePages: assembled.referencePages,
    referenceBySlug: new Map(assembled.referencePages.map((r) => [r.slug, r])),
    graderByExerciseId: new Map(assembled.graders.map((g) => [g.exerciseId, g])),
    keyByQuestionId: new Map(assembled.questionKeys.map((k) => [k.questionId, k])),
    lessonIdByExerciseId,
  };
}
