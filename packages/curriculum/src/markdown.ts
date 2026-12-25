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

export function parseLessonMarkdown(source: string): { steps: LessonStep[]; errors: string[] } {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const errors: string[] = [];
  const steps: Draft[] = [];
  let current: Draft | undefined;
  let fence: { info: string; startLine: number; body: string[]; academy: boolean } | undefined;

  const flushMarkdown = () => {
    if (!current) return;
    const text = current.markdown.join('\n').trim();
    if (text) current.blocks.push({ type: 'markdown', markdown: text });
    current.markdown = [];
  };

  const academyBlock = (info: string, body: string, line: number): Block | undefined => {
    const [word, arg] = info.split(/\s+/);
    if (word === 'js' && (arg === 'runnable' || arg === 'example')) {
      return { type: 'example', language: 'js', code: body, runnable: arg === 'runnable' };
    }
    if (word === 'callout') {
      if (arg !== 'tip' && arg !== 'warning' && arg !== 'note') {
        errors.push(`Line ${line}: callout tone must be tip, warning or note.`);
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
    if (fence) {
      if (/^```\s*$/.test(line)) {
        if (fence.academy) {
          const block = academyBlock(fence.info, fence.body.join('\n'), fence.startLine);
          if (block && current) current.blocks.push(block);
        } else {
          current?.markdown.push(line);
        }
        fence = undefined;
      } else if (fence.academy) {
        fence.body.push(line);
      } else {
        current?.markdown.push(line);
      }
      return;
    }
    const fenceOpen = line.match(/^```(.*)$/);
    if (fenceOpen) {
      const info = (fenceOpen[1] ?? '').trim();
      const academy = isAcademyInfo(info);
      fence = { info, startLine: lineNo, body: [], academy };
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
