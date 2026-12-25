import { HOME, practiceTree } from '../../fixtures/practice-fs.ts';

export type FsNode = { type: 'dir'; children: Record<string, FsNode> } | { type: 'file' };
export interface TerminalState {
  cwd: string;
  tree: FsNode;
}

export function createTerminal(): TerminalState {
  return { cwd: HOME, tree: structuredClone(practiceTree) };
}

function resolvePath(cwd: string, target: string): string {
  const start = target.startsWith('/')
    ? []
    : target === '~' || target.startsWith('~/')
      ? HOME.split('/').filter(Boolean)
      : cwd.split('/').filter(Boolean);
  const rest = target.replace(/^~\/?/, '').split('/').filter(Boolean);
  const parts = [...start];
  for (const p of rest) {
    if (p === '.') continue;
    if (p === '..') parts.pop();
    else parts.push(p);
  }
  return '/' + parts.join('/');
}

function lookup(tree: FsNode, path: string): FsNode | undefined {
  let node: FsNode | undefined = tree;
  for (const p of path.split('/').filter(Boolean)) {
    if (!node || node.type !== 'dir') return undefined;
    node = node.children[p];
  }
  return node;
}

function caseTip(tree: FsNode, cwd: string, target: string): string[] {
  const parent = lookup(tree, resolvePath(cwd, target.split('/').slice(0, -1).join('/') || '.'));
  const name = target.split('/').filter(Boolean).at(-1) ?? '';
  if (parent?.type !== 'dir') return [];
  const match = Object.keys(parent.children).find(
    (k) => k.toLowerCase() === name.toLowerCase() && k !== name,
  );
  return match ? [`Tip: capital letters matter. Did you mean "${match}"?`] : [];
}

const HELP = [
  'Commands this practice terminal knows:',
  '  pwd          print the folder you are in',
  '  ls [path]    list files and folders',
  '  cd <path>    change folder (.. goes up, ~ goes home)',
  '  mkdir <name> create a folder',
  '  clear        clear the screen',
];

export function runCommand(
  state: TerminalState,
  input: string,
): { state: TerminalState; output: string[]; clear?: boolean } {
  const [cmd, ...args] = input.trim().split(/\s+/).filter(Boolean);
  if (!cmd) return { state, output: [] };
  const arg = args[0];
  switch (cmd) {
    case 'pwd':
      return { state, output: [state.cwd] };
    case 'help':
      return { state, output: HELP };
    case 'clear':
      return { state, output: [], clear: true };
    case 'ls': {
      const path = resolvePath(state.cwd, arg ?? '.');
      const node = lookup(state.tree, path);
      if (!node)
        return {
          state,
          output: [
            `ls: no such file or directory: ${arg}`,
            ...caseTip(state.tree, state.cwd, arg ?? ''),
          ],
        };
      if (node.type === 'file') return { state, output: [arg ?? path] };
      return {
        state,
        output: Object.entries(node.children)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([name, n]) => (n.type === 'dir' ? `${name}/` : name)),
      };
    }
    case 'cd': {
      const path = resolvePath(state.cwd, arg ?? '~');
      const node = lookup(state.tree, path);
      if (!node)
        return {
          state,
          output: [
            `cd: no such file or directory: ${arg}`,
            ...caseTip(state.tree, state.cwd, arg ?? ''),
          ],
        };
      if (node.type === 'file') return { state, output: [`cd: not a directory: ${arg}`] };
      return { state: { ...state, cwd: path }, output: [] };
    }
    case 'mkdir': {
      if (!arg) return { state, output: ['mkdir: missing folder name. Example: mkdir reports'] };
      const tree = structuredClone(state.tree);
      const parent = lookup(
        tree,
        resolvePath(state.cwd, arg.split('/').slice(0, -1).join('/') || '.'),
      );
      const name = arg.split('/').filter(Boolean).at(-1)!;
      if (!parent || parent.type !== 'dir')
        return { state, output: [`mkdir: no such file or directory: ${arg}`] };
      if (parent.children[name]) return { state, output: [`mkdir: ${arg}: File exists`] };
      parent.children[name] = { type: 'dir', children: {} };
      return { state: { ...state, tree }, output: [] };
    }
    default:
      return {
        state,
        output: [
          `command not found: ${cmd}. Type help to see the commands this practice terminal knows.`,
        ],
      };
  }
}
