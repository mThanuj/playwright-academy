import type { ComponentPropsWithoutRef } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Headings in content render one level lower so the page <h1> stays unique.
const components: Components = {
  h1: (p) => <h2 {...(p as ComponentPropsWithoutRef<'h2'>)} />,
  h2: (p) => <h3 {...(p as ComponentPropsWithoutRef<'h3'>)} />,
  h3: (p) => <h4 {...(p as ComponentPropsWithoutRef<'h4'>)} />,
  h4: (p) => <h5 {...(p as ComponentPropsWithoutRef<'h5'>)} />,
  h5: (p) => <h6 {...(p as ComponentPropsWithoutRef<'h6'>)} />,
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

export function Markdown(props: { children: string; className?: string }) {
  return (
    <div className={`prose-academy${props.className ? ` ${props.className}` : ''}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {props.children}
      </ReactMarkdown>
    </div>
  );
}
