import type { LessonStep, StepKind } from '@academy/shared';

export const KIND_LABEL: Record<StepKind, string> = {
  learn: 'Learn',
  observe: 'Observe',
  guided: 'Guided practice',
  challenge: 'Challenge',
  review: 'Review',
  apply: 'Apply',
};

export function stepHeading(step: LessonStep): string {
  return `${KIND_LABEL[step.kind]}: ${step.title}`;
}

function StepList(props: {
  steps: LessonStep[];
  current: number;
  onSelect: (index: number) => void;
}) {
  return (
    <nav aria-label="Lesson steps">
      <ol className="space-y-1">
        {props.steps.map((step, i) => {
          const isCurrent = i === props.current;
          return (
            <li key={i}>
              <button
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => props.onSelect(i)}
                className={`w-full rounded-md border-l-4 px-3 py-2 text-left text-sm ${
                  isCurrent
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-transparent text-ink hover:bg-sunken'
                }`}
              >
                {`${i + 1}. ${stepHeading(step)}`}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A left column on wide screens; a collapsible list on narrow ones. */
export function StepNav(props: {
  steps: LessonStep[];
  current: number;
  onSelect: (index: number) => void;
}) {
  return (
    <>
      <div className="hidden lg:sticky lg:top-4 lg:block lg:self-start">
        <p className="note mb-2">In this lesson</p>
        <StepList {...props} />
      </div>
      <details className="mb-6 rounded-md border border-line bg-raised p-3 lg:hidden">
        <summary className="cursor-pointer text-sm font-medium text-ink">
          Steps ({props.current + 1} of {props.steps.length})
        </summary>
        <div className="mt-3">
          <StepList {...props} />
        </div>
      </details>
    </>
  );
}
