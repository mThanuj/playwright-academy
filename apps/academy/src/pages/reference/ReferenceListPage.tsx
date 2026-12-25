import { Link } from 'react-router';
import { api } from '../../api/client.ts';
import { useApi } from '../../api/useApi.ts';
import { PageHeader } from '../../components/PageHeader.tsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/States.tsx';
import { linkClass } from '../DashboardPage.tsx';

export function ReferenceListPage() {
  const { data, error, loading, reload } = useApi(() => api.referenceList(), []);
  return (
    <>
      <PageHeader
        title="Reference library"
        description="Short pages to look things up in while you practise."
      />
      {loading && !data ? <LoadingState /> : null}
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {data && data.pages.length === 0 ? (
        <EmptyState title="There are no reference pages yet." />
      ) : null}
      {data && data.pages.length > 0 ? (
        <ul className="max-w-[72ch] divide-y divide-line border-y border-line">
          {data.pages.map((p) => (
            <li key={p.slug} className="py-4">
              <Link to={`/reference/${p.slug}`} className={`${linkClass} text-lg`}>
                {p.title}
              </Link>
              <p className="mt-1 text-muted">{p.summary}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
