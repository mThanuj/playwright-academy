import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../../api/client.ts';
import { useApi } from '../../api/useApi.ts';
import { Markdown } from '../../components/Markdown.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../../components/States.tsx';
import { linkClass } from '../DashboardPage.tsx';

const backLink = (
  <p className="mt-8">
    <Link to="/reference" className={linkClass}>
      Back to the reference library
    </Link>
  </p>
);

export function ReferencePageView() {
  const { slug = '' } = useParams();
  const { hash } = useLocation();
  const { data, error, loading, reload } = useApi(() => api.referencePage(slug), [slug]);
  const loaded = data !== undefined;

  // The headings only exist once the page has loaded, so scroll to a linked heading afterwards.
  useEffect(() => {
    if (!loaded || !hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [loaded, hash]);

  if (loading && !data) {
    return (
      <>
        <PageHeader title="Reference" />
        <LoadingState />
      </>
    );
  }
  if (error || !data) {
    return (
      <>
        <PageHeader title="Reference" />
        {error ? <ErrorState error={error} onRetry={reload} /> : null}
        {backLink}
      </>
    );
  }

  return (
    <>
      <PageHeader title={data.page.title} description={data.page.summary} />
      <Markdown headingIds headingOffset={0}>
        {data.page.markdown}
      </Markdown>
      {backLink}
    </>
  );
}
