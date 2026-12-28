// Hints are the core help path: the revealed hint must be a place focus can land, and the
// "Show hint" button must stay focusable while a request is in flight.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HintsPanel } from '../src/components/exercise/HintsPanel.tsx';
import { hintButtonState } from '../src/components/exercise/useExerciseHelp.tsx';

const hints = [
  { index: 0, markdown: 'First hint text.' },
  { index: 1, markdown: 'Second hint text.' },
];

describe('HintsPanel', () => {
  it('makes every hint a programmatic focus target', () => {
    const out = renderToStaticMarkup(<HintsPanel hints={hints} focusIndex={1} />);
    expect(out.match(/<li[^>]*tabindex="-1"/g)).toHaveLength(2);
    expect(out).toContain('Hint 1');
    expect(out).toContain('Hint 2');
  });
  it('renders nothing when no hint has been revealed', () => {
    expect(renderToStaticMarkup(<HintsPanel hints={[]} />)).toBe('');
  });
});

describe('hintButtonState', () => {
  it('offers the next hint', () => {
    expect(hintButtonState(0, 3, false)).toEqual({
      label: 'Show hint 1 of 3',
      disabled: false,
      busy: false,
    });
  });
  it('stays focusable while a request is in flight (aria-disabled, not disabled)', () => {
    expect(hintButtonState(1, 3, true)).toEqual({
      label: 'Show hint 2 of 3',
      disabled: false,
      busy: true,
    });
  });
  it('is disabled once every hint is shown, because focus has moved to the hint', () => {
    expect(hintButtonState(3, 3, false)).toEqual({
      label: 'All hints shown',
      disabled: true,
      busy: false,
    });
  });
});
