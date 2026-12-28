import type { RunResponse } from '@academy/shared';
import { FeedbackText } from '../FeedbackText.tsx';

export function RunOutput(props: { run: RunResponse }) {
  const { logs, errors } = props.run;
  const truncated = logs.some((l) => l.truncated);
  const empty = logs.length === 0 && errors.length === 0;
  return (
    <div className="rounded-md border border-line bg-sunken p-4">
      <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Output</h4>
      {logs.map((log, i) => (
        <pre
          key={i}
          className={`whitespace-pre-wrap break-words font-mono text-sm ${
            log.stream === 'stderr' ? 'text-danger' : 'text-ink'
          }`}
        >
          {log.stream === 'stderr' ? <span className="sr-only-text">error output: </span> : null}
          {log.text}
        </pre>
      ))}
      {truncated ? <p className="note mt-1">(output was cut off)</p> : null}
      {errors.map((err, i) => (
        <div key={i} className="mt-3 border-l-4 border-danger pl-3">
          <p className="font-mono text-sm font-medium text-danger">{err.message}</p>
          <p className="mt-1 text-ink">
            <FeedbackText>{err.explanation}</FeedbackText>
          </p>
          {err.line ? <p className="note mt-1">on line {err.line}</p> : null}
        </div>
      ))}
      {empty ? (
        <p className="text-muted">Your program finished without printing anything.</p>
      ) : null}
    </div>
  );
}
