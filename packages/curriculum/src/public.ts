import type { PublicExercise, PublicQuestion, QuestionDefinition } from '@academy/shared';
import type { ExerciseDefinition } from './schema.ts';

export function toPublicExercise(def: ExerciseDefinition): PublicExercise {
  const base = {
    id: def.id,
    version: def.version,
    title: def.title,
    prompt: def.prompt,
    difficulty: def.difficulty,
    competencyIds: def.competencyIds,
    acceptanceCriteria: def.acceptanceCriteria,
    hintCount: def.hints.length,
  };
  return def.kind === 'js-code'
    ? { ...base, kind: 'js-code', language: 'js', starterCode: def.starterCode }
    : { ...base, kind: 'quiz', questionIds: def.questionIds, passPercent: def.passPercent };
}

export function resolveQuestion(def: QuestionDefinition, variantIndex: number): PublicQuestion {
  const variant = def.variants[variantIndex];
  if (!variant) throw new RangeError(`Question "${def.id}" has no variant ${variantIndex}.`);
  const q: PublicQuestion = {
    id: def.id,
    kind: def.kind,
    variantIndex,
    prompt: variant.prompt,
    competencyIds: def.competencyIds,
  };
  if (variant.code !== undefined) q.code = variant.code;
  if (variant.options !== undefined) q.options = variant.options;
  return q;
}

/** Deterministic variant choice: FNV-1a hash of "seed:questionId" modulo count. */
export function pickVariant(seed: number, questionId: string, count: number): number {
  let hash = 0x811c9dc5;
  for (const ch of `${seed}:${questionId}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % count;
}
