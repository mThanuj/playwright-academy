type Status =
  'not-started' | 'in-progress' | 'completed' | 'attempted' | 'passed' | 'failed' | 'error';

const LABEL: Record<Status, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
  attempted: 'Attempted',
  passed: 'Passed',
  failed: 'Not yet passed',
  error: 'Error',
};

const TONE: Record<Status, string> = {
  'not-started': 'border-line bg-sunken text-muted',
  'in-progress': 'border-accent/40 bg-accent-soft text-accent',
  completed: 'border-success/40 bg-success-soft text-success',
  attempted: 'border-warning/40 bg-warning-soft text-warning',
  passed: 'border-success/40 bg-success-soft text-success',
  failed: 'border-warning/40 bg-warning-soft text-warning',
  error: 'border-danger/40 bg-danger-soft text-danger',
};

const MARK: Record<Status, string> = {
  'not-started': '○',
  'in-progress': '◐',
  completed: '✓',
  attempted: '◐',
  passed: '✓',
  failed: '△',
  error: '!',
};

export function StatusBadge(props: { status: Status }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[props.status]}`}
    >
      <span aria-hidden="true">{MARK[props.status]}</span>
      {LABEL[props.status]}
    </span>
  );
}
