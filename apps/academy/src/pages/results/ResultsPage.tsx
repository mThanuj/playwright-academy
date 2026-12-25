import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client.ts';
import { useApi } from '../../api/useApi.ts';
import { EmptyState, ErrorState, LoadingState } from '../../components/States.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { StatusBadge } from '../../components/StatusBadge.tsx';
import { formatDateTime, formatPercent, formatRelative } from '../../lib/format.ts';
import { linkClass } from '../DashboardPage.tsx';

function Section(props: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={props.id} className="mb-10">
      <h2 id={props.id} className="mb-3 text-2xl font-semibold tracking-tight text-ink">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

const th = 'py-2 pr-4 font-medium';

function When(props: { iso: string }) {
  return (
    <time dateTime={props.iso} title={formatDateTime(props.iso)} className="note">
      {formatRelative(props.iso)}
    </time>
  );
}

function SubmissionsSection() {
  const { data, error, loading, reload } = useApi(() => api.submissions({ limit: 100 }), []);
  return (
    <Section id="submissions-heading" title="Exercise submissions">
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {data && data.submissions.length === 0 ? (
        <EmptyState title="No submissions yet. Exercises are inside lessons." />
      ) : null}
      {data && data.submissions.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className={th}>
                  Exercise
                </th>
                <th scope="col" className={th}>
                  Result
                </th>
                <th scope="col" className={th}>
                  Score
                </th>
                <th scope="col" className={th}>
                  When
                </th>
                <th scope="col" className="py-2 font-medium">
                  Report
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.submissions.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-4">
                    {s.lessonId ? (
                      <Link to={`/lessons/${s.lessonId}`} className={linkClass}>
                        {s.exerciseTitle}
                      </Link>
                    ) : (
                      s.exerciseTitle
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="note py-2 pr-4">{formatPercent(s.scorePercent)}</td>
                  <td className="py-2 pr-4">
                    <When iso={s.createdAt} />
                  </td>
                  <td className="py-2">
                    <Link to={`/results/${s.id}`} className={linkClass}>
                      Report
                      <span className="sr-only-text"> for {s.exerciseTitle}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Section>
  );
}

function AttemptsSection() {
  const { data, error, loading, reload } = useApi(() => api.assessmentAttempts(), []);
  return (
    <Section id="attempts-heading" title="Assessment attempts">
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {data && data.attempts.length === 0 ? (
        <EmptyState title="No assessment attempts yet." />
      ) : null}
      {data && data.attempts.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className={th}>
                  Assessment
                </th>
                <th scope="col" className={th}>
                  Score
                </th>
                <th scope="col" className={th}>
                  Result
                </th>
                <th scope="col" className={th}>
                  When
                </th>
                <th scope="col" className="py-2 font-medium">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.attempts.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-4">
                    <Link to={`/assessments/${a.assessmentId}`} className={linkClass}>
                      {a.assessmentTitle}
                    </Link>
                  </td>
                  <td className="note py-2 pr-4">{formatPercent(a.scorePercent)}</td>
                  <td className="py-2 pr-4">
                    {a.passed === null ? (
                      <span className="note">Not submitted</span>
                    ) : (
                      <StatusBadge status={a.passed ? 'passed' : 'failed'} />
                    )}
                  </td>
                  <td className="py-2 pr-4">
                    <When iso={a.submittedAt ?? a.startedAt} />
                  </td>
                  <td className="py-2">
                    <Link to={`/results/assessments/${a.id}`} className={linkClass}>
                      Details
                      <span className="sr-only-text"> for {a.assessmentTitle}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Section>
  );
}

export function ResultsPage() {
  return (
    <>
      <PageHeader
        title="Results"
        description="Every exercise submission and assessment attempt you have made."
      />
      <SubmissionsSection />
      <AttemptsSection />
    </>
  );
}
