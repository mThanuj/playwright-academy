import { createSandbox } from '@academy/sandbox';
import { CurriculumError, loadDefaultCurriculum, verifyCurriculum } from '../src/index.ts';

try {
  const c = loadDefaultCurriculum();
  const problems = await verifyCurriculum(c, createSandbox({ maxConcurrent: 4 }));
  if (problems.length) {
    console.error(`Content verification found ${problems.length} problem(s):`);
    for (const p of problems) console.error(`- ${p}`);
    process.exit(1);
  }
  console.log(
    `Content OK (version ${c.version}): ${c.phases.length} phase(s), ${c.modules.length} module(s), ` +
      `${c.lessons.length} lesson(s), ${c.exercises.length} exercise(s), ${c.questionById.size} question(s), ` +
      `${c.assessments.length} assessment(s), ${c.referencePages.length} reference page(s).`,
  );
} catch (error) {
  if (error instanceof CurriculumError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
