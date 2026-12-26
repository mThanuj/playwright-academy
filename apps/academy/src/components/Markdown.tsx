import type { ComponentPropsWithoutRef } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Headings in content render one level lower so the page <h1> stays unique. Each override
// drops react-markdown's `node` prop, which React would otherwise write to the DOM.
const components: Components = {
  h1: ({ node: _node, ...p }) => <h2 {...(p as ComponentPropsWithoutRef<'h2'>)} />,
  h2: ({ node: _node, ...p }) => <h3 {...(p as ComponentPropsWithoutRef<'h3'>)} />,
  h3: ({ node: _node, ...p }) => <h4 {...(p as ComponentPropsWithoutRef<'h4'>)} />,
  h4: ({ node: _node, ...p }) => <h5 {...(p as ComponentPropsWithoutRef<'h5'>)} />,
  h5: ({ node: _node, ...p }) => <h6 {...(p as ComponentPropsWithoutRef<'h6'>)} />,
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

export function Markdown(props: { children: string; className?: string; headingIds?: boolean }) {
  return (
    <div className={`prose-academy${props.className ? ` ${props.className}` : ''}`}>
      <ReactMarkdown
        remarkPlugins={props.headingIds ? pluginsWithHeadingIds : plugins}
        components={components}
      >
        {props.children}
      </ReactMarkdown>
    </div>
  );
}
