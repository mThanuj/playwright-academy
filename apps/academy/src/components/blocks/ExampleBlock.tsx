import type { RunResponse } from '@academy/shared';
import { useState } from 'react';
import { api, type ApiError } from '../../api/client.ts';
import { toApiError } from '../../api/toApiError.ts';
import { secondaryButton } from '../buttons.ts';
import { RunOutput } from '../exercise/RunOutput.tsx';
import { ErrorState } from '../States.tsx';

export function ExampleBlock(props: { code: string; runnable: boolean }) {
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<RunResponse | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const lines = props.code.replace(/\n$/, '').split('\n');

  async function runExample() {
    setRunning(true);
    setError(undefined);
    try {
      setRun(await api.run(props.code));
    } catch (e) {
      setError(toApiError(e));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <div
        role="region"
        aria-label="Example code"
        tabIndex={0}
        className="overflow-x-auto rounded-md border border-line bg-sunken"
      >
        <pre className="py-3 font-mono text-sm leading-6">
          {lines.map((line, i) => (
            <span key={i} className="flex">
              <span
                aria-hidden="true"
                className="w-10 shrink-0 select-none pr-3 text-right text-muted"
              >
                {i + 1}
              </span>
              <code className="pr-4">{line || ' '}</code>
            </span>
          ))}
        </pre>
      </div>
      {props.runnable ? (
        <div className="mt-3">
          <button
            type="button"
            className={secondaryButton}
            disabled={running}
            onClick={() => void runExample()}
          >
            {running ? 'Running…' : 'Run example'}
          </button>
          <div aria-live="polite" className="mt-3">
            {run ? <RunOutput run={run} /> : null}
            {error ? <ErrorState error={error} /> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
