import type {
  ExerciseStateDto,
  PublicJsExercise,
  ReferenceSolution,
  RunResponse,
  SubmissionResponse,
} from '@academy/shared';
import { useEffect, useRef, useState } from 'react';
import { api, type ApiError } from '../../api/client.ts';
import { toApiError } from '../../api/toApiError.ts';
import { primaryButton, secondaryButton } from '../buttons.ts';
import { ConfirmDialog } from '../ConfirmDialog.tsx';
import { CodeEditor } from '../editor/CodeEditor.tsx';
import { ErrorState } from '../States.tsx';
import { HintsPanel } from './HintsPanel.tsx';
import { ResultPanel } from './ResultPanel.tsx';
import { RunOutput } from './RunOutput.tsx';
import { SolutionPanel } from './SolutionPanel.tsx';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';
const SAVE_TEXT: Record<SaveStatus, string> = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  failed: 'Could not save your draft. Your code is still in the editor.',
};

const AUTOSAVE_MS = 1000;

export function CodeExercise(props: {
  exercise: PublicJsExercise;
  state: ExerciseStateDto;
  onState: (s: ExerciseStateDto) => void;
}) {
  const { exercise, state, onState } = props;
  const [code, setCode] = useState(state.draftCode ?? exercise.starterCode);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<RunResponse | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<SubmissionResponse | undefined>(undefined);
  const [hinting, setHinting] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingSolution, setConfirmingSolution] = useState(false);
  const [loadingSolution, setLoadingSolution] = useState(false);
  const [solution, setSolution] = useState<ReferenceSolution | undefined>(undefined);
  const [error, setError] = useState<ApiError | undefined>(undefined);

  // Autosave: the latest unsaved code waits in a ref until the debounce timer fires.
  const pending = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function flushDraft() {
    clearTimeout(timer.current);
    const draft = pending.current;
    if (draft === undefined) return;
    pending.current = undefined;
    setSaveStatus('saving');
    try {
      await api.saveDraft(exercise.id, draft);
      setSaveStatus(pending.current === undefined ? 'saved' : 'saving');
    } catch {
      setSaveStatus('failed');
    }
  }

  function changeCode(next: string) {
    setCode(next);
    pending.current = next;
    setSaveStatus('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushDraft(), AUTOSAVE_MS);
  }

  // Save anything still waiting when the learner leaves the exercise.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (pending.current !== undefined) {
        void api.saveDraft(exercise.id, pending.current).catch(() => undefined);
      }
    },
    [exercise.id],
  );

  async function guarded<T>(setBusy: (b: boolean) => void, action: () => Promise<T>) {
    setBusy(true);
    setError(undefined);
    try {
      return await action();
    } catch (e) {
      setError(toApiError(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  async function runCode() {
    const result = await guarded(setRunning, () => api.run(code));
    if (result) setRun(result);
  }

  async function submitCode() {
    const result = await guarded(setSubmitting, () =>
      api.submit(exercise.id, { kind: 'code', code }),
    );
    if (result) {
      setSubmission(result);
      onState(result.state);
    }
  }

  function resetCode() {
    setConfirmingReset(false);
    changeCode(exercise.starterCode);
    void flushDraft();
  }

  async function showHint() {
    const result = await guarded(setHinting, () => api.nextHint(exercise.id));
    if (!result) return;
    onState({ ...state, hintsRevealed: [...state.hintsRevealed, result.hint] });
    // Revealing a hint can change whether the solution may be shown; refresh quietly.
    void api
      .exercise(exercise.id)
      .then((r) => onState(r.state))
      .catch(() => undefined);
  }

  async function fetchSolution(confirm: boolean) {
    setConfirmingSolution(false);
    const result = await guarded(setLoadingSolution, () => api.solution(exercise.id, confirm));
    if (result) setSolution(result.solution);
  }

  function requestSolution() {
    if (state.solution.requiresConfirmation) setConfirmingSolution(true);
    else void fetchSolution(false);
  }

  const revealed = state.hintsRevealed.length;
  const allHints = revealed >= exercise.hintCount;

  return (
    <div className="space-y-4">
      <CodeEditor
        value={code}
        onChange={changeCode}
        label={`Code for ${exercise.title}`}
        onRunShortcut={() => void runCode()}
      />
      <p aria-live="polite" className="note min-h-[1.5em]">
        {SAVE_TEXT[saveStatus]}
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={secondaryButton}
          disabled={running}
          onClick={() => void runCode()}
        >
          {running ? 'Running…' : 'Run'}
        </button>
        <button
          type="button"
          className={primaryButton}
          disabled={submitting}
          onClick={() => void submitCode()}
        >
          {submitting ? 'Checking…' : 'Submit'}
        </button>
        <button type="button" className={secondaryButton} onClick={() => setConfirmingReset(true)}>
          Reset
        </button>
        <button
          type="button"
          className={secondaryButton}
          disabled={allHints || hinting}
          onClick={() => void showHint()}
        >
          {allHints ? 'All hints shown' : `Show hint ${revealed + 1} of ${exercise.hintCount}`}
        </button>
        <button
          type="button"
          className={secondaryButton}
          disabled={!state.solution.available || loadingSolution || solution !== undefined}
          onClick={requestSolution}
        >
          Show solution
        </button>
      </div>
      {!state.solution.available ? <p className="note">{state.solution.reason}</p> : null}

      {confirmingReset ? (
        <ConfirmDialog
          title="Start again from the starter code?"
          cancelLabel="Keep my code"
          confirmLabel="Replace with starter code"
          onCancel={() => setConfirmingReset(false)}
          onConfirm={resetCode}
        >
          <p>Replace your code with the starter code? Your current code will be lost.</p>
        </ConfirmDialog>
      ) : null}

      {error ? <ErrorState error={error} /> : null}
      <div aria-live="polite">{run ? <RunOutput run={run} /> : null}</div>
      <HintsPanel hints={state.hintsRevealed} />
      <SolutionPanel
        exerciseTitle={exercise.title}
        confirming={confirmingSolution ? { reason: state.solution.reason } : undefined}
        solution={solution}
        onCancel={() => setConfirmingSolution(false)}
        onConfirm={() => void fetchSolution(true)}
      />
      {submission ? (
        <ResultPanel result={submission.result} submissionId={submission.submissionId} />
      ) : null}
    </div>
  );
}
