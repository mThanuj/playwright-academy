import { useId } from 'react';
import { api } from '../../api/client.ts';
import { useApi } from '../../api/useApi.ts';
import { Markdown } from '../Markdown.tsx';
import { ErrorState, LoadingState } from '../States.tsx';
import { StatusBadge } from '../StatusBadge.tsx';
import { CodeExercise } from './CodeExercise.tsx';
import { QuizExercise } from './QuizExercise.tsx';

export function ExerciseBlock(props: { exerciseId: string }) {
  const { data, error, loading, reload, setData } = useApi(
    () => api.exercise(props.exerciseId),
    [props.exerciseId],
  );
  const headingId = useId();

  if (!data) {
    return error ? (
      <ErrorState error={error} onRetry={reload} />
    ) : (
      <LoadingState label="Loading exercise…" />
    );
  }

  const { exercise, state } = data;
  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 rounded-lg border border-line bg-raised p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 id={headingId} className="text-xl font-semibold tracking-tight text-ink">
          Exercise: {exercise.title}
        </h3>
        <StatusBadge status={state.status} />
      </div>
      <p className="note">Difficulty {exercise.difficulty} of 5</p>
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      <Markdown>{exercise.prompt}</Markdown>
      <div>
        <p className="font-medium text-ink">What will be checked</p>
        <ul className="mt-1 list-disc space-y-1 pl-6 text-muted marker:text-muted">
          {exercise.acceptanceCriteria.map((c) => (
            <li key={c.id}>{c.text}</li>
          ))}
        </ul>
      </div>
      {exercise.kind === 'js-code' ? (
        <CodeExercise
          exercise={exercise}
          state={state}
          onState={(s) => setData((d) => (d ? { ...d, state: s } : d))}
        />
      ) : (
        <QuizExercise
          exercise={exercise}
          questions={data.questions}
          state={state}
          onState={(s) => setData((d) => (d ? { ...d, state: s } : d))}
          onTryAgain={reload}
          refreshing={loading}
        />
      )}
    </section>
  );
}
