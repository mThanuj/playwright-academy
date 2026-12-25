# Task 8: Lesson workspace UI

**Goal:** `/lessons/:lessonId`: step-by-step lesson reader with Markdown blocks, runnable
examples, the folder-tree diagram, the terminal simulator, quiz exercises, and Monaco-based code
exercises (run, submit, reset, autosave, progressive hints, guarded solution reveal,
requirement-level results), plus progress and time tracking.

**Files (all under `apps/academy/src/`):**

- Modify: `pages/lesson/routes.tsx` (export `lessonRoutes = [{ path: 'lessons/:lessonId', element: <LessonPage /> }]`)
- Create: `pages/lesson/{LessonPage.tsx,StepNav.tsx,BlockRenderer.tsx,useLessonHeartbeat.ts}`
- Create: `components/exercise/{ExerciseBlock.tsx,CodeExercise.tsx,QuizExercise.tsx,QuestionField.tsx,RunOutput.tsx,ResultPanel.tsx,HintsPanel.tsx,SolutionPanel.tsx}`
- Create: `components/editor/{CodeEditor.tsx,monaco-setup.ts}`
- Create: `components/blocks/{Callout.tsx,ExampleBlock.tsx}`
- Create: `diagrams/{index.ts,FolderTreeDiagram.tsx}`, `widgets/{index.ts,terminal-sim/engine.ts,terminal-sim/TerminalSim.tsx}`
- Create: `fixtures/practice-fs.ts` (the fixed simulated filesystem, shared by diagram and terminal)
- Test: `apps/academy/test/terminal-engine.test.ts`

**Interfaces:**

- Consumes: Task 5 `api`, `useApi`, `ApiError`, `Markdown`, `PageHeader`, `StatusBadge`,
  `LoadingState`, `ErrorState`, theme helpers; shared `LessonResponse`, `Block`, `PublicExercise`,
  `PublicQuestion`, `ExerciseResponse`, `EvaluationResult`, `RunResponse`, `QuizAnswer`, `DIAGRAM_NAMES`, `WIDGET_NAMES`.
- Produces (reused by Task 11, keep these exports stable):
  ```ts
  export function CodeEditor(props: {
    value: string;
    onChange: (v: string) => void;
    label: string;
    height?: number;
    onRunShortcut?: () => void;
    readOnly?: boolean;
  }): JSX.Element;
  export function RunOutput(props: { run: RunResponse }): JSX.Element;
  export function ResultPanel(props: {
    result: EvaluationResult;
    submissionId?: string;
  }): JSX.Element;
  export function QuestionField(props: {
    question: PublicQuestion;
    value: string[];
    onChange: (v: string[]) => void;
    disabled?: boolean;
  }): JSX.Element;
  export const diagrams: Record<DiagramName, React.ComponentType>;
  export const widgets: Record<WidgetName, React.ComponentType>;
  // widgets/terminal-sim/engine.ts
  export interface TerminalState {
    cwd: string;
    tree: FsNode;
  }
  export type FsNode = { type: 'dir'; children: Record<string, FsNode> } | { type: 'file' };
  export function createTerminal(): TerminalState; // cwd /home/learner, fixed tree
  export function runCommand(
    state: TerminalState,
    input: string,
  ): { state: TerminalState; output: string[]; clear?: boolean };
  ```

---

- [ ] **Step 1: Terminal engine (TDD)**

