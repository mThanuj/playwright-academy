export function ProgressBar(props: { value: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(props.value)));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-ink">{props.label}</span>
        <span className="note">{value}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={props.label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="ruler-track"
      >
        <div className="ruler-fill" style={{ width: `${value}%` }} />
        <div className="ruler-ticks" />
      </div>
    </div>
  );
}
