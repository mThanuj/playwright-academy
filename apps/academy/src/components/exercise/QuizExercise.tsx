import type {
  ExerciseStateDto,
  PublicQuestion,
  PublicQuizExercise,
  SubmissionResponse,
} from '@academy/shared';
import { useState } from 'react';
import { api, type ApiError } from '../../api/client.ts';
import { toApiError } from '../../api/toApiError.ts';
import { primaryButton, secondaryButton } from '../buttons.ts';
import { ErrorState } from '../States.tsx';
import { QuestionField } from './QuestionField.tsx';
import { ResultPanel } from './ResultPanel.tsx';

export function QuizExercise(props: {
  exercise: PublicQuizExercise;
  questions: PublicQuestion[];
  onState: (s: ExerciseStateDto) => void;
  /** Loads the exercise again so the learner gets new question variants. */
  onTryAgain: () => void;
  refreshing: boolean;
}) {
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checking, setChecking] = useState(false);
  const [submission, setSubmission] = useState<SubmissionResponse | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);

  async function check() {
    setChecking(true);
    setError(undefined);
    try {
      const res = await api.submit(props.exercise.id, {
        kind: 'quiz',
        answers: props.questions.map((q) => ({
          questionId: q.id,
          variantIndex: q.variantIndex,
          answer: answers[q.id] ?? [],
        })),
      });
      setSubmission(res);
      props.onState(res.state);
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setChecking(false);
    }
  }

  function tryAgain() {
    setSubmission(undefined);
    setAnswers({});
    props.onTryAgain();
  }

  return (
    <div className="space-y-4">
      {props.questions.map((q, i) => (
        <QuestionField
          key={`${q.id}-${q.variantIndex}`}
          number={i + 1}
          question={q}
          value={answers[q.id] ?? []}
          onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
          disabled={submission !== undefined || props.refreshing}
        />
      ))}
      <div className="flex flex-wrap gap-3">
        {submission ? (
          <button type="button" className={secondaryButton} onClick={tryAgain}>
            Try again
          </button>
        ) : (
          <button
            type="button"
            className={primaryButton}
            disabled={checking || props.refreshing}
            onClick={() => void check()}
          >
            {checking ? 'Checking…' : 'Check answers'}
          </button>
        )}
      </div>
      {error ? <ErrorState error={error} /> : null}
      {submission ? (
        <ResultPanel result={submission.result} submissionId={submission.submissionId} />
      ) : null}
    </div>
  );
}
