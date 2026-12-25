import { describe, expect, it } from 'vitest';
import { parseLessonMarkdown } from '../src/index.ts';

describe('parseLessonMarkdown', () => {
  it('splits steps by "## Kind: Title" headings', () => {
    const { steps, errors } = parseLessonMarkdown(
      '## Learn: One\n\nText one.\n\n## Guided practice: Two\n\nText two.\n',
    );
    expect(errors).toEqual([]);
    expect(steps.map((s) => [s.kind, s.title])).toEqual([
      ['learn', 'One'],
      ['guided', 'Two'],
    ]);
    expect(steps[0]?.blocks).toEqual([{ type: 'markdown', markdown: 'Text one.' }]);
  });

  it('accepts every kind label case-insensitively', () => {
    const md = ['Learn', 'observe', 'Guided Practice', 'Challenge', 'Review', 'Apply']
      .map((k) => `## ${k}: T\n\nx\n`)
      .join('\n');
    expect(parseLessonMarkdown(md).steps.map((s) => s.kind)).toEqual([
      'learn',
      'observe',
      'guided',
      'challenge',
      'review',
      'apply',
    ]);
  });

  it('turns academy fences into blocks and keeps ordinary fences as markdown', () => {
    const md = [
      '## Observe: Blocks',
      'Before.',
      '```js runnable',
      'console.log(1);',
      '```',
      '```js example',
      'let a = 1;',
      '```',
      '```callout warning',
      'Careful **now**.',
      '```',
      '```diagram',
      'folder-tree',
      '```',
      '```widget',
      'terminal-sim',
      '```',
      '```exercise',
      'ex-one',
      '```',
      '```bash',
      'ls',
      '```',
      'After.',
    ].join('\n');
    const { steps, errors } = parseLessonMarkdown(md);
    expect(errors).toEqual([]);
    expect(steps[0]?.blocks).toEqual([
      { type: 'markdown', markdown: 'Before.' },
      { type: 'example', language: 'js', code: 'console.log(1);', runnable: true },
      { type: 'example', language: 'js', code: 'let a = 1;', runnable: false },
      { type: 'callout', tone: 'warning', markdown: 'Careful **now**.' },
      { type: 'diagram', name: 'folder-tree' },
      { type: 'widget', name: 'terminal-sim' },
      { type: 'exercise', exerciseId: 'ex-one' },
      { type: 'markdown', markdown: '```bash\nls\n```\nAfter.' },
    ]);
  });

  it('ignores ## inside ordinary code fences', () => {
    const { steps } = parseLessonMarkdown('## Learn: A\n\n```text\n## not a heading\n```\n');
    expect(steps).toHaveLength(1);
  });

  it('normalizes Windows line endings', () => {
    expect(parseLessonMarkdown('## Learn: A\r\n\r\nText\r\n').steps[0]?.blocks).toEqual([
      { type: 'markdown', markdown: 'Text' },
    ]);
  });

  it.each([
    [
      'text before the first step',
      'Hello\n## Learn: A\n\nx',
      /Line 1: content must start with a "## Learn: \.\.\." step heading/,
    ],
    [
      'an unknown step label',
      '## Lecture: A\n\nx',
      /Line 1: step heading "## Lecture: A" must start with one of/,
    ],
    ['a level-1 heading', '## Learn: A\n\n# Big\n', /Line 3: do not use "# " headings/],
    ['an unclosed fence', '## Learn: A\n\n```js\nx', /Line 3: this code fence is never closed/],
    ['an empty step', '## Learn: A\n\n## Review: B\n\nx', /Step "A" is empty/],
    [
      'an unknown diagram',
      '## Learn: A\n\n```diagram\nnope\n```',
      /Line 3: unknown diagram "nope"\. Known: folder-tree/,
    ],
    [
      'an unknown widget',
      '## Learn: A\n\n```widget\nnope\n```',
      /Line 3: unknown widget "nope"\. Known: terminal-sim/,
    ],
    [
      'an unknown callout tone',
      '## Learn: A\n\n```callout loud\nx\n```',
      /Line 3: callout tone must be tip, warning or note/,
    ],
    [
      'an empty exercise fence',
      '## Learn: A\n\n```exercise\n\n```',
      /Line 3: exercise block needs an exercise id/,
    ],
  ])('reports %s', (_label, md, pattern) => {
    expect(parseLessonMarkdown(md).errors.join('\n')).toMatch(pattern);
  });
});
