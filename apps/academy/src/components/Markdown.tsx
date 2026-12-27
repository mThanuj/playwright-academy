import type { ComponentPropsWithoutRef } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * How many levels lower content headings render. Lesson steps and exercise text use 1 (`##`
 * becomes h3, under the step's h2); a page whose content sits directly under its h1, such as a
 * reference page, uses 0 (`##` stays h2).
 */
export type HeadingOffset = 0 | 1;

/** The rendered level for a Markdown heading of `depth` (1-6): never h1, which the page owns. */
export function headingLevel(depth: number, offset: HeadingOffset): 2 | 3 | 4 | 5 | 6 {
  return Math.min(Math.max(depth + offset, 2), 6) as 2 | 3 | 4 | 5 | 6;
}

type HeadingProps = ComponentPropsWithoutRef<'h2'>;

// Each override drops react-markdown's `node` prop, which React would otherwise write to the DOM.
function componentsFor(offset: HeadingOffset): Components {
  const heading = (depth: number) => {
    const Tag = `h${headingLevel(depth, offset)}` as 'h2';
    return ({ node: _node, ...p }: HeadingProps & { node?: unknown }) => <Tag {...p} />;
  };
  return {
    h1: heading(1),
    h2: heading(2),
    h3: heading(3),
    h4: heading(4),
    h5: heading(5),
    h6: heading(6),
    a: ({ href, children, node: _node, ...rest }) => {
      const external = typeof href === 'string' && href.startsWith('http');
      return external ? (
        <a {...rest} href={href} target="_blank" rel="noreferrer">
          {children}
          <span className="sr-only-text"> (opens in a new tab)</span>
        </a>
      ) : (
        <a {...rest} href={href}>
          {children}
        </a>
      );
    },
  };
}

const componentsByOffset: Record<HeadingOffset, Components> = {
  0: componentsFor(0),
  1: componentsFor(1),
};

// Minimal shape of the Markdown syntax tree; enough to give each heading a slugified id.
interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
  data?: { hProperties?: Record<string, unknown> };
}

function textOf(node: MdNode): string {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value ?? '';
  return (node.children ?? []).map(textOf).join('');
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Gives every heading an id (the slugified text; repeats get -2, -3, ...) so it can be linked. */
function remarkHeadingIds() {
  return (tree: MdNode) => {
    const seen = new Map<string, number>();
    const visit = (node: MdNode) => {
      if (node.type === 'heading') {
        const base = slugify(textOf(node)) || 'section';
        const count = (seen.get(base) ?? 0) + 1;
        seen.set(base, count);
        node.data = {
          ...node.data,
          hProperties: { ...node.data?.hProperties, id: count === 1 ? base : `${base}-${count}` },
        };
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}

const plugins = [remarkGfm];
const pluginsWithHeadingIds = [remarkGfm, remarkHeadingIds];

export function Markdown(props: {
  children: string;
  className?: string;
  headingIds?: boolean;
  headingOffset?: HeadingOffset;
}) {
  return (
    <div className={`prose-academy${props.className ? ` ${props.className}` : ''}`}>
      <ReactMarkdown
        remarkPlugins={props.headingIds ? pluginsWithHeadingIds : plugins}
        components={componentsByOffset[props.headingOffset ?? 1]}
      >
        {props.children}
      </ReactMarkdown>
    </div>
  );
}
