import type { AssessmentItemResult, AssessmentResultResponse } from '@academy/shared';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { primaryButton, secondaryButton } from '../../components/buttons.ts';
import { FeedbackText } from '../../components/FeedbackText.tsx';
import { ResultPanel } from '../../components/exercise/ResultPanel.tsx';
import { Markdown } from '../../components/Markdown.tsx';
import { linkClass, recommendationTarget } from '../DashboardPage.tsx';

function ItemCard(props: { item: AssessmentItemResult; number: number }) {
  const { item } = props;
  return (
    <li className="rounded-lg border border-line bg-raised p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="note">{item.kind === 'question' ? 'Question' : 'Coding task'}</p>
          <h3 className="text-lg font-semibold tracking-tight text-ink">
            {props.number}. <FeedbackText>{item.title}</FeedbackText>
          </h3>
        </div>
        <div className="text-right">
          <p
            className={`inline-flex items-center gap-1 font-medium ${
              item.correct ? 'text-success' : 'text-warning'
            }`}
          >
            <span aria-hidden="true">{item.correct ? '✓' : '△'}</span>
            {item.correct ? 'Correct' : 'Not correct'}
          </p>
          <p className="note">
            {item.earned} of {item.possible} points
          </p>
        </div>
      </div>
      {item.feedback ? (
        <p className="mt-3 max-w-[72ch] text-ink">
          <FeedbackText>{item.feedback}</FeedbackText>
        </p>
      ) : null}
      {item.explanation ? (
        <div className="mt-3">
          <Markdown>{item.explanation}</Markdown>
        </div>
      ) : null}
      {item.result ? (
        <div className="mt-4">
          <ResultPanel result={item.result} headingLevel={4} headingPrefix="Code check: " />
        </div>
      ) : null}
    </li>
  );
}

/**
 * The graded view of one assessment attempt. Pass `onRetake` when the assessment is on screen so
 * the button can start the next attempt in place; otherwise it links to the assessment page.
 */
export function AssessmentResultView(props: {
  result: AssessmentResultResponse;
  onRetake?: () => void;
  /** True while the next attempt is being started, so a second press cannot start another. */
  starting?: boolean;
}) {
  const { result } = props;
  const { assessment } = result;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [result.attemptId]);

  const heading = result.passed
    ? `Passed: ${result.scorePercent}%`
    : `Not yet passed: ${result.scorePercent}% (pass mark ${assessment.passPercent}%)`;

  return (
    <div className="space-y-8">
      <section aria-label="Your score" className="rounded-lg border border-line bg-raised p-5">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className={`text-2xl font-semibold tracking-tight ${
            result.passed ? 'text-success' : 'text-warning'
          }`}
        >
          {heading}
        </h2>
        {/* The score drawn on the ruler, with the pass mark as a tick. The heading says it in words. */}
        <div aria-hidden="true" className="ruler-track mt-4">
          <div className="ruler-fill" style={{ width: `${result.scorePercent}%` }} />
          <div className="ruler-ticks" />
          <div
            className="absolute inset-y-0 w-0.5 bg-ink"
            style={{ left: `calc(${assessment.passPercent}% - 1px)` }}
          />
        </div>
        <p className="note mt-2">The dark tick marks the pass mark ({assessment.passPercent}%).</p>
        {result.passed ? null : (
          <p className="mt-3 max-w-[72ch] text-muted">
            This is part of learning. Read the explanations below, then retake the assessment when
            you are ready. Every attempt is saved.
          </p>
        )}
      </section>

      <section aria-labelledby={`items-${result.attemptId}`}>
        <h2
          id={`items-${result.attemptId}`}
          className="mb-3 text-xl font-semibold tracking-tight text-ink"
        >
          Item by item
        </h2>
        <ol className="space-y-4">
          {result.items.map((item, i) => (
            <ItemCard key={`${item.kind}-${item.itemId}`} item={item} number={i + 1} />
          ))}
        </ol>
      </section>

      {result.recommendations.length > 0 ? (
        <section aria-labelledby={`next-${result.attemptId}`}>
          <h2
            id={`next-${result.attemptId}`}
            className="mb-3 text-xl font-semibold tracking-tight text-ink"
          >
            Recommended next
          </h2>
          <ul className="space-y-3">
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
        </section>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {props.onRetake ? (
          // aria-disabled, not disabled: the button keeps keyboard focus while the attempt starts.
          <button
            type="button"
            className={primaryButton}
            aria-disabled={props.starting || undefined}
            onClick={props.onRetake}
          >
            {props.starting ? 'Starting…' : 'Retake assessment'}
          </button>
        ) : (
          <Link to={`/assessments/${assessment.id}`} className={`${primaryButton} inline-block`}>
            Retake assessment
          </Link>
        )}
        <Link to="/curriculum" className={`${secondaryButton} inline-block`}>
          Back to the curriculum
        </Link>
      </div>
    </div>
  );
}
