import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  CodeGrader,
  Competency,
  Lesson,
  Phase,
  QuestionDefinition,
  QuestionKey,
  ReferencePage,
} from '@academy/shared';
import type { z } from 'zod';
import { parseLessonMarkdown } from './markdown.ts';
import {
  ContentSourceSchema,
  GradingSourceSchema,
  type ExerciseDefinition,
  type ModuleDefinition,
} from './schema.ts';

export interface AssembledContent {
  phases: Phase[];
  competencies: Competency[];
  modules: ModuleDefinition[];
  lessons: Lesson[];
  exercises: ExerciseDefinition[];
  questions: QuestionDefinition[];
  referencePages: ReferencePage[];
  graders: CodeGrader[];
  questionKeys: QuestionKey[];
}

const formatIssues = (prefix: string, error: z.ZodError) =>
  error.issues.map((i) => `${[prefix, ...i.path].join('.')}: ${i.message}`);

export function assembleContent(
  source: unknown,
  grading: unknown,
  readFile: (path: string) => string = (p) => readFileSync(p, 'utf8'),
): { assembled: AssembledContent | null; errors: string[] } {
  const content = ContentSourceSchema.safeParse(source);
  const graded = GradingSourceSchema.safeParse(grading);
  const errors = [
    ...(content.success ? [] : formatIssues('content', content.error)),
    ...(graded.success ? [] : formatIssues('grading', graded.error)),
  ];
  if (!content.success || !graded.success) return { assembled: null, errors };

  const lessons: Lesson[] = [];
  for (const mod of content.data.modules) {
    for (const def of mod.lessons) {
      let markdown: string;
      try {
        markdown = readFile(join(mod.sourceDir, def.file));
      } catch {
        errors.push(`Lesson "${def.id}": cannot read ${def.file} (looked in ${mod.sourceDir}).`);
        continue;
      }
      const parsed = parseLessonMarkdown(markdown);
      errors.push(...parsed.errors.map((e) => `Lesson "${def.id}" (${def.file}): ${e}`));
      const { file: _file, ...rest } = def;
      lessons.push({ ...rest, moduleId: mod.id, steps: parsed.steps });
    }
  }

  const referencePages: ReferencePage[] = [];
  for (const page of content.data.referencePages) {
    try {
      const markdown = readFile(join(page.sourceDir, page.file)).trim();
      referencePages.push({ slug: page.slug, title: page.title, summary: page.summary, markdown });
    } catch {
      errors.push(`Reference page "${page.slug}": cannot read ${page.file}.`);
    }
  }

  return {
    assembled: {
      phases: content.data.phases,
      competencies: content.data.competencies,
      modules: content.data.modules,
      lessons,
      exercises: content.data.exercises,
      questions: content.data.questions,
      referencePages,
      graders: graded.data.graders,
      questionKeys: graded.data.questionKeys,
    },
    errors,
  };
}
