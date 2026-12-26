// The hook itself needs a DOM renderer (jsdom or testing-library are not installed), so this
// covers the decision it makes during render; browser behaviour is covered by the e2e suite.
import { describe, expect, it } from 'vitest';
import { inputChange } from '../src/api/useApi.ts';

describe('useApi inputChange', () => {
  it('does nothing when neither the deps nor the reload counter changed', () => {
    expect(inputChange({ deps: ['a'], nonce: 0 }, { deps: ['a'], nonce: 0 })).toBe('none');
    expect(inputChange({ deps: [], nonce: 2 }, { deps: [], nonce: 2 })).toBe('none');
    expect(inputChange({ deps: [NaN], nonce: 0 }, { deps: [NaN], nonce: 0 })).toBe('none');
  });

  it('drops the old data when the deps change, so lesson A never shows under /lessons/b', () => {
    expect(inputChange({ deps: ['a'], nonce: 0 }, { deps: ['b'], nonce: 0 })).toBe('deps');
    expect(inputChange({ deps: ['a'], nonce: 0 }, { deps: ['a', 1], nonce: 0 })).toBe('deps');
    expect(inputChange({ deps: [{}], nonce: 0 }, { deps: [{}], nonce: 0 })).toBe('deps');
  });

  it('keeps the data on an explicit reload()', () => {
    expect(inputChange({ deps: ['a'], nonce: 0 }, { deps: ['a'], nonce: 1 })).toBe('reload');
  });

  it('treats a reload together with new deps as new deps', () => {
    expect(inputChange({ deps: ['a'], nonce: 0 }, { deps: ['b'], nonce: 1 })).toBe('deps');
  });
});
