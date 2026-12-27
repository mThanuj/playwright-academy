import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api, type ApiError } from '../../api/client.ts';
import { toApiError } from '../../api/toApiError.ts';
import { useApi } from '../../api/useApi.ts';
import { primaryButton, secondaryButton } from '../../components/buttons.ts';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../../components/States.tsx';
import { StatusBadge } from '../../components/StatusBadge.tsx';
import { linkClass } from '../DashboardPage.tsx';
import { BlockRenderer } from './BlockRenderer.tsx';
import { stepHeading, StepNav } from './StepNav.tsx';
import { useLessonHeartbeat } from './useLessonHeartbeat.ts';
import { withProgress } from './workspace.ts';

/** The next lesson's title is not part of the lesson response, so look it up in the curriculum. */
function NextLessonLink(props: { lessonId: string }) {
  const { data } = useApi(() => api.curriculum(), []);
  const title = data?.phases
    .flatMap((p) => p.modules)
    .flatMap((m) => m.lessons)
    .find((l) => l.id === props.lessonId)?.title;
  return (
    <Link to={`/lessons/${props.lessonId}`} className={linkClass}>
      {title ? `Next lesson: ${title}` : 'Next lesson'}
    </Link>
  );
}

export function LessonPage() {
  const { lessonId = '' } = useParams();
  const { data, error, loading, reload, setData } = useApi(() => api.lesson(lessonId), [lessonId]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<ApiError | undefined>(undefined);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const completeRef = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);
  const justCompleted = useRef(false);
  // The lesson on screen, for requests that resolve after the learner has moved to another one.
  const currentLesson = useRef(lessonId);
  useEffect(() => {
    currentLesson.current = lessonId;
  }, [lessonId]);
  useLessonHeartbeat(lessonId);

  // Another lesson starts without the previous lesson's completion state.
  const [shownLesson, setShownLesson] = useState(lessonId);
  if (shownLesson !== lessonId) {
    setShownLesson(lessonId);
    setCompleting(false);
    setCompleteError(undefined);
  }

  const stepParam = Number(searchParams.get('step'));
  const stepCount = data?.lesson.steps.length ?? 0;
  const requested =
    Number.isInteger(stepParam) && stepParam >= 1
      ? stepParam - 1
      : (data?.progress.lastStepIndex ?? 0);
  const stepIndex = Math.max(0, Math.min(requested, stepCount - 1));
  const completed = data?.progress.status === 'completed';

  // After the learner picks a step, bring its heading into view and move focus there.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    headingRef.current?.scrollIntoView({ block: 'start' });
    headingRef.current?.focus();
  }, [stepIndex]);

  // "Mark lesson complete" removes itself, so move focus to the message that replaces it.
  useEffect(() => {
    if (!justCompleted.current || !completed) return;
    justCompleted.current = false;
    completeRef.current?.focus();
  }, [completed]);

  if (loading && !data) {
    return (
      <>
        <PageHeader title="Lesson" />
        <LoadingState />
      </>
    );
  }
  if (error || !data) {
    return (
      <>
        <PageHeader title="Lesson" />
        {error ? <ErrorState error={error} onRetry={reload} /> : null}
      </>
    );
  }

  const { lesson, progress } = data;
  const step = lesson.steps[stepIndex];
  if (!step) return null;
  const isLast = stepIndex === lesson.steps.length - 1;
  const codeExerciseIds = new Set(
    data.exercises.filter((e) => e.kind === 'js-code').map((e) => e.id),
  );

  function goToStep(index: number) {
    moved.current = true;
    setSearchParams({ step: String(index + 1) });
    // A completed lesson stays completed when the learner revisits a step.
    const update = completed
      ? { lastStepIndex: index }
      : { status: 'in-progress' as const, lastStepIndex: index };
    api
      .updateLessonProgress(lessonId, update)
      .then((p) => setData((d) => withProgress(d, lessonId, p)))
      .catch(() => undefined);
  }

  async function markComplete() {
    const id = lessonId;
    setCompleting(true);
    setCompleteError(undefined);
    try {
      const p = await api.updateLessonProgress(id, { status: 'completed' });
      if (currentLesson.current === id) justCompleted.current = true;
      setData((d) => withProgress(d, id, p));
    } catch (e) {
      if (currentLesson.current === id) setCompleteError(toApiError(e));
    } finally {
      if (currentLesson.current === id) setCompleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title={lesson.title}
        description={`${data.module.title} · About ${lesson.estimatedMinutes} min`}
      >
        <StatusBadge status={progress.status} />
      </PageHeader>

      <section aria-labelledby="lesson-objectives" className="mb-6">
        <h2 id="lesson-objectives" className="text-lg font-semibold tracking-tight text-ink">
          In this lesson you will…
        </h2>
        <ul className="mt-2 max-w-[72ch] list-disc space-y-1 pl-6 text-muted marker:text-muted">
          {lesson.objectives.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </section>

      {data.unmetPrerequisites.length > 0 ? (
        <p
          role="note"
          className="mb-6 rounded-md border border-warning/40 bg-warning-soft px-4 py-3 text-ink"
        >
          Recommended first:{' '}
          {data.unmetPrerequisites.map((p, i) => (
            <span key={p.id}>
              {i > 0 ? ', ' : null}
              <Link to={`/curriculum#${p.id}`} className={linkClass}>
                {p.title}
              </Link>
            </span>
          ))}
          . You can still continue.
        </p>
      ) : null}

      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-10">
        <StepNav steps={lesson.steps} current={stepIndex} onSelect={goToStep} />
        <div className="min-w-0">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="mb-4 scroll-mt-4 text-2xl font-semibold tracking-tight text-ink"
          >
            {stepHeading(step)}
          </h2>
          <BlockRenderer key={stepIndex} blocks={step.blocks} codeExerciseIds={codeExerciseIds} />

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <button
              type="button"
              className={secondaryButton}
              disabled={stepIndex === 0}
              onClick={() => goToStep(stepIndex - 1)}
            >
              Previous step
            </button>
            {!isLast ? (
              <button
                type="button"
                className={primaryButton}
                onClick={() => goToStep(stepIndex + 1)}
              >
                Next step
              </button>
            ) : null}
            {isLast && !completed ? (
              <button
                type="button"
                className={primaryButton}
                disabled={completing}
                onClick={() => void markComplete()}
              >
                Mark lesson complete
              </button>
            ) : null}
          </div>
          {completeError ? (
            <div className="mt-4">
              <ErrorState error={completeError} />
            </div>
          ) : null}
          {isLast && completed ? (
            <div className="mt-4 space-y-2">
              <p
                ref={completeRef}
                role="status"
                tabIndex={-1}
                className="font-semibold text-success"
              >
                Lesson complete
              </p>
              <p>
                {data.nextLessonId ? (
                  <NextLessonLink lessonId={data.nextLessonId} />
                ) : (
                  <Link to="/curriculum" className={linkClass}>
                    Back to the curriculum
                  </Link>
                )}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
