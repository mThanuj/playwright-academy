import type { Block, LessonResponse } from '@academy/shared';

/**
 * Applies a progress update to the lesson on screen, unless the request was sent for another
 * lesson: a request from lesson A can resolve after the learner has moved on to lesson B.
 */
export function withProgress(
  data: LessonResponse | undefined,
  requestedFor: string,
  progress: LessonResponse['progress'],
): LessonResponse | undefined {
  return data && data.lesson.id === requestedFor ? { ...data, progress } : data;
}

export interface BlockGroup {
  /** `panel` holds code exercises, beside the content on wide screens. */
  column: 'content' | 'panel';
  blocks: { block: Block; index: number }[];
}

/**
 * Groups a step's blocks for the wide-screen workspace, keeping the authored order: each run of
 * code exercises goes in the panel column, and each run of other blocks (text, examples, quizzes,
 * diagrams) in the content column. Returns undefined when the step has no code exercise, so it
 * keeps a single column.
 */
export function workspaceGroups(
  blocks: readonly Block[],
  codeExerciseIds: ReadonlySet<string>,
): BlockGroup[] | undefined {
  const groups: BlockGroup[] = [];
  blocks.forEach((block, index) => {
    const column =
      block.type === 'exercise' && codeExerciseIds.has(block.exerciseId) ? 'panel' : 'content';
    const last = groups[groups.length - 1];
    if (last?.column === column) last.blocks.push({ block, index });
    else groups.push({ column, blocks: [{ block, index }] });
  });
  return groups.some((g) => g.column === 'panel') ? groups : undefined;
}
