import type {
  AssessmentResponse,
  AssessmentResultResponse,
  AssessmentStartResponse,
  RunResponse,
} from '@academy/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useParams } from 'react-router';
import { api, type ApiError } from '../../api/client.ts';
import { toApiError } from '../../api/toApiError.ts';
import { useApi } from '../../api/useApi.ts';
import { primaryButton, secondaryButton } from '../../components/buttons.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { CodeEditor } from '../../components/editor/CodeEditor.tsx';
import { QuestionField } from '../../components/exercise/QuestionField.tsx';
import { RunOutput } from '../../components/exercise/RunOutput.tsx';
import { Markdown } from '../../components/Markdown.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../../components/States.tsx';
import { StatusBadge } from '../../components/StatusBadge.tsx';
import { formatDateTime, formatPercent } from '../../lib/format.ts';
import { createSingleFlight } from '../../lib/single-flight.ts';
import { linkClass } from '../DashboardPage.tsx';
import { AssessmentResultView } from './AssessmentResultView.tsx';
import { countUnanswered, hasUnsavedAnswers, leavesPage } from './attempt.ts';

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function Overview(props: { data: AssessmentResponse; starting: boolean; onStart: () => void }) {
  const { assessment, attempts, bestPercent, passed } = props.data;
  const taken = attempts.some((a) => a.submittedAt !== null);
  return (
    <div className="space-y-8">
      <section aria-label="About this assessment" className="space-y-4">
        <ul className="space-y-1">
          <li>
            {count(assessment.questionCount, 'question')} and{' '}
            {count(assessment.exerciseCount, 'coding task')}
          </li>
          <li>Pass mark: {assessment.passPercent}%</li>
          <li className="flex flex-wrap items-center gap-2">
            Best score: {formatPercent(bestPercent)}
            {passed ? <StatusBadge status="passed" /> : null}
          </li>
        </ul>
        <p className="max-w-[72ch] text-muted">
          Assessments check what you can do without hints. Questions may differ each time you take
          it. You can retake it as often as you like; every attempt is saved.
        </p>
        <button
          type="button"
          className={primaryButton}
          disabled={props.starting}
          onClick={props.onStart}
        >
          {props.starting ? 'Starting…' : taken ? 'Retake assessment' : 'Start assessment'}
        </button>
      </section>

      <section aria-labelledby="attempt-history">
        <h2 id="attempt-history" className="mb-3 text-xl font-semibold tracking-tight text-ink">
          Your attempts
        </h2>
        {attempts.length === 0 ? (
          <p className="text-muted">You have not taken this assessment yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Started
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Score
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Result
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-4">
                      <Link to={`/results/assessments/${a.id}`} className={linkClass}>
                        {formatDateTime(a.startedAt)}
                      </Link>
                    </td>
                    <td className="note py-2 pr-4">{formatPercent(a.scorePercent)}</td>
                    <td className="py-2">
                      {a.passed === null ? (
                        <span className="note">Not submitted</span>
                      ) : (
                        <StatusBadge status={a.passed ? 'passed' : 'failed'} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function AttemptView(props: {
  attempt: AssessmentStartResponse;
  onSubmitted: (result: AssessmentResultResponse) => void;
}) {
  const { attempt } = props;
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [code, setCode] = useState<Record<string, string>>(() =>
    Object.fromEntries(attempt.exercises.map((e) => [e.id, e.starterCode])),
  );
  const [runs, setRuns] = useState<Record<string, RunResponse>>({});
  const [running, setRunning] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [unanswered, setUnanswered] = useState<number | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Tasks with a run in flight, so the keyboard shortcut cannot start a second run of one.
  const runsInFlight = useRef(new Set<string>());

  // Answers are only saved on submit, so ask before an in-app link leaves the page with them.
  const unsaved = hasUnsavedAnswers(attempt, answers, code);
  const blocker = useBlocker((args) => unsaved && leavesPage(args));

  // Move focus to the start of the attempt so keyboard and screen-reader users land on it.
  useEffect(() => {
    headingRef.current?.focus();
  }, [attempt.attemptId]);

  // Leaving now would lose the answers, so ask the browser to confirm.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  async function submit() {
    setUnanswered(undefined);
    setSubmitting(true);
    setError(undefined);
    try {
      const result = await api.submitAssessment(attempt.attemptId, {
        answers: attempt.questions.map((q) => ({
          questionId: q.id,
          variantIndex: q.variantIndex,
          answer: answers[q.id] ?? [],
        })),
        code,
      });
      props.onSubmitted(result);
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setSubmitting(false);
    }
  }

  function requestSubmit() {
    const missing = countUnanswered(attempt, answers, code);
    if (missing > 0) setUnanswered(missing);
    else void submit();
  }

  async function runTask(exerciseId: string) {
    // Run stays focusable while busy (aria-disabled), so presses must be ignored here instead.
    if (submitting || runsInFlight.current.has(exerciseId)) return;
    runsInFlight.current.add(exerciseId);
    setRunning(exerciseId);
    setError(undefined);
    try {
      const run = await api.run(code[exerciseId] ?? '');
      setRuns((r) => ({ ...r, [exerciseId]: run }));
    } catch (e) {
      setError(toApiError(e));
    } finally {
      runsInFlight.current.delete(exerciseId);
      setRunning(undefined);
    }
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="attempt-heading">
        <h2
          id="attempt-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight text-ink"
        >
          Assessment in progress
        </h2>
        <p className="mt-1 max-w-[72ch] text-muted">
          Answer each question and complete the coding task
          {attempt.exercises.length === 1 ? '' : 's'}. There are no hints or solutions here. Submit
          when you are ready.
        </p>
      </section>

      {attempt.questions.length > 0 ? (
        <section aria-labelledby="questions-heading" className="space-y-4">
          <h2 id="questions-heading" className="text-xl font-semibold tracking-tight text-ink">
            Questions
          </h2>
          {attempt.questions.map((q, i) => (
            <QuestionField
              key={`${q.id}-${q.variantIndex}`}
              number={i + 1}
              question={q}
              value={answers[q.id] ?? []}
              onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
              disabled={submitting}
            />
          ))}
        </section>
      ) : null}

      {attempt.exercises.length > 0 ? (
        <section aria-labelledby="tasks-heading" className="space-y-6">
          <h2 id="tasks-heading" className="text-xl font-semibold tracking-tight text-ink">
            Coding {attempt.exercises.length === 1 ? 'task' : 'tasks'}
          </h2>
          {attempt.exercises.map((e) => (
            <article
              key={e.id}
              aria-labelledby={`task-${e.id}`}
              className="space-y-4 rounded-lg border border-line bg-raised p-5"
            >
              <h3 id={`task-${e.id}`} className="text-lg font-semibold tracking-tight text-ink">
                {e.title}
              </h3>
              <Markdown>{e.prompt}</Markdown>
              <div>
                <p className="font-medium text-ink">Your code is checked for</p>
                <ul className="mt-1 list-disc space-y-1 pl-6 text-muted marker:text-muted">
                  {e.acceptanceCriteria.map((c) => (
                    <li key={c.id}>{c.text}</li>
                  ))}
                </ul>
              </div>
              <CodeEditor
                value={code[e.id] ?? e.starterCode}
                onChange={(v) => setCode((c) => ({ ...c, [e.id]: v }))}
                label={`Code for ${e.title}`}
                onRunShortcut={() => void runTask(e.id)}
                readOnly={submitting}
              />
              <button
                type="button"
                className={secondaryButton}
                aria-disabled={running === e.id || submitting || undefined}
                onClick={() => void runTask(e.id)}
              >
                {running === e.id ? 'Running…' : 'Run'}
              </button>
              <div aria-live="polite">{runs[e.id] ? <RunOutput run={runs[e.id]!} /> : null}</div>
            </article>
          ))}
        </section>
      ) : null}

      {error ? <ErrorState error={error} /> : null}
      <div>
        <button
          type="button"
          className={primaryButton}
          disabled={submitting}
          onClick={requestSubmit}
        >
          {submitting ? 'Checking…' : 'Submit assessment'}
        </button>
      </div>

      {unanswered !== undefined ? (
        <ConfirmDialog
          title="Submit with unanswered items?"
          cancelLabel="Keep working"
          confirmLabel="Submit anyway"
          onCancel={() => setUnanswered(undefined)}
          onConfirm={() => void submit()}
          fallbackFocus={() => headingRef.current}
        >
          <p>You haven&apos;t answered {count(unanswered, 'item')}. Submit anyway?</p>
        </ConfirmDialog>
      ) : null}

      {blocker.state === 'blocked' ? (
        <ConfirmDialog
          title="Leave the assessment?"
          cancelLabel="Stay and keep my answers"
          confirmLabel="Leave and lose my answers"
          onCancel={() => blocker.reset()}
          onConfirm={() => blocker.proceed()}
          fallbackFocus={() => headingRef.current}
        >
          <p>
            Your answers are only saved when you submit the assessment. If you leave this page now,
            the answers you have given in this attempt will be lost.
          </p>
          <p>You can stay and finish, or leave and start a new attempt whenever you like.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

export function AssessmentPage() {
  const { assessmentId = '' } = useParams();
  const { data, error, loading, reload } = useApi(
    () => api.assessment(assessmentId),
    [assessmentId],
  );
  const [attempt, setAttempt] = useState<AssessmentStartResponse | undefined>(undefined);
  const [result, setResult] = useState<AssessmentResultResponse | undefined>(undefined);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<ApiError | undefined>(undefined);
  // A double-click on "Retake assessment" must start one attempt, not two.
  const [once] = useState(createSingleFlight);

  // Navigating to a different assessment starts from its overview.
  const [shownId, setShownId] = useState(assessmentId);
  if (shownId !== assessmentId) {
    setShownId(assessmentId);
    setAttempt(undefined);
    setResult(undefined);
  }

  function start() {
    return once(async () => {
      setStarting(true);
      setStartError(undefined);
      try {
        const started = await api.startAssessment(assessmentId);
        setResult(undefined);
        setAttempt(started);
      } catch (e) {
        setStartError(toApiError(e));
      } finally {
        setStarting(false);
      }
    });
  }

  function submitted(graded: AssessmentResultResponse) {
    setAttempt(undefined);
    setResult(graded);
    reload(); // refresh best score and attempt history
  }

  if (loading && !data) {
    return (
      <>
        <PageHeader title="Assessment" />
        <LoadingState />
      </>
    );
  }
  if (error || !data) {
    return (
      <>
        <PageHeader title="Assessment" />
        {error ? <ErrorState error={error} onRetry={reload} /> : null}
      </>
    );
  }

  const { assessment } = data;
  return (
    <>
      <PageHeader title={assessment.title} description={`Module: ${assessment.moduleTitle}`} />
      {startError ? (
        <div className="mb-6">
          <ErrorState error={startError} />
        </div>
      ) : null}
      {attempt ? (
        <AttemptView key={attempt.attemptId} attempt={attempt} onSubmitted={submitted} />
      ) : result ? (
        <AssessmentResultView result={result} onRetake={() => void start()} starting={starting} />
      ) : (
        <Overview data={data} starting={starting} onStart={() => void start()} />
      )}
    </>
  );
}
