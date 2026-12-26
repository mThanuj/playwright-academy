import type { AssembledContent } from './assemble.ts';

/** Reports each repeated id; `where` names the list when the ids must be unique within it. */
function duplicates(kind: string, ids: string[], errors: string[], where?: string) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) errors.push(`Duplicate ${kind} id "${id}"${where ? ` in ${where}` : ''}.`);
    seen.add(id);
  }
}

export function validateCurriculum(c: AssembledContent): string[] {
  const errors: string[] = [];
  const assessments = c.modules.flatMap((m) =>
    m.assessment ? [{ ...m.assessment, moduleId: m.id }] : [],
  );

  duplicates(
    'phase',
    c.phases.map((p) => p.id),
    errors,
  );
  duplicates(
    'competency',
    c.competencies.map((x) => x.id),
    errors,
  );
  duplicates(
    'module',
    c.modules.map((m) => m.id),
    errors,
  );
  duplicates(
    'lesson',
    c.lessons.map((l) => l.id),
    errors,
  );
  duplicates(
    'exercise',
    c.exercises.map((e) => e.id),
    errors,
  );
  duplicates(
    'question',
    c.questions.map((q) => q.id),
    errors,
  );
  duplicates(
    'assessment',
    assessments.map((a) => a.id),
    errors,
  );
  duplicates(
    'reference page',
    c.referencePages.map((r) => r.slug),
    errors,
  );
  duplicates(
    'grader',
    c.graders.map((g) => g.exerciseId),
    errors,
  );
  duplicates(
    'answer key',
    c.questionKeys.map((k) => k.questionId),
    errors,
  );

  const phases = new Set(c.phases.map((p) => p.id));
  const competencies = new Set(c.competencies.map((x) => x.id));
  const modules = new Map(c.modules.map((m) => [m.id, m]));
  const exercises = new Map(c.exercises.map((e) => [e.id, e]));
  const questions = new Map(c.questions.map((q) => [q.id, q]));
  const keys = new Map(c.questionKeys.map((k) => [k.questionId, k]));
  const graders = new Map(c.graders.map((g) => [g.exerciseId, g]));

  const checkCompetencies = (owner: string, ids: string[]) => {
    for (const id of ids)
      if (!competencies.has(id)) errors.push(`${owner} refers to unknown competency "${id}".`);
  };

  for (const comp of c.competencies)
    if (!phases.has(comp.phaseId))
      errors.push(`Competency "${comp.id}" refers to unknown phase "${comp.phaseId}".`);

  for (const m of c.modules) {
    if (!phases.has(m.phaseId))
      errors.push(`Module "${m.id}" refers to unknown phase "${m.phaseId}".`);
    checkCompetencies(`Module "${m.id}"`, m.competencyIds);
    for (const p of m.prerequisiteModuleIds)
      if (!modules.has(p))
        errors.push(`Module "${m.id}" lists unknown prerequisite module "${p}".`);
    const orders = new Set<number>();
    for (const l of m.lessons) {
      if (orders.has(l.order))
        errors.push(`Module "${m.id}" has two lessons with order ${l.order}.`);
      orders.add(l.order);
    }
  }

  // Prerequisite cycles (DFS).
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string, path: string[]) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') {
      const start = path.indexOf(id);
      errors.push(`Module prerequisites form a cycle: ${[...path.slice(start), id].join(' -> ')}.`);
      return;
    }
    state.set(id, 'visiting');
    for (const p of modules.get(id)?.prerequisiteModuleIds ?? [])
      if (modules.has(p)) visit(p, [...path, id]);
    state.set(id, 'done');
  };
  for (const m of c.modules) visit(m.id, []);

  const usedExercises = new Set<string>();
  const usedQuestions = new Set<string>();

  for (const lesson of c.lessons) {
    checkCompetencies(`Lesson "${lesson.id}"`, lesson.competencyIds);
    let hasCode = false;
    lesson.steps.forEach((step, i) => {
      for (const block of step.blocks) {
        if (block.type !== 'exercise') continue;
        const ex = exercises.get(block.exerciseId);
        if (!ex) {
          errors.push(
            `Lesson "${lesson.id}" step ${i + 1} embeds unknown exercise "${block.exerciseId}".`,
          );
          continue;
        }
        usedExercises.add(ex.id);
        if (ex.kind === 'js-code') hasCode = true;
      }
    });
    const kinds = new Set(lesson.steps.map((s) => s.kind));
    if (!kinds.has('learn')) errors.push(`Lesson "${lesson.id}" needs at least one Learn step.`);
    if (hasCode) {
      const missing = (['guided', 'challenge', 'review'] as const).filter((k) => !kinds.has(k));
      if (missing.length)
        errors.push(
          `Lesson "${lesson.id}" has code exercises, so it needs guided, challenge and review steps (missing: ${missing.join(', ')}).`,
        );
    }
  }

  for (const a of assessments) {
    if (a.questionIds.length + a.exerciseIds.length === 0)
      errors.push(`Assessment "${a.id}" has no questions or exercises.`);
    duplicates('question', a.questionIds, errors, `assessment "${a.id}"`);
    duplicates('exercise', a.exerciseIds, errors, `assessment "${a.id}"`);
    for (const q of a.questionIds) {
      if (!questions.has(q)) errors.push(`Assessment "${a.id}" refers to unknown question "${q}".`);
      usedQuestions.add(q);
    }
    for (const e of a.exerciseIds) {
      const ex = exercises.get(e);
      if (!ex) errors.push(`Assessment "${a.id}" refers to unknown exercise "${e}".`);
      else if (ex.kind !== 'js-code')
        errors.push(`Assessment "${a.id}" can only include js-code exercises; "${e}" is a quiz.`);
      usedExercises.add(e);
    }
  }

  for (const ex of c.exercises) {
    checkCompetencies(`Exercise "${ex.id}"`, ex.competencyIds);
    duplicates(
      'acceptance criterion',
      ex.acceptanceCriteria.map((k) => k.id),
      errors,
      `exercise "${ex.id}"`,
    );
    if (!usedExercises.has(ex.id))
      errors.push(`Exercise "${ex.id}" is not used by any lesson or assessment.`);
    if (ex.kind === 'js-code') {
      if (ex.hints.length < 2)
        errors.push(`Exercise "${ex.id}" needs at least 2 hints (it has ${ex.hints.length}).`);
      const grader = graders.get(ex.id);
      if (!grader) {
        errors.push(`Exercise "${ex.id}" has no grader.`);
        continue;
      }
      const criteria = new Set(ex.acceptanceCriteria.map((k) => k.id));
      for (const kase of grader.cases) {
        if (!criteria.has(kase.criterionId))
          errors.push(
            `Grader for "${ex.id}" case "${kase.id}" refers to unknown criterion "${kase.criterionId}".`,
          );
      }
      for (const k of criteria) {
        if (!grader.cases.some((kase) => kase.criterionId === k))
          errors.push(
            `Acceptance criterion "${k}" of exercise "${ex.id}" is not checked by any grader case.`,
          );
      }
    } else {
      duplicates('question', ex.questionIds, errors, `quiz "${ex.id}"`);
      for (const q of ex.questionIds) {
        if (!questions.has(q)) errors.push(`Quiz "${ex.id}" refers to unknown question "${q}".`);
        usedQuestions.add(q);
      }
    }
  }

  for (const g of c.graders) {
    duplicates(
      'grader case',
      g.cases.map((k) => k.id),
      errors,
      `the grader for "${g.exerciseId}"`,
    );
    const ex = exercises.get(g.exerciseId);
    if (!ex) errors.push(`Grader refers to unknown exercise "${g.exerciseId}".`);
    else if (ex.kind !== 'js-code')
      errors.push(
        `Grader for "${g.exerciseId}" is not allowed: only js-code exercises have graders.`,
      );
  }

  for (const k of c.questionKeys)
    if (!questions.has(k.questionId))
      errors.push(`Answer key refers to unknown question "${k.questionId}".`);

  for (const q of c.questions) {
    checkCompetencies(`Question "${q.id}"`, q.competencyIds);
    if (!usedQuestions.has(q.id))
      errors.push(`Question "${q.id}" is not used by any quiz or assessment.`);
    const key = keys.get(q.id);
    if (!key) {
      errors.push(`Question "${q.id}" has no answer key.`);
      continue;
    }
    if (key.variants.length !== q.variants.length) {
      errors.push(
        `Answer key for "${q.id}" has ${key.variants.length} variants but the question has ${q.variants.length}.`,
      );
      continue;
    }
    q.variants.forEach((variant, v) => {
      const kv = key.variants[v]!;
      const isChoice = q.kind === 'single' || q.kind === 'multi';
      if (isChoice) {
        const options = variant.options ?? [];
        if (options.length < 2)
          errors.push(`Question "${q.id}" variant ${v} needs at least 2 options.`);
        const ids = new Set<string>();
        for (const o of options) {
          if (ids.has(o.id))
            errors.push(`Question "${q.id}" variant ${v} has duplicate option id "${o.id}".`);
          ids.add(o.id);
        }
        for (const id of kv.correct)
          if (!ids.has(id))
            errors.push(
              `Answer key for "${q.id}" variant ${v} marks unknown option "${id}" as correct.`,
            );
        if (q.kind === 'single' && kv.correct.length !== 1) {
          errors.push(
            `Single-choice question "${q.id}" variant ${v} must have exactly one correct option (has ${kv.correct.length}).`,
          );
        }
        for (const id of ids) {
          if (!kv.optionExplanations?.[id])
            errors.push(
              `Answer key for "${q.id}" variant ${v} is missing an explanation for option "${id}".`,
            );
        }
      } else {
        if (variant.options?.length)
          errors.push(`Question "${q.id}" (${q.kind}) must not have options.`);
        if (q.kind === 'predict-output' && !variant.code)
          errors.push(`Predict-output question "${q.id}" variant ${v} needs a code snippet.`);
      }
    });
  }

  return errors;
}
