import type { EvaluationResult, RequirementResult } from '@academy/shared';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { linkClass, recommendationTarget } from '../../pages/DashboardPage.tsx';
import { FeedbackText } from '../FeedbackText.tsx';

const MARK: Record<RequirementResult['status'], { icon: string; label: string; tone: string }> = {
  met: { icon: '✓', label: 'Met', tone: 'text-success' },
  'not-met': { icon: '△', label: 'Not met', tone: 'text-warning' },
  'not-evaluated': { icon: '○', label: 'Not checked', tone: 'text-muted' },
};

function headingText(result: EvaluationResult): string {
  const percent = result.score.percent;
  if (result.status === 'passed') return `Passed: ${percent}%`;
  if (result.status === 'failed') return `Not yet: ${percent}%`;
  return 'Something went wrong while checking';
}

/** The captions above the two answer boxes of a requirement that was not met. */
export interface AnswerLabels {
  expected: string;
  actual: string;
}

/** Code exercises compare printed output; quizzes compare answers, so they pass their own words. */
export const CODE_ANSWER_LABELS: AnswerLabels = { expected: 'Expected', actual: 'Your output' };
export const QUIZ_ANSWER_LABELS: AnswerLabels = {
  expected: 'Correct answer',
  actual: 'Your answer',
};

export function ResultPanel(props: {
  result: EvaluationResult;
  submissionId?: string;
  /** Heading level for the status line; pick the level that fits the page outline. */
  headingLevel?: 2 | 3 | 4;
  /** Text placed before the status line, for panels that sit inside a larger result. */
  headingPrefix?: string;
  /** Captions for the expected and actual boxes. Defaults to the code-exercise wording. */
  answerLabels?: AnswerLabels;
  /** Move focus to the status line when the panel appears or changes. Default: true. */
  focusOnMount?: boolean;
}) {
  const { result } = props;
  const labels = props.answerLabels ?? CODE_ANSWER_LABELS;
  const focusOnMount = props.focusOnMount ?? true;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus();
  }, [result, focusOnMount]);
  const Heading = `h${props.headingLevel ?? 4}` as 'h2' | 'h3' | 'h4';
  const tone =
    result.status === 'passed'
      ? 'text-success'
      : result.status === 'failed'
        ? 'text-warning'
        : 'text-danger';

  return (
    <section
      role="region"
      aria-label="Results"
      className="@container space-y-4 rounded-md border border-line bg-raised p-4"
    >
      <Heading ref={headingRef} tabIndex={-1} className={`text-xl font-semibold ${tone}`}>
        {props.headingPrefix}
        {headingText(result)}
      </Heading>

      {result.requirements.length > 0 ? (
        <ul className="space-y-3">
          {result.requirements.map((r) => {
            const mark = MARK[r.status];
            return (
              <li key={r.criterionId} className="flex gap-3">
                <span aria-hidden="true" className={`mt-0.5 w-5 shrink-0 text-center ${mark.tone}`}>
                  {mark.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">
                    <span className="sr-only-text">{mark.label}: </span>
                    <FeedbackText>{r.text}</FeedbackText>
                  </p>
                  {r.message ? (
                    <p className="text-muted">
                      <FeedbackText>{r.message}</FeedbackText>
                    </p>
                  ) : null}
                  {r.status === 'not-met' && r.expected !== undefined && r.actual !== undefined ? (
                    <div className="mt-2 grid gap-3 @md:grid-cols-2">
                      <div>
                        <p className="note mb-1">{labels.expected}</p>
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-line bg-sunken p-2 font-mono text-sm">
                          {r.expected}
                        </pre>
                      </div>
                      <div>
                        <p className="note mb-1">{labels.actual}</p>
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-line bg-sunken p-2 font-mono text-sm">
                          {r.actual}
                        </pre>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {result.errors.map((err, i) => (
        <div key={i} className="border-l-4 border-danger pl-3">
          <p className="font-mono text-sm font-medium text-danger">{err.message}</p>
          <p className="text-ink">
            <FeedbackText>{err.explanation}</FeedbackText>
          </p>
          {err.line ? <p className="note">on line {err.line}</p> : null}
        </div>
      ))}

      {result.logs.length > 0 ? (
        <details>
          <summary className="cursor-pointer font-medium text-accent">Program output</summary>
          <div className="mt-2 rounded-md border border-line bg-sunken p-3">
            {result.logs.map((log, i) => (
              <pre
                key={i}
                className={`whitespace-pre-wrap break-words font-mono text-sm ${
                  log.stream === 'stderr' ? 'text-danger' : 'text-ink'
                }`}
              >
                {log.stream === 'stderr' ? (
                  <span className="sr-only-text">error output: </span>
                ) : null}
                {log.text}
              </pre>
            ))}
            {result.logs.some((l) => l.truncated) ? (
              <p className="note mt-1">(output was cut off)</p>
            ) : null}
          </div>
        </details>
      ) : null}

      {result.limitations.length > 0 ? (
        <div>
          <p className="font-medium text-ink">What this check does not cover</p>
          <ul className="mt-1 list-disc space-y-1 pl-6 text-muted marker:text-muted">
            {result.limitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {result.recommendations.length > 0 ? (
        <div>
          <p className="font-medium text-ink">Recommended next</p>
          <ul className="mt-1 space-y-2">
            {result.recommendations.map((r) => (
              <li key={`${r.kind}-${r.id}`}>
                <Link to={recommendationTarget(r)} className={linkClass}>
                  {r.title}
                </Link>
                <p className="text-sm text-muted">
                  <FeedbackText>{r.reason}</FeedbackText>
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {props.submissionId ? (
        <p>
          <Link to={`/results/${props.submissionId}`} className={linkClass}>
            View the full report
          </Link>
        </p>
      ) : null}
    </section>
  );
}
