import type { ExerciseStateDto, ReferenceSolution } from '@academy/shared';
import { useRef, useState, type ReactNode } from 'react';
import { api } from '../../api/client.ts';
import { secondaryButton } from '../buttons.ts';
import { HintsPanel } from './HintsPanel.tsx';
import { SolutionPanel } from './SolutionPanel.tsx';

/** Runs a request with a busy flag; on failure it shows the error and resolves to undefined. */
export type Guarded = <T>(
  setBusy: (busy: boolean) => void,
  action: () => Promise<T>,
) => Promise<T | undefined>;

export function hintButtonLabel(revealed: number, hintCount: number): string {
  return revealed >= hintCount ? 'All hints shown' : `Show hint ${revealed + 1} of ${hintCount}`;
}

/**
 * The "Show hint" button. While a request is in flight it stays enabled but reports itself as
 * busy (`aria-disabled`), so a keyboard user does not lose focus to the page. Only when every
 * hint is shown is it truly disabled; by then focus has moved to the last hint.
 */
export function hintButtonState(revealed: number, hintCount: number, hinting: boolean) {
  return {
    label: hintButtonLabel(revealed, hintCount),
    disabled: revealed >= hintCount,
    busy: hinting,
  };
}

/**
 * Hints and the reference solution, shared by code and quiz exercises: the same endpoints, the
 * same labels, and the same unlock policy (the server decides it and reports it in `state`).
 * Returns the two buttons, the note that explains a locked solution, and the panels, so each
 * exercise can place them in its own layout.
 */
export function useExerciseHelp(props: {
  exercise: { id: string; title: string; hintCount: number };
  state: ExerciseStateDto;
  onState: (s: ExerciseStateDto) => void;
  guarded: Guarded;
}): { buttons: ReactNode; lockedNote: ReactNode; panels: ReactNode } {
  const { exercise, state, onState, guarded } = props;
  const [hinting, setHinting] = useState(false);
  const [confirmingSolution, setConfirmingSolution] = useState(false);
  const [loadingSolution, setLoadingSolution] = useState(false);
  const [solution, setSolution] = useState<ReferenceSolution | undefined>(undefined);
  // The hint to move focus to after the learner asked for one.
  const [focusHint, setFocusHint] = useState<number | undefined>(undefined);
  // Set for the whole request, so a second press cannot ask for another hint meanwhile.
  const hintInFlight = useRef(false);

  async function showHint() {
    if (hintInFlight.current) return;
    hintInFlight.current = true;
    let result;
    try {
      result = await guarded(setHinting, () => api.nextHint(exercise.id));
    } finally {
      hintInFlight.current = false;
    }
    if (!result) return;
    onState({ ...state, hintsRevealed: [...state.hintsRevealed, result.hint] });
    setFocusHint(result.hint.index);
    // Revealing a hint can change whether the solution may be shown; refresh quietly.
    void api
      .exercise(exercise.id)
      .then((r) => onState(r.state))
      .catch(() => undefined);
  }

  async function fetchSolution(confirm: boolean) {
    if (loadingSolution) return;
    // A confirmation dialog stays open until the answer arrives, so that when it closes, focus
    // can go to the solution, or back to "Show solution" if the request failed.
    const result = await guarded(setLoadingSolution, () => api.solution(exercise.id, confirm));
    setConfirmingSolution(false);
    if (result) setSolution(result.solution);
  }

  function requestSolution() {
    if (state.solution.requiresConfirmation) setConfirmingSolution(true);
    else void fetchSolution(false);
  }

  const hintButton = hintButtonState(state.hintsRevealed.length, exercise.hintCount, hinting);

  return {
    buttons: (
      <>
        <button
          type="button"
          className={secondaryButton}
          disabled={hintButton.disabled}
          aria-disabled={hintButton.busy || undefined}
          onClick={() => void showHint()}
        >
          {hintButton.label}
        </button>
        <button
          type="button"
          className={secondaryButton}
          disabled={!state.solution.available || loadingSolution || solution !== undefined}
          onClick={requestSolution}
        >
          Show solution
        </button>
      </>
    ),
    lockedNote: !state.solution.available ? <p className="note">{state.solution.reason}</p> : null,
    panels: (
      <>
        <HintsPanel hints={state.hintsRevealed} focusIndex={focusHint} />
        <SolutionPanel
          exerciseTitle={exercise.title}
          confirming={confirmingSolution ? { reason: state.solution.reason } : undefined}
          solution={solution}
          onCancel={() => setConfirmingSolution(false)}
          onConfirm={() => void fetchSolution(true)}
        />
      </>
    ),
  };
}
