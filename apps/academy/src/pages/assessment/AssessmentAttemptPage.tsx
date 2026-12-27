import { Link, useParams } from 'react-router';
import { api } from '../../api/client.ts';
import { useApi } from '../../api/useApi.ts';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../../components/States.tsx';
import { linkClass } from '../DashboardPage.tsx';
import { AssessmentResultView } from './AssessmentResultView.tsx';
import { notSubmittedAssessmentId } from './attempt.ts';

/** The 409 response names the attempt's assessment in its details, so link back to it. */
function NotSubmitted(props: { assessmentId: string | undefined }) {
  const { assessmentId } = props;
  return (
    <div className="rounded-lg border border-dashed border-line p-6">
      <p className="font-medium text-ink">This attempt was started but not submitted.</p>
      <p className="mt-2">
        {assessmentId ? (
          <Link to={`/assessments/${encodeURIComponent(assessmentId)}`} className={linkClass}>
            Go to the assessment
          </Link>
        ) : (
          <Link to="/curriculum" className={linkClass}>
            Back to the curriculum
          </Link>
        )}
      </p>
    </div>
  );
}

export function AssessmentAttemptPage() {
  const { attemptId = '' } = useParams();
  const { data, error, loading, reload } = useApi(
    () => api.assessmentAttempt(attemptId),
    [attemptId],
  );

  return (
    <>
      <PageHeader title="Assessment attempt" />
      {loading && !data ? <LoadingState /> : null}
      {error?.code === 'NOT_SUBMITTED' ? (
        <NotSubmitted assessmentId={notSubmittedAssessmentId(error)} />
      ) : null}
      {error && error.code !== 'NOT_SUBMITTED' ? (
        <ErrorState error={error} onRetry={reload} />
      ) : null}
      {data && !error ? <AssessmentResultView result={data} /> : null}
    </>
  );
}
