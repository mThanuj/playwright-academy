import { fixtureGrading } from '../test/fixtures/content/grading.ts';
import { fixtureContent } from '../test/fixtures/content/index.ts';
import { loadCurriculum, type Curriculum } from './load.ts';

/** Small, stable curriculum for tests in other workspaces. IDs are documented in the M1 plan, Task 4. */
export function loadFixtureCurriculum(): Curriculum {
  return loadCurriculum(fixtureContent, fixtureGrading);
}
