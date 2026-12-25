import type { Hint } from '@academy/shared';
import { Markdown } from '../Markdown.tsx';

export function HintsPanel(props: { hints: Hint[] }) {
  if (props.hints.length === 0) return null;
  return (
    <div className="rounded-md border border-line bg-sunken p-4">
      <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Hints</h4>
      <ol className="space-y-3">
        {props.hints.map((hint, i) => (
          <li key={hint.index}>
            <p className="note font-semibold text-ink">Hint {i + 1}</p>
            <Markdown>{hint.markdown}</Markdown>
          </li>
        ))}
      </ol>
    </div>
  );
}
