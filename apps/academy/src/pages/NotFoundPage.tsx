import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader.tsx';

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" description="There's nothing at this address." />
      <Link
        to="/"
        className="inline-block rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong"
      >
        Go to the Dashboard
      </Link>
    </>
  );
}
