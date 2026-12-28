import type { ReactNode } from 'react';
import type { ApiError } from '../api/client.ts';
import { FeedbackText } from './FeedbackText.tsx';

export function LoadingState(props: { label?: string }) {
  return (
    <div role="status" className="py-12 text-center text-muted">
      {props.label ?? 'Loading…'}
    </div>
  );
}

export function ErrorState(props: { error: ApiError; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-danger/50 bg-danger-soft p-5 text-ink">
      <p className="font-semibold text-danger">Something went wrong</p>
      <p className="mt-1">
        <FeedbackText>{props.error.message}</FeedbackText>
      </p>
      {props.onRetry ? (
        <button
          type="button"
          onClick={props.onRetry}
          className="mt-4 rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-strong"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState(props: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line p-6 text-center">
      <p className="font-medium text-ink">{props.title}</p>
      {props.children ? <div className="mt-2 text-muted">{props.children}</div> : null}
    </div>
  );
}
