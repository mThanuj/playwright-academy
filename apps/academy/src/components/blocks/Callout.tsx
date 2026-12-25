import { Markdown } from '../Markdown.tsx';

type Tone = 'tip' | 'warning' | 'note';

const LABEL: Record<Tone, string> = { tip: 'Tip:', warning: 'Warning:', note: 'Note:' };
const ICON: Record<Tone, string> = { tip: '✦', warning: '△', note: 'i' };
const TONE: Record<Tone, string> = {
  tip: 'border-success/40 bg-success-soft text-success',
  warning: 'border-warning/40 bg-warning-soft text-warning',
  note: 'border-accent/40 bg-accent-soft text-accent',
};

export function Callout(props: { tone: Tone; markdown: string }) {
  return (
    <aside
      role="note"
      className={`flex gap-3 rounded-md border-l-4 border-y border-r p-4 ${TONE[props.tone]}`}
    >
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-current font-mono text-sm font-semibold"
      >
        {ICON[props.tone]}
      </span>
      <div className="min-w-0 text-ink">
        <span className="sr-only-text">{LABEL[props.tone]} </span>
        <Markdown>{props.markdown}</Markdown>
      </div>
    </aside>
  );
}