`apps/academy/test/terminal-engine.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createTerminal, runCommand } from '../src/widgets/terminal-sim/engine.ts';

const run = (cmds: string[]) => {
  let state = createTerminal();
  const outputs: string[][] = [];
  for (const c of cmds) {
    const r = runCommand(state, c);
    state = r.state;
    outputs.push(r.output);
  }
  return { state, outputs };
};

describe('terminal engine', () => {
  it('starts in the home folder', () => {
    expect(run(['pwd']).outputs[0]).toEqual(['/home/learner']);
  });
  it('lists folders with a trailing slash, sorted', () => {
    expect(run(['ls']).outputs[0]).toEqual(['Documents/', 'projects/']);
    expect(run(['ls projects/playwright-practice']).outputs[0]).toEqual(['package.json', 'tests/']);
  });
  it('changes folders with relative, nested, .., ., ~ and absolute paths', () => {
    expect(run(['cd projects', 'cd playwright-practice', 'cd ..', 'pwd']).outputs[3]).toEqual([
      '/home/learner/projects',
    ]);
    expect(run(['cd projects/playwright-practice/tests', 'cd ../..', 'pwd']).outputs[2]).toEqual([
      '/home/learner/projects',
    ]);
    expect(run(['cd /home/learner/Documents', 'cd .', 'pwd']).outputs[2]).toEqual([
      '/home/learner/Documents',
    ]);
    expect(run(['cd projects', 'cd ~', 'pwd']).outputs[2]).toEqual(['/home/learner']);
    expect(run(['cd projects', 'cd', 'pwd']).outputs[2]).toEqual(['/home/learner']);
    expect(run(['cd ..', 'cd ..', 'cd ..', 'pwd']).outputs[3]).toEqual(['/']);
  });
  it('explains missing folders, files, and case mistakes', () => {
    expect(run(['cd nope']).outputs[0]).toEqual(['cd: no such file or directory: nope']);
    expect(run(['cd Documents/notes.txt']).outputs[0]).toEqual([
      'cd: not a directory: Documents/notes.txt',
    ]);
    expect(run(['cd documents']).outputs[0]).toEqual([
      'cd: no such file or directory: documents',
      'Tip: capital letters matter. Did you mean "Documents"?',
    ]);
  });
  it('creates folders and refuses duplicates', () => {
    const r = run(['mkdir reports', 'ls', 'mkdir reports', 'mkdir']);
    expect(r.outputs[1]).toEqual(['Documents/', 'projects/', 'reports/']);
    expect(r.outputs[2]).toEqual(['mkdir: reports: File exists']);
    expect(r.outputs[3]).toEqual(['mkdir: missing folder name. Example: mkdir reports']);
  });
  it('does not mutate the previous state', () => {
    const s0 = createTerminal();
    runCommand(s0, 'mkdir x');
    expect(runCommand(s0, 'ls').output).toEqual(['Documents/', 'projects/']);
  });
  it('supports clear, help, empty input and unknown commands', () => {
    expect(runCommand(createTerminal(), 'clear').clear).toBe(true);
    expect(runCommand(createTerminal(), 'help').output.join('\n')).toMatch(
      /pwd.*ls.*cd.*mkdir.*clear/s,
    );
    expect(runCommand(createTerminal(), '   ').output).toEqual([]);
    expect(runCommand(createTerminal(), 'rm -rf /').output).toEqual([
      'command not found: rm. Type help to see the commands this practice terminal knows.',
    ]);
  });
});
```

`apps/academy/src/fixtures/practice-fs.ts`:

```ts
import type { FsNode } from '../widgets/terminal-sim/engine.ts';

export const HOME = '/home/learner';
export const practiceTree: FsNode = {
  type: 'dir',
  children: {
    home: {
      type: 'dir',
      children: {
        learner: {
          type: 'dir',
          children: {
            Documents: { type: 'dir', children: { 'notes.txt': { type: 'file' } } },
            projects: {
              type: 'dir',
              children: {
                'playwright-practice': {
                  type: 'dir',
                  children: {
                    'package.json': { type: 'file' },
                    tests: { type: 'dir', children: { 'login.spec.js': { type: 'file' } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};
```

`apps/academy/src/widgets/terminal-sim/engine.ts`:

```ts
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
```

Run: `npx vitest run --project academy` → terminal tests PASS (write test first, see it fail, then add engine).

- [ ] **Step 2: Monaco setup (local bundle, no CDN)**

`components/editor/monaco-setup.ts`:

```ts
import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker.js?worker';

self.MonacoEnvironment = {
  getWorker(_id: string, label: string) {
    return label === 'typescript' || label === 'javascript' ? new TsWorker() : new EditorWorker();
  },
};
loader.config({ monaco });
export { monaco };
```

If TypeScript complains about the `?worker` imports, add `/// <reference types="vite/client" />`
(already in tsconfig `types`); if `self.MonacoEnvironment` is untyped, declare it in a
`src/monaco-env.d.ts`: `declare global { interface Window { MonacoEnvironment?: unknown } }` (or
use the type exported by monaco-editor if present).

