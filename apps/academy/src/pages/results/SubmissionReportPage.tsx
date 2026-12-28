import type { EvaluationResult, SubmissionDetailResponse } from '@academy/shared';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client.ts';
import { useApi } from '../../api/useApi.ts';
import { CodeEditor } from '../../components/editor/CodeEditor.tsx';
import {
  CODE_ANSWER_LABELS,
  QUIZ_ANSWER_LABELS,
  ResultPanel,
  type AnswerLabels,
} from '../../components/exercise/ResultPanel.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../../components/States.tsx';
import { StatusBadge } from '../../components/StatusBadge.tsx';
import { formatDateTime, formatPercent } from '../../lib/format.ts';
import { linkClass } from '../DashboardPage.tsx';

function Section(props: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className="mb-10">
      <h2 id={props.id} className="mb-3 text-xl font-semibold tracking-tight text-ink">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

const noop = () => undefined;

type Payload = SubmissionDetailResponse['submission']['payload'];

/** Quiz results compare answers; code results compare printed output. */
export function answerLabelsFor(kind: Payload['kind']): AnswerLabels {
  return kind === 'quiz' ? QUIZ_ANSWER_LABELS : CODE_ANSWER_LABELS;
}

/**
 * A quiz submission stores option IDs ("b"), which mean nothing to a learner. The graded result
 * already holds the text of each answer (the option text, or what the learner typed), so show
 * that, matched to the question by ID.
 */
function SubmittedAnswers(props: {
  answers: Extract<Payload, { kind: 'quiz' }>['answers'];
  result: EvaluationResult;
}) {
  return (
    <ol className="space-y-3">
      {props.answers.map((a, i) => {
        const shown = props.result.requirements.find((r) => r.criterionId === a.questionId)?.actual;
        const hasAnswer = a.answer.some((x) => x.trim() !== '') && shown?.trim();
        return (
          <li
            key={`${a.questionId}-${a.variantIndex}`}
            className="rounded-md border border-line p-3"
          >
            <p className="note">Question {i + 1}</p>
            {hasAnswer ? (
              <p className="mt-1 whitespace-pre-wrap font-mono text-sm text-ink">{shown}</p>
            ) : (
              <p className="mt-1 text-muted">No answer given.</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Submitted(props: { payload: Payload; result: EvaluationResult }) {
  const { payload } = props;
  if (payload.kind === 'code') {
    return <CodeEditor value={payload.code} onChange={noop} label="Your submitted code" readOnly />;
  }
  return <SubmittedAnswers answers={payload.answers} result={props.result} />;
}

/** Everything under the page header: summary, feedback, and what was submitted. */
export function ReportBody(props: { data: SubmissionDetailResponse }) {
  const { submission, result } = props.data;
  return (
    <>
      <Section id="summary-heading" title="Summary">
        <p className="flex flex-wrap items-center gap-3">
          <StatusBadge status={result.status} />
          <span className="note">Score: {formatPercent(result.score.percent)}</span>
        </p>
        {result.score.breakdown.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full max-w-xl text-left text-sm">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Category
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Earned
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Possible
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.score.breakdown.map((b) => (
                  <tr key={b.category}>
                    <td className="py-2 pr-4">{b.category.replace(/-/g, ' ')}</td>
                    <td className="note py-2 pr-4">{b.earned}</td>
                    <td className="note py-2">{b.possible}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Section>

      <Section id="feedback-heading" title="Feedback">
        {/* A report is opened to be read from the top, so the panel must not take focus. */}
        <ResultPanel
          result={result}
          headingLevel={3}
          answerLabels={answerLabelsFor(submission.payload.kind)}
          focusOnMount={false}
        />
      </Section>

      <Section id="submission-heading" title="Your submission">
        <Submitted payload={submission.payload} result={result} />
      </Section>

      {submission.lessonId ? (
        <p>
          <Link to={`/lessons/${submission.lessonId}`} className={linkClass}>
            Go to the exercise
          </Link>
        </p>
      ) : null}
    </>
  );
}

export function SubmissionReportPage() {
  const { submissionId = '' } = useParams();
  const { data, error, loading, reload } = useApi(
    () => api.submission(submissionId),
    [submissionId],
  );

  if (loading && !data) {
    return (
      <>
        <PageHeader title="Report" />
        <LoadingState />
      </>
    );
  }
  if (error || !data) {
    return (
      <>
        <PageHeader title="Report" />
        {error ? <ErrorState error={error} onRetry={reload} /> : null}
        <p className="mt-6">
          <Link to="/results" className={linkClass}>
            Back to your results
          </Link>
        </p>
      </>
    );
  }

  const { submission } = data;
  return (
    <>
      <PageHeader
        title={`Report: ${submission.exerciseTitle}`}
        description={`Submitted ${formatDateTime(submission.createdAt)}`}
      />
      <ReportBody data={data} />
    </>
  );
}
