import type { ReferenceSolution } from '@academy/shared';
import { useEffect, useRef } from 'react';
import { CodeEditor } from '../editor/CodeEditor.tsx';
import { ConfirmDialog } from '../ConfirmDialog.tsx';
import { Markdown } from '../Markdown.tsx';

export function SolutionPanel(props: {
  exerciseTitle: string;
  /** Set while the learner is being asked to confirm. */
  confirming: { reason: string } | undefined;
  solution: ReferenceSolution | undefined;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { solution } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The "Show solution" button is disabled once the solution is shown, so move focus to it.
  useEffect(() => {
    if (solution) headingRef.current?.focus();
  }, [solution]);
  return (
    <>
      {props.confirming ? (
        <ConfirmDialog
          title="See the solution?"
          cancelLabel="Try once more"
          confirmLabel="Show solution"
          onCancel={props.onCancel}
          onConfirm={props.onConfirm}
          fallbackFocus={() => headingRef.current}
        >
          <p>{props.confirming.reason}</p>
        </ConfirmDialog>
      ) : null}
      {solution ? (
        <div className="space-y-4 rounded-md border border-line bg-sunken p-4">
          <h4
            ref={headingRef}
            tabIndex={-1}
            className="text-sm font-semibold uppercase tracking-wide text-muted"
          >
            Solution
          </h4>
          {solution.code !== undefined ? (
            <CodeEditor
              value={solution.code}
              onChange={() => undefined}
              readOnly
              label={`Reference solution for ${props.exerciseTitle}`}
              height={200}
            />
          ) : null}
          <section>
            <h5 className="font-semibold text-ink">Why this works</h5>
            <Markdown>{solution.explanation}</Markdown>
          </section>
          <section>
            <h5 className="font-semibold text-ink">Other ways to solve it</h5>
            <Markdown>{solution.alternatives}</Markdown>
          </section>
          <section>
            <h5 className="font-semibold text-ink">Common mistakes</h5>
            <Markdown>{solution.commonMistakes}</Markdown>
          </section>
        </div>
      ) : null}
    </>
  );
}
