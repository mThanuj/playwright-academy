import type { DashboardResponse, Recommendation } from '@academy/shared';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.ts';
import { useApi } from '../api/useApi.ts';
import { LevelBadge } from '../components/LevelBadge.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { ErrorState, LoadingState } from '../components/States.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';

function Section(props: { title: string; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`rounded-lg border border-line bg-raised p-5 ${props.className ?? ''}`}
    >
      <h2 id={id} className="mb-3 text-lg font-semibold tracking-tight text-ink">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

export const linkClass =
  'font-medium text-accent underline underline-offset-4 hover:text-accent-strong';

export function recommendationTarget(r: Recommendation): string {
  switch (r.kind) {
    case 'lesson':
      return `/lessons/${r.id}`;
    case 'exercise':
      return r.lessonId ? `/lessons/${r.lessonId}` : '/curriculum';
    case 'module':
      return `/curriculum#${r.id}`;
    case 'reference':
      return `/reference/${r.id}`;
  }
}

const formatWhen = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

function hasStarted(d: DashboardResponse): boolean {
  return (
    d.overall.lessonsCompleted > 0 ||
    d.recentSubmissions.length > 0 ||
    d.continueLesson?.status === 'in-progress'
  );
}

export function DashboardPage() {
  const { data, error, loading, reload } = useApi(() => api.dashboard(), []);

  if (loading && !data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <LoadingState />
      </>
    );
  }
  if (error || !data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        {error ? <ErrorState error={error} onRetry={reload} /> : null}
      </>
    );
  }

  const title = hasStarted(data)
    ? `Welcome back, ${data.learnerName}`
    : 'Welcome to Playwright Academy';

  return (
    <>
      <PageHeader title={title} />
      <div className="grid gap-5 md:grid-cols-2">
        <Section title="Your progress">
          <ProgressBar label="Lessons completed" value={data.overall.percent} />
          <p className="note mt-3">
            {data.overall.lessonsCompleted} of {data.overall.lessonsTotal} lessons ·{' '}
            {data.overall.exercisesPassed} of {data.overall.exercisesTotal} exercises passed
          </p>
        </Section>

        <Section title="Continue learning">
          {data.continueLesson ? (
            <div>
              <p className="note mb-3">{data.continueLesson.moduleTitle}</p>
              <Link
                to={`/lessons/${data.continueLesson.lessonId}`}
                className="inline-block rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong"
              >
                Continue: {data.continueLesson.title}
              </Link>
            </div>
          ) : (
            <p>
              You have completed every lesson. Review any lesson from the{' '}
              <Link to="/curriculum" className={linkClass}>
                Curriculum
              </Link>
              .
            </p>
          )}
        </Section>

        <Section title="Recommended next">
          {data.recommendations.length === 0 ? (
            <p className="text-muted">Recommendations appear after you start practising.</p>
          ) : (
            <ul className="space-y-3">
              {data.recommendations.map((r) => (
                <li key={`${r.kind}-${r.id}`}>
                  <Link to={recommendationTarget(r)} className={linkClass}>
                    {r.title}
                  </Link>
                  <p className="text-sm text-muted">{r.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Areas to practise">
          {data.weakAreas.length === 0 ? (
            <p className="text-muted">No weak areas right now.</p>
          ) : (
            <ul className="space-y-3">
              {data.weakAreas.map((w) => (
                <li key={w.competencyId}>
                  <span className="font-medium text-ink">{w.title}</span>
                  <p className="text-sm text-muted">{w.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Competencies">
          <ul className="divide-y divide-line">
            {data.competencies.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{c.title}</span>
                <LevelBadge level={c.level} />
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Assessments">
          {data.upcomingAssessments.length === 0 ? (
            <p className="text-muted">No assessments are available yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.upcomingAssessments.map((a) => (
                <li key={a.id}>
                  <Link to={`/assessments/${a.id}`} className={linkClass}>
                    {a.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {a.moduleTitle} ·{' '}
                    {a.ready
                      ? 'Ready to take'
                      : "Finish the module's lessons first (you can still take it)"}
                  </p>
                  <p className="note">
                    {a.bestPercent === null ? 'Not taken' : `Best score: ${a.bestPercent}%`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Recent submissions" className="md:col-span-2">
          {data.recentSubmissions.length === 0 ? (
            <p className="text-muted">You haven&apos;t submitted any exercises yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Exercise
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Result
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Score
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      When
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recentSubmissions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-4">
                        <Link to={`/results/${s.id}`} className={linkClass}>
                          {s.exerciseTitle}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="note py-2 pr-4">{s.scorePercent}%</td>
                      <td className="note py-2">{formatWhen(s.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
