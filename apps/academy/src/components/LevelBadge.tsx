import type { CompetencyLevel } from '@academy/shared';

const LABEL: Record<CompetencyLevel, string> = {
  'not-started': 'Not started',
  introduced: 'Introduced',
  practicing: 'Practicing',
  proficient: 'Proficient',
  mastered: 'Mastered',
};
const STEPS: Record<CompetencyLevel, number> = {
  'not-started': 0,
  introduced: 1,
  practicing: 2,
  proficient: 3,
  mastered: 4,
};
const TONE: Record<CompetencyLevel, string> = {
  'not-started': 'border-line bg-sunken text-muted',
  introduced: 'border-line bg-sunken text-ink',
  practicing: 'border-accent/40 bg-accent-soft text-accent',
  proficient: 'border-accent/40 bg-accent-soft text-accent',
  mastered: 'border-success/40 bg-success-soft text-success',
};

export function LevelBadge(props: { level: CompetencyLevel }) {
  const filled = STEPS[props.level];
  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[props.level]}`}
    >
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`h-2 w-1.5 rounded-[1px] ${i <= filled ? 'bg-current' : 'bg-current opacity-25'}`}
          />
        ))}
      </span>
      {LABEL[props.level]}
    </span>
  );
}
