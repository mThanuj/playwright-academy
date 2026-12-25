import { content } from '../content/index.ts';
import { grading } from '../content/grading.ts';
import { loadCurriculum, type Curriculum } from './load.ts';

export function loadDefaultCurriculum(): Curriculum {
  return loadCurriculum(content, grading);
}
