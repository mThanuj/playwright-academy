import { useEffect, type ReactNode } from 'react';

export function PageHeader(props: { title: string; description?: string; children?: ReactNode }) {
  const { title } = props;
  useEffect(() => {
    document.title = `${title} · Playwright Academy`;
  }, [title]);
  return (
    <header className="mb-8 border-l-4 border-accent pl-4">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{props.title}</h1>
      {props.description ? (
        <p className="mt-2 max-w-[72ch] text-lg text-muted">{props.description}</p>
      ) : null}
      {props.children ? <div className="mt-4">{props.children}</div> : null}
    </header>
  );
}
