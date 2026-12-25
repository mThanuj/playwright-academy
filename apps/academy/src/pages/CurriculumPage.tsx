import { Link } from 'react-router';
import { api } from '../api/client.ts';
import { useApi } from '../api/useApi.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../components/States.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';

const linkClass = 'font-medium text-accent underline underline-offset-4 hover:text-accent-strong';

export function CurriculumPage() {
  const { data, error, loading, reload } = useApi(() => api.curriculum(), []);

  return (
    <>
      <PageHeader
        title="Curriculum"
        description="Follow the path in order, or jump to anything. Nothing is locked."
      />
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {data
        ? data.phases.map((phase) => (
            <section key={phase.id} aria-labelledby={`phase-${phase.id}`} className="mb-10">
              <h2
                id={`phase-${phase.id}`}
                className="text-2xl font-semibold tracking-tight text-ink"
              >
                {phase.title}
              </h2>
              <p className="mb-5 mt-1 max-w-[72ch] text-muted">{phase.summary}</p>
              <div className="space-y-5">
                {phase.modules.map((m) => (
                  <article
                    key={m.id}
                    id={m.id}
                    className="scroll-mt-4 rounded-lg border border-line bg-raised p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h3 className="text-xl font-semibold tracking-tight text-ink">{m.title}</h3>
                      <StatusBadge status={m.status} />
                    </div>
                    <p className="note mt-1">About {m.estimatedMinutes} min</p>
                    <p className="mt-3 max-w-[72ch]">{m.summary}</p>
                    <ul className="mt-3 max-w-[72ch] list-disc space-y-1 pl-6 text-muted marker:text-muted">
                      {m.objectives.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                    {m.unmetPrerequisites.length > 0 ? (
                      <p className="mt-4 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning">
                        Recommended first: {m.unmetPrerequisites.map((p) => p.title).join(', ')}
                      </p>
                    ) : null}
                    <ol className="mt-4 divide-y divide-line border-y border-line">
                      {m.lessons.map((l) => (
                        <li
                          key={l.id}
                          className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5"
                        >
                          <span className="note w-6 text-right">{l.order}.</span>
                          <Link to={`/lessons/${l.id}`} className={`${linkClass} flex-1`}>
                            {l.title}
                          </Link>
                          <span className="note">{l.estimatedMinutes} min</span>
                          <StatusBadge status={l.status} />
                        </li>
                      ))}
                    </ol>
                    {m.assessment ? (
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="text-sm text-muted">Module assessment:</span>
                        <Link
                          to={`/assessments/${m.assessment.id}`}
                          className={`${linkClass} flex-1`}
                        >
                          {m.assessment.title}
                        </Link>
                        <span className="note">Pass mark {m.assessment.passPercent}%</span>
                        <span className="note">
                          {m.assessment.bestPercent === null
                            ? 'Not taken'
                            : `Best score ${m.assessment.bestPercent}%`}
                        </span>
                        {m.assessment.passed ? <StatusBadge status="passed" /> : null}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ))
        : null}
    </>
  );
}
