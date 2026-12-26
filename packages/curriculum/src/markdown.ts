import {
  DIAGRAM_NAMES,
  WIDGET_NAMES,
  type Block,
  type DiagramName,
  type LessonStep,
  type StepKind,
  type WidgetName,
} from '@academy/shared';

const KIND_LABELS: Record<string, StepKind> = {
  learn: 'learn',
  observe: 'observe',
  'guided practice': 'guided',
  challenge: 'challenge',
  review: 'review',
  apply: 'apply',
};
const LABEL_LIST = 'Learn, Observe, Guided practice, Challenge, Review, Apply';

type Draft = { kind: StepKind; title: string; blocks: Block[]; markdown: string[] };

type FenceMarker = { char: '`' | '~'; length: number; info: string };
type OpenFence = FenceMarker & {
  startLine: number;
  body: string[];
  academy: boolean;
  /** Same-character code blocks opened inside an academy block (each one is already an error). */
  nested: number;
};

/** A CommonMark fence opener: 3+ backticks or tildes; a backtick fence's info string has no backticks. */
function parseFenceOpener(line: string): FenceMarker | undefined {
  const m = line.match(/^(`{3,}|~{3,})(.*)$/);
  if (!m) return undefined;
  const marker = m[1]!;
  const info = m[2]!.trim();
  const char = marker[0] === '~' ? '~' : '`';
  if (char === '`' && info.includes('`')) return undefined;
  return { char, length: marker.length, info };
}

/** A fence closes on the same character, at least as long as the opener, with no info string. */
function closesFence(line: string, fence: FenceMarker): boolean {
  const m = line.match(/^(`{3,}|~{3,})\s*$/);
  return !!m && m[1]![0] === fence.char && m[1]!.length >= fence.length;
}

const COUNT_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
];
const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);

function blockName(info: string): string {
  const [word, arg] = info.split(/\s+/);
  if (word === 'callout') return 'callout';
  if (word === 'js') return `js ${arg} block`;
  return `${word} block`;
}

function nestedFenceError(lineNo: number, outer: OpenFence, innerLength: number): string {
  const name = blockName(outer.info);
  const article = /^[aeiou]/.test(name) ? 'an' : 'a';
  const marks = outer.char === '`' ? 'backticks' : 'tildes';
  const need = innerLength + 1;
  const problem =
    innerLength === outer.length
      ? `this code block is inside ${article} ${name} that also uses ${countWord(outer.length)} ${marks}`
      : `this code block uses ${countWord(innerLength)} ${marks}, more than the ${countWord(outer.length)} of the ${name} around it`;
  return (
    `Line ${lineNo}: ${problem}. Open the ${name} with ${countWord(need)} ${marks} ` +
    `(${outer.char.repeat(need)}${outer.info}) and close it with ${countWord(need)}.`
  );
}

export function parseLessonMarkdown(source: string): { steps: LessonStep[]; errors: string[] } {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const errors: string[] = [];
  const steps: Draft[] = [];
  let current: Draft | undefined;
  let fence: OpenFence | undefined;

  const flushMarkdown = () => {
    if (!current) return;
    const text = current.markdown.join('\n').trim();
    if (text) current.blocks.push({ type: 'markdown', markdown: text });
    current.markdown = [];
  };

  const academyBlock = (info: string, body: string, line: number): Block | undefined => {
    const [word, arg] = info.split(/\s+/);
    if (word === 'js' && (arg === 'runnable' || arg === 'example')) {
      if (!body.trim()) {
        errors.push(`Line ${line}: this js ${arg} block is empty.`);
        return undefined;
      }
      return { type: 'example', language: 'js', code: body, runnable: arg === 'runnable' };
    }
    if (word === 'callout') {
      if (arg !== 'tip' && arg !== 'warning' && arg !== 'note') {
        errors.push(`Line ${line}: callout tone must be tip, warning or note.`);
        return undefined;
      }
      if (!body.trim()) {
        errors.push(`Line ${line}: this callout is empty.`);
        return undefined;
      }
      return { type: 'callout', tone: arg, markdown: body.trim() };
    }
    const name = body.trim();
    if (word === 'diagram') {
      if (!(DIAGRAM_NAMES as readonly string[]).includes(name)) {
        errors.push(`Line ${line}: unknown diagram "${name}". Known: ${DIAGRAM_NAMES.join(', ')}.`);
        return undefined;
      }
      return { type: 'diagram', name: name as DiagramName };
    }
    if (word === 'widget') {
      if (!(WIDGET_NAMES as readonly string[]).includes(name)) {
        errors.push(`Line ${line}: unknown widget "${name}". Known: ${WIDGET_NAMES.join(', ')}.`);
        return undefined;
      }
      return { type: 'widget', name: name as WidgetName };
    }
    if (word === 'exercise') {
      if (!name) {
        errors.push(`Line ${line}: exercise block needs an exercise id on its own line.`);
        return undefined;
      }
      return { type: 'exercise', exerciseId: name };
    }
    return undefined;
  };

  const isAcademyInfo = (info: string) => {
    const [word, arg] = info.split(/\s+/);
    return (
      (word === 'js' && (arg === 'runnable' || arg === 'example')) ||
      ['callout', 'diagram', 'widget', 'exercise'].includes(word ?? '')
    );
  };

  lines.forEach((line, index) => {
    const lineNo = index + 1;
    // Inside a fence every line is content: "## " and "# " lines are never headings there.
    if (fence) {
      if (closesFence(line, fence) && fence.nested > 0) {
        // Closes a nested code block that was already reported; keep going so later steps parse.
        fence.nested--;
        fence.body.push(line);
      } else if (closesFence(line, fence)) {
        if (fence.academy) {
          const block = academyBlock(fence.info, fence.body.join('\n'), fence.startLine);
          if (block && current) current.blocks.push(block);
        } else {
          current?.markdown.push(line);
        }
        fence = undefined;
      } else if (fence.academy) {
        // A same-character opener at least as long as ours would be closed by our own closer,
        // ending this block early, so the author must lengthen the outer fence.
        const inner = parseFenceOpener(line);
        if (inner && inner.info && inner.char === fence.char && inner.length >= fence.length) {
          errors.push(nestedFenceError(lineNo, fence, inner.length));
          fence.nested++;
        }
        fence.body.push(line);
      } else {
        current?.markdown.push(line);
      }
      return;
    }
    const opener = parseFenceOpener(line);
    if (opener) {
      const academy = isAcademyInfo(opener.info);
      fence = { ...opener, startLine: lineNo, body: [], academy, nested: 0 };
      if (!current)
        errors.push(`Line ${lineNo}: content must start with a "## Learn: ..." step heading.`);
      if (academy) flushMarkdown();
      else current?.markdown.push(line);
      return;
    }
    const heading = line.match(/^## (.+)$/);
    if (heading) {
      flushMarkdown();
      const text = heading[1]!.trim();
      const colon = text.indexOf(':');
      const label = colon === -1 ? '' : text.slice(0, colon).trim().toLowerCase();
      const title = colon === -1 ? '' : text.slice(colon + 1).trim();
      const kind = KIND_LABELS[label];
      if (!kind || !title) {
        errors.push(
          `Line ${lineNo}: step heading "## ${text}" must start with one of: ${LABEL_LIST}, followed by a colon and a title.`,
        );
        current = undefined;
        return;
      }
      current = { kind, title, blocks: [], markdown: [] };
      steps.push(current);
      return;
    }
    if (/^# /.test(line)) {
      errors.push(
        `Line ${lineNo}: do not use "# " headings; the lesson title comes from module.ts. Use "### " inside a step.`,
      );
      return;
    }
    if (!current) {
      if (line.trim())
        errors.push(`Line ${lineNo}: content must start with a "## Learn: ..." step heading.`);
      return;
    }
    current.markdown.push(line);
  });

  if (fence) errors.push(`Line ${fence.startLine}: this code fence is never closed.`);
  flushMarkdown();
  for (const step of steps)
    if (step.blocks.length === 0) errors.push(`Step "${step.title}" is empty.`);

  return { steps: steps.map(({ kind, title, blocks }) => ({ kind, title, blocks })), errors };
}