`CodeEditor.tsx`: lazily imports `./monaco-setup.ts` and `@monaco-editor/react` (`React.lazy` +
`Suspense` with a "Loading editor…" status). Options: `language: 'javascript'`, theme `vs-dark`
when `<html>` has `dark` else `vs` (listen for `academy-theme-change`), `minimap: { enabled: false }`,
`fontSize: 14`, `automaticLayout: true`, `scrollBeyondLastLine: false`, `tabSize: 2`,
`autoClosingBrackets: 'never'`, `autoClosingQuotes: 'never'` (beginners must learn to close their own
brackets and quotes; also keeps typing predictable), `acceptSuggestionOnEnter: 'off'`,
`ariaLabel: props.label`. `onRunShortcut` bound to Ctrl/Cmd+Enter via `editor.addCommand`.
Below the editor, a small muted note: "Tip: in the editor, Tab inserts spaces. Press Ctrl+M
(Windows/Linux) or Ctrl+Shift+M (macOS) to make Tab move focus instead."
If Monaco fails to load (error boundary), fall back to a labelled `<textarea>` with the same value
and a notice "The code editor could not load, so a simple text box is shown instead."

- [ ] **Step 3: Lesson page**

`LessonPage` (`api.lesson(lessonId)`):

- `PageHeader` title = lesson title, description = module title + "About N min" + `StatusBadge`.
- Objectives list ("In this lesson you will…").
- If `unmetPrerequisites.length`: a `callout note`-styled banner "Recommended first: {titles as links
  to /curriculum#id}. You can still continue." (never blocks).
- Current step from `?step=` search param (1-based in the URL, 0-based internally); default
  `progress.lastStepIndex`. Changing step updates the URL (push), scrolls to the step heading, moves
  focus to it, and calls `api.updateLessonProgress(id, { status: 'in-progress', lastStepIndex })`.
- `StepNav`: `<nav aria-label="Lesson steps">` ordered list; each item a button with text
  "{n}. {Kind label}: {title}" (kind labels: Learn, Observe, Guided practice, Challenge, Review,
  Apply), `aria-current="step"` on the current one. On ≥1024px it is a left column; below, a
  `<details>` "Steps (n of N)".
- Step content: `<h2>` "{Kind label}: {title}" then `BlockRenderer` for each block:
  `markdown` → `Markdown`; `callout` → `Callout` (role="note", tone styles + icon + visually-hidden
  tone label "Tip:", "Warning:", "Note:"); `example` → `ExampleBlock` (read-only code with line
  numbers; if `runnable`, a "Run example" button → `api.run(code)` → `RunOutput`); `diagram` →
  `diagrams[name]`; `widget` → `widgets[name]`; `exercise` → `ExerciseBlock`.
- Footer: "Previous step"/"Next step" buttons; on the last step, a primary button
  "Mark lesson complete" → `updateLessonProgress({ status: 'completed' })`, then show "Lesson complete"
  and a link "Next lesson: {title}" (`nextLessonId`) or "Back to the curriculum".
- `useLessonHeartbeat(lessonId)`: every 30 s while `document.visibilityState === 'visible'` and
  `document.hasFocus()`, send `{ timeSpentDeltaSec: 30 }`; on unmount send the elapsed visible
  seconds since the last beat (only if ≥ 5, capped at 60). Failures are ignored silently.

- [ ] **Step 4: Exercises**

`ExerciseBlock` loads `api.exercise(id)` and renders `CodeExercise` or `QuizExercise` inside a
`<section aria-labelledby>` card titled "Exercise: {title}" with difficulty ("Difficulty 1 of 5"),
`StatusBadge` from `state.status`, the prompt (`Markdown`), and "What will be checked" =
`acceptanceCriteria` list.

`CodeExercise`:

- The editor's `label` is exactly `Code for {exercise.title}` (e2e tests locate it by this accessible name).
- Editor value = `state.draftCode ?? exercise.starterCode`. Autosave: debounce 1 s → `api.saveDraft`;
  show "Saved" / "Saving…" in a polite live region.
- Buttons (in this order): **Run** (`api.run(code)` → `RunOutput`; Ctrl/Cmd+Enter), **Submit**
  (`api.submit(id, { kind: 'code', code })` → `ResultPanel` + updated state), **Reset**
  (confirm dialog "Replace your code with the starter code? Your current code will be lost." →
  editor = starter, save draft), **Show hint** (label "Show hint {n+1} of {hintCount}", disabled with
  label "All hints shown" when exhausted; `api.nextHint`), **Show solution** (enabled iff
  `state.solution.available`; otherwise a muted line with `state.solution.reason`).
