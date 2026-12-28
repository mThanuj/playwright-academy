import type { ReactNode } from 'react';

export interface TextPart {
  /** True for the text between a pair of backticks. */
  code: boolean;
  text: string;
}

// One backtick, one or more characters that are not backticks, one backtick.
const CODE_SPAN = /`([^`]+)`/g;

/** Splits `text` into plain parts and code-span parts. A backtick with no partner stays plain. */
export function splitCodeSpans(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(CODE_SPAN)) {
    if (match.index > from) parts.push({ code: false, text: text.slice(from, match.index) });
    parts.push({ code: true, text: match[1]! });
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push({ code: false, text: text.slice(from) });
  return parts;
}

/**
 * Shows feedback text that is written with `code spans` (the server and the lessons wrap exact
 * text, commands and file names in backticks). Only code spans are understood; everything else
 * is a plain text node. Some of these strings contain what the learner's own program printed,
 * so this never reads HTML, links, images or any other Markdown. React escapes the text.
 * Renders a fragment, so it can sit inside a paragraph, a heading or a list item.
 */
export function FeedbackText(props: { children: string }): ReactNode {
  return splitCodeSpans(props.children).map((part, i) =>
    part.code ? (
      <code
        key={i}
        className="rounded border border-line bg-sunken px-1 font-mono text-[0.9em] text-ink"
      >
        {part.text}
      </code>
    ) : (
      part.text
    ),
  );
}
