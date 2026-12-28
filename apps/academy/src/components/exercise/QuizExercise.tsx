import type {
  ExerciseStateDto,
  PublicQuestion,
  PublicQuizExercise,
  SubmissionResponse,
} from '@academy/shared';
import { useEffect, useRef, useState } from 'react';
import { api, type ApiError } from '../../api/client.ts';
import { toApiError } from '../../api/toApiError.ts';
import { primaryButton, secondaryButton } from '../buttons.ts';
import { ErrorState } from '../States.tsx';
import { QuestionField } from './QuestionField.tsx';
import { QUIZ_ANSWER_LABELS, ResultPanel } from './ResultPanel.tsx';
import { useExerciseHelp } from './useExerciseHelp.tsx';

export function QuizExercise(props: {
  exercise: PublicQuizExercise;
  questions: PublicQuestion[];
  state: ExerciseStateDto;
  onState: (s: ExerciseStateDto) => void;
  /** Loads the exercise again so the learner gets new question variants. */
  onTryAgain: () => void;
  refreshing: boolean;
}) {
  const { exercise, state, onState, refreshing } = props;
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checking, setChecking] = useState(false);
  const [submission, setSubmission] = useState<SubmissionResponse | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const questionsRef = useRef<HTMLDivElement>(null);
  // Set by "Try again", which removes itself; focus moves to the first new question once loaded.
  const focusFirstQuestion = useRef(false);

  useEffect(() => {
    if (!focusFirstQuestion.current || refreshing) return;
    focusFirstQuestion.current = false;
    questionsRef.current
      ?.querySelector<HTMLElement>('fieldset input, fieldset textarea, fieldset select')
      ?.focus();
  }, [refreshing, props.questions]);

  async function guarded<T>(setBusy: (b: boolean) => void, action: () => Promise<T>) {
    setBusy(true);
    setError(undefined);
    try {
      return await action();
    } catch (e) {
      setError(toApiError(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  const help = useExerciseHelp({ exercise, state, onState, guarded });

  async function check() {
    const res = await guarded(setChecking, () =>
      api.submit(exercise.id, {
        kind: 'quiz',
        answers: props.questions.map((q) => ({
          questionId: q.id,
          variantIndex: q.variantIndex,
          answer: answers[q.id] ?? [],
        })),
      }),
    );
    if (!res) return;
    setSubmission(res);
    onState(res.state);
  }

  function tryAgain() {
    focusFirstQuestion.current = true;
    setSubmission(undefined);
    setAnswers({});
    props.onTryAgain();
  }

  return (
    <div className="space-y-4">
      <div ref={questionsRef} className="space-y-4">
        {props.questions.map((q, i) => (
          <QuestionField
            key={`${q.id}-${q.variantIndex}`}
            number={i + 1}
            question={q}
            value={answers[q.id] ?? []}
            onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
            disabled={submission !== undefined || refreshing}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {submission ? (
          <button type="button" className={secondaryButton} onClick={tryAgain}>
            Try again
          </button>
        ) : (
          <button
            type="button"
            className={primaryButton}
            disabled={checking || refreshing}
            onClick={() => void check()}
          >
            {checking ? 'Checking…' : 'Check answers'}
          </button>
        )}
        {help.buttons}
      </div>
      {help.lockedNote}
      {error ? <ErrorState error={error} /> : null}
      {help.panels}
      {submission ? (
        <ResultPanel
          result={submission.result}
          submissionId={submission.submissionId}
          answerLabels={QUIZ_ANSWER_LABELS}
        />
      ) : null}
    </div>
  );
}
