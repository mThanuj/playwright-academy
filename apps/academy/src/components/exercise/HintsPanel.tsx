import type { Hint } from '@academy/shared';
import { useEffect, useRef } from 'react';
import { Markdown } from '../Markdown.tsx';

export function HintsPanel(props: {
  hints: Hint[];
  /**
   * The `index` of a hint the learner just asked for. Focus moves onto it, so a screen reader
   * reads it and a keyboard user keeps their place (the "Show hint" button may be disabled by
   * then, and the hint appears after the buttons).
   */
  focusIndex?: number;
}) {
  const items = useRef(new Map<number, HTMLLIElement>());
  // `hints.length` is a dependency too: the hint's <li> exists only once it has been added.
  const { focusIndex, hints } = props;
  useEffect(() => {
    if (focusIndex !== undefined) items.current.get(focusIndex)?.focus();
  }, [focusIndex, hints.length]);

  if (hints.length === 0) return null;
  return (
    <div className="rounded-md border border-line bg-sunken p-4">
      <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Hints</h4>
      <ol className="space-y-3">
        {hints.map((hint, i) => (
          <li
            key={hint.index}
            tabIndex={-1}
            ref={(el) => {
              if (el) items.current.set(hint.index, el);
              else items.current.delete(hint.index);
            }}
          >
            <p className="note font-semibold text-ink">Hint {i + 1}</p>
            <Markdown>{hint.markdown}</Markdown>
          </li>
        ))}
      </ol>
    </div>
  );
}
