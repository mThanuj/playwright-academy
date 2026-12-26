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

  it('keeps a nested ``` code block inside a four-backtick callout as callout Markdown', () => {
    const md = [
      '## Learn: A',
      '',
      '````callout tip',
      'Run this:',
      '',
      '```bash',
      'node hello.js',
      '```',
      '````',
      '',
      '## Observe: B',
      '',
      'Text B.',
    ].join('\n');
    const { steps, errors } = parseLessonMarkdown(md);
    expect(errors).toEqual([]);
    expect(steps).toEqual([
      {
        kind: 'learn',
        title: 'A',
        blocks: [
          { type: 'callout', tone: 'tip', markdown: 'Run this:\n\n```bash\nnode hello.js\n```' },
        ],
      },
      { kind: 'observe', title: 'B', blocks: [{ type: 'markdown', markdown: 'Text B.' }] },
    ]);
  });

  it('reports a nested ``` code block inside a three-backtick callout and keeps parsing', () => {
    const md = [
      '## Learn: A',
      '',
      '```callout tip',
      'Run this:',
      '```bash',
      'node hello.js',
      '```',
      '```',
      '',
      '## Observe: B',
      '',
      'Text B.',
    ].join('\n');
    const { steps, errors } = parseLessonMarkdown(md);
    expect(errors).toEqual([
      'Line 5: this code block is inside a callout that also uses three backticks. Open the callout with four backticks (````callout tip) and close it with four.',
    ]);
    // The rest of the lesson still parses, so the author sees one error, not a cascade.
    expect(steps.map((s) => [s.kind, s.title])).toEqual([
      ['learn', 'A'],
      ['observe', 'B'],
    ]);
  });

  it('names the block kind and the needed fence length in nested-fence errors', () => {
    const runnable = parseLessonMarkdown('## Learn: A\n\n```js runnable\n```js\nx\n```\n```\n');
    expect(runnable.errors).toEqual([
      'Line 4: this code block is inside a js runnable block that also uses three backticks. Open the js runnable block with four backticks (````js runnable) and close it with four.',
    ]);
    const longer = parseLessonMarkdown(
      '## Learn: A\n\n````callout note\n`````bash\nx\n`````\n````\n',
    );
    expect(longer.errors).toEqual([
      'Line 4: this code block uses five backticks, more than the four of the callout around it. Open the callout with six backticks (``````callout note) and close it with six.',
    ]);
    const tildes = parseLessonMarkdown('## Learn: A\n\n~~~callout tip\n~~~bash\nx\n~~~\n~~~\n');
    expect(tildes.errors).toEqual([
      'Line 4: this code block is inside a callout that also uses three tildes. Open the callout with four tildes (~~~~callout tip) and close it with four.',
    ]);
  });

  it('allows a nested block of the other fence character inside a callout', () => {
    const { steps, errors } = parseLessonMarkdown(
      '## Learn: A\n\n~~~callout note\nTry:\n```bash\nls\n```\n~~~\n',
    );
    expect(errors).toEqual([]);
    expect(steps[0]?.blocks).toEqual([
      { type: 'callout', tone: 'note', markdown: 'Try:\n```bash\nls\n```' },
    ]);
  });

  it('supports ~~~ fences for ordinary code and academy blocks', () => {
    const md = [
      '## Learn: A',
      '~~~~text',
      '```',
      '~~~',
      'still inside: only four or more tildes close this fence',
      '~~~~',
      '~~~js runnable',
      'console.log(1);',
      '~~~',
      'After.',
    ].join('\n');
    const { steps, errors } = parseLessonMarkdown(md);
    expect(errors).toEqual([]);
    expect(steps[0]?.blocks).toEqual([
      {
        type: 'markdown',
        markdown:
          '~~~~text\n```\n~~~\nstill inside: only four or more tildes close this fence\n~~~~',
      },
      { type: 'example', language: 'js', code: 'console.log(1);', runnable: true },
      { type: 'markdown', markdown: 'After.' },
    ]);
  });

  it('does not treat ## inside a ~~~ fence as a step heading', () => {
    const { steps, errors } = parseLessonMarkdown(
      '## Learn: A\n\n~~~text\n## Review: not a step\n~~~\n',
    );
    expect(errors).toEqual([]);
    expect(steps).toEqual([
      {
        kind: 'learn',
        title: 'A',
        blocks: [{ type: 'markdown', markdown: '~~~text\n## Review: not a step\n~~~' }],
      },
    ]);
  });

  it('does not treat ## inside academy or four-backtick fences as a step heading', () => {
    const md = [
      '## Learn: A',
      '````callout tip',
      '## A heading in the callout',
      '````',
      '````md',
      '```js',
      'x',
      '```',
      '## Review: not a step',
      '````',
    ].join('\n');
    const { steps, errors } = parseLessonMarkdown(md);
    expect(errors).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.blocks).toEqual([
      { type: 'callout', tone: 'tip', markdown: '## A heading in the callout' },
      { type: 'markdown', markdown: '````md\n```js\nx\n```\n## Review: not a step\n````' },
    ]);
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
    [
      'an empty js runnable block',
      '## Learn: A\n\nIntro.\n\n```js runnable\n```\n',
      /Line 5: this js runnable block is empty\./,
    ],
    [
      'a blank js example block',
      '## Learn: A\n\nIntro.\n\n```js example\n  \n\n```\n',
      /Line 5: this js example block is empty\./,
    ],
    [
      'an empty callout',
      '## Learn: A\n\nIntro.\n\n````callout tip\n\n````\n',
      /Line 5: this callout is empty\./,
    ],
  ])('reports %s', (_label, md, pattern) => {
    expect(parseLessonMarkdown(md).errors.join('\n')).toMatch(pattern);
  });
});
