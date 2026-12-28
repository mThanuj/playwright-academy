// `aria-disabled` marks a button that is busy but must keep keyboard focus (see Run and Show hint).
const base =
  'rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

export const primaryButton = `${base} bg-accent text-on-accent hover:bg-accent-strong`;
export const secondaryButton = `${base} border border-line bg-raised text-ink hover:bg-sunken`;
