import { describe, expect, it } from 'vitest';
import { formatPercent, formatRelative } from '../src/lib/format.ts';

describe('format', () => {
  const now = new Date('2026-12-25T12:00:00Z');
  it.each([
    ['2026-12-25T11:59:40Z', 'just now'],
    ['2026-12-25T11:55:00Z', '5 minutes ago'],
    ['2026-12-25T11:59:00Z', '1 minute ago'],
    ['2026-12-25T09:00:00Z', '3 hours ago'],
    ['2026-12-24T10:00:00Z', 'yesterday'],
  ])('formatRelative(%s) = %s', (iso, expected) => {
    expect(formatRelative(iso, now)).toBe(expected);
  });
  it('falls back to a date after two days', () => {
    expect(formatRelative('2026-12-01T10:00:00Z', now)).toMatch(/2026/);
  });
  it('formats percentages', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(87)).toBe('87%');
  });
});