- Buttons are disabled while their request is in flight and show "Running…"/"Checking…".
- `HintsPanel`: revealed hints as an ordered list ("Hint 1", "Hint 2"…) rendered with `Markdown`.
- `SolutionPanel`: if `requiresConfirmation`, a dialog (`<dialog>` with focus trap via `showModal()`)
  "See the solution?" with the reason text and buttons "Try once more" / "Show solution"; on confirm
  `api.solution(id, true)`. Shows reference code (read-only `CodeEditor`), then "Why this works",
  "Other ways to solve it", "Common mistakes" (Markdown).
- `RunOutput`: heading "Output"; each log line in a monospace block, stderr lines styled as errors
  with a visually-hidden "error output:" prefix; "(output was cut off)" when truncated; then each
  error as message + explanation (+ "on line N"); "Your program finished without printing anything."
  when there are no logs and no errors.

`QuizExercise`:

- Renders `questions` with `QuestionField` and a **Check answers** button (`api.submit(id, { kind: 'quiz', answers })`
  where each answer carries the question's `variantIndex`). Each fieldset has
  `data-question-id` and `data-variant-index` attributes (Task 12 uses them).
- Option labels render the option text with inline Markdown (code spans allowed), so each radio/checkbox's accessible name is the text without Markdown syntax.
- `QuestionField`: `<fieldset>` + `<legend>` with "Question N" + prompt (Markdown); code (if any) in
  a `<pre>`; `single` → radio group; `multi` → checkboxes with "Choose all that apply."; `fill-in` →
  text input labelled "Your answer"; `predict-output` → `<textarea>` labelled "What will be printed?
  Put each line on its own line." (monospace).
- After checking: `ResultPanel`, and a **Try again** button that reloads the exercise (new variants).

`ResultPanel` (`role="region"` labelled "Results"; focus moves to its heading when it appears):

- Status heading: passed → "Passed: {percent}%"; failed → "Not yet: {percent}%"; error → "Something
  went wrong while checking".
- Requirements list: icon + visually-hidden "Met"/"Not met"/"Not checked", `text`, `message`; if
  `expected`/`actual` and not met: two labelled `<pre>` blocks "Expected" / "Your output" side by side
  (stacked on narrow screens).
- Errors (message + explanation + line), logs (collapsible `<details>` "Program output"),
  limitations ("What this check does not cover"), recommendations (links as on the Dashboard),
  and when `submissionId` is set a link "View the full report" → `/results/{submissionId}`.

- [ ] **Step 5: Diagram and widget**

- `FolderTreeDiagram`: renders `practiceTree` from `/home/learner` as a nested `role="tree"`
  (`role="treeitem"`, `aria-expanded` on folders, arrow-key navigation: Up/Down move, Right
  expands/enters, Left collapses/goes to parent, Enter/Space toggles). Folders start expanded to the
  `tests` folder. Below it: "Selected: {absolute path}" (live region) and "From /home/learner:
  {relative path}". Caption: "Click a file or folder to see its path."
- `TerminalSim`: dark terminal-styled panel (`role="region"` aria-label "Practice terminal");
  scrollback (`role="log"`, `aria-live="polite"`), prompt `learner@academy:{cwd with ~} $`, a
  labelled input ("Type a command"), Enter runs `runCommand`, ↑/↓ cycle history, **Reset** button
  restores `createTerminal()`. Starts with the line "Practice terminal. Nothing here touches your
  real computer. Type help to begin."
- `diagrams/index.ts`: `export const diagrams: Record<DiagramName, ComponentType> = { 'folder-tree': FolderTreeDiagram };`
  `widgets/index.ts`: `export const widgets: Record<WidgetName, ComponentType> = { 'terminal-sim': TerminalSim };`
  (The `Record<DiagramName, …>` type makes a missing component a compile error.)

- [ ] **Step 6: Verify**

Run: `npx vitest run --project academy && npm run typecheck -w @academy/academy && npm run build && npx eslint apps/academy && npx prettier --write apps/academy`
Expected: PASS / clean; build output includes the editor and ts workers as separate chunks.

- [ ] **Step 7: Commit on your branch**: `git add -A && git commit -m "Add lesson workspace with exercises, editor, diagram and terminal simulator"`.
