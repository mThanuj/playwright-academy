import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  LessonSchema,
  type CodeGrader,
  type Competency,
  type Lesson,
  type Phase,
  type QuestionDefinition,
  type QuestionKey,
  type ReferencePage,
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

/** `steps[2].blocks[0].code`, matching how authors count steps and blocks in a lesson. */
const formatPath = (path: PropertyKey[]) =>
  path.map((p, i) => (typeof p === 'number' ? `[${p}]` : `${i ? '.' : ''}${String(p)}`)).join('');

const normalizeNewlines = (text: string) => text.replace(/\r\n?/g, '\n');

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
      const lesson: Lesson = { ...rest, moduleId: mod.id, steps: parsed.steps };
      // Backstop: the browser validates lessons with the shared schema and rejects the whole
      // lesson on any mismatch, so anything the parser lets through must fail here instead.
      const checked = LessonSchema.safeParse(lesson);
      if (!checked.success)
        errors.push(
          ...checked.error.issues.map(
            (i) =>
              `Lesson "${def.id}" (${def.file}): ${i.path.length ? `${formatPath(i.path)}: ` : ''}${i.message}`,
          ),
        );
      lessons.push(lesson);
    }
  }

  const referencePages: ReferencePage[] = [];
  for (const page of content.data.referencePages) {
    try {
      // Normalised like lessons so a Windows (CRLF) checkout gets the same content version.
      const markdown = normalizeNewlines(readFile(join(page.sourceDir, page.file))).trim();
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
