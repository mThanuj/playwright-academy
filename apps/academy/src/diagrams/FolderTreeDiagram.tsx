import { useRef, useState, type KeyboardEvent } from 'react';
import { HOME, practiceTree } from '../fixtures/practice-fs.ts';
import type { FsNode } from '../widgets/terminal-sim/engine.ts';

interface Entry {
  path: string;
  name: string;
  node: FsNode;
  children: Entry[];
}

function build(node: FsNode, path: string, name: string): Entry {
  const children =
    node.type === 'dir'
      ? Object.entries(node.children)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([childName, child]) => build(child, `${path}/${childName}`, childName))
      : [];
  return { path, name, node, children };
}

function findHome(tree: FsNode): FsNode {
  let node: FsNode = tree;
  for (const part of HOME.split('/').filter(Boolean)) {
    if (node.type !== 'dir' || !node.children[part]) throw new Error(`Missing ${HOME}`);
    node = node.children[part];
  }
  return node;
}

const ROOT = build(findHome(practiceTree), HOME, HOME);
const isDir = (e: Entry) => e.node.type === 'dir';

function allDirs(e: Entry): string[] {
  return [...(isDir(e) ? [e.path] : []), ...e.children.flatMap(allDirs)];
}

function parentOf(path: string): string {
  return path.slice(0, path.lastIndexOf('/'));
}

function visible(e: Entry, expanded: ReadonlySet<string>): Entry[] {
  return [e, ...(expanded.has(e.path) ? e.children.flatMap((c) => visible(c, expanded)) : [])];
}

export function FolderTreeDiagram() {
  // Every folder starts open, so the whole path down to the tests folder is visible.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(allDirs(ROOT)));
  const [active, setActive] = useState(ROOT.path);
  const treeRef = useRef<HTMLUListElement>(null);

  const toggle = (path: string, open?: boolean) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(path)) next.add(path);
      else next.delete(path);
      return next;
    });

  const focusPath = (path: string) => {
    setActive(path);
    treeRef.current?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`)?.focus();
  };

  function onKeyDown(e: KeyboardEvent<HTMLLIElement>, entry: Entry) {
    if (e.target !== e.currentTarget) return;
    const items = visible(ROOT, expanded);
    const index = items.findIndex((i) => i.path === entry.path);
    const open = expanded.has(entry.path);
    let handled = true;
    switch (e.key) {
      case 'ArrowDown':
        focusPath(items[Math.min(index + 1, items.length - 1)]?.path ?? entry.path);
        break;
      case 'ArrowUp':
        focusPath(items[Math.max(index - 1, 0)]?.path ?? entry.path);
        break;
      case 'ArrowRight':
        if (isDir(entry) && !open) toggle(entry.path, true);
        else if (isDir(entry) && entry.children[0]) focusPath(entry.children[0].path);
        break;
      case 'ArrowLeft':
        if (isDir(entry) && open) toggle(entry.path, false);
        else if (entry.path !== ROOT.path) focusPath(parentOf(entry.path));
        break;
      case 'Enter':
      case ' ':
        if (isDir(entry)) toggle(entry.path);
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  }

  function renderEntry(entry: Entry) {
    const dir = isDir(entry);
    const open = expanded.has(entry.path);
    const selected = entry.path === active;
    return (
      <li
        key={entry.path}
        role="treeitem"
        data-path={entry.path}
        aria-expanded={dir ? open : undefined}
        aria-selected={selected}
        tabIndex={selected ? 0 : -1}
        onKeyDown={(e) => onKeyDown(e, entry)}
        onFocus={(e) => {
          if (e.target === e.currentTarget) setActive(entry.path);
        }}
      >
        <div
          onClick={() => {
            setActive(entry.path);
            if (dir) toggle(entry.path);
          }}
          className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 font-mono text-sm ${
            selected ? 'bg-accent-soft font-semibold text-accent' : 'text-ink hover:bg-sunken'
          }`}
        >
          <span aria-hidden="true" className="w-4 text-center text-muted">
            {dir ? (open ? '▾' : '▸') : '·'}
          </span>
          <span>{dir ? `${entry.name}/` : entry.name}</span>
        </div>
        {dir && open ? (
          <ul role="group" className="ml-4 border-l border-line pl-2">
            {entry.children.map(renderEntry)}
          </ul>
        ) : null}
      </li>
    );
  }

  const relative = active === ROOT.path ? '.' : active.slice(ROOT.path.length + 1);
  return (
    <figure className="rounded-lg border border-line bg-raised p-4">
      <ul role="tree" aria-label="Practice folders" ref={treeRef}>
        {renderEntry(ROOT)}
      </ul>
      <div aria-live="polite" className="mt-4 space-y-1 border-t border-line pt-3">
        <p className="font-mono text-sm text-ink">Selected: {active}</p>
        <p className="font-mono text-sm text-muted">
          From {HOME}: {relative}
        </p>
      </div>
      <figcaption className="note mt-3">Click a file or folder to see its path.</figcaption>
    </figure>
  );
}
