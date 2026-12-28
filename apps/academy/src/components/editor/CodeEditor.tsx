import type { OnMount } from '@monaco-editor/react';
import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useTheme } from '../../theme/theme.ts';

// Monaco is bundled locally (no CDN) and only loaded when an editor is first shown.
const MonacoEditor = lazy(async () => {
  await import('./monaco-setup.ts');
  const mod = await import('@monaco-editor/react');
  return { default: mod.default };
});

class EditorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const loadingNote = (
  <div role="status" className="flex h-full items-center justify-center text-muted">
    Loading editor…
  </div>
);

export function CodeEditor(props: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  height?: number;
  onRunShortcut?: () => void;
  readOnly?: boolean;
}) {
  const { resolved } = useTheme();
  const height = props.height ?? 280;
  const runRef = useRef(props.onRunShortcut);
  useEffect(() => {
    runRef.current = props.onRunShortcut;
  });
  const hasRunShortcut = props.onRunShortcut !== undefined;

  const onMount: OnMount = (editor, monaco) => {
    if (!hasRunShortcut) return;
    // An action belongs to this editor only and is disposed with it. (addCommand binds the key
    // for every editor on the page, so the last editor to mount would win.)
    editor.addAction({
      id: 'academy.run-code',
      label: 'Run code',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => runRef.current?.(),
    });
  };

  const fallback = (
    <div>
      <p className="note mb-2">
        The code editor could not load, so a simple text box is shown instead.
      </p>
      <textarea
        aria-label={props.label}
        value={props.value}
        readOnly={props.readOnly}
        onChange={(e) => props.onChange(e.target.value)}
        spellCheck={false}
        style={{ height }}
        className="w-full resize-y rounded-md border border-line bg-raised p-3 font-mono text-sm text-ink"
      />
    </div>
  );

  return (
    <div>
      <EditorBoundary fallback={fallback}>
        <div style={{ height }} className="overflow-hidden rounded-md border border-line bg-raised">
          <Suspense fallback={loadingNote}>
            <MonacoEditor
              value={props.value}
              onChange={(v) => props.onChange(v ?? '')}
              language="javascript"
              theme={resolved === 'dark' ? 'vs-dark' : 'vs'}
              loading={loadingNote}
              onMount={onMount}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                automaticLayout: true,
                scrollBeyondLastLine: false,
                // Beside the instructions the editor is only about 35 characters wide. Wrapped
                // lines stay readable; a hidden horizontal scrollbar would cut them off.
                wordWrap: 'on',
                wrappingIndent: 'same',
                tabSize: 2,
                // Beginners should learn to close their own brackets and quotes.
                autoClosingBrackets: 'never',
                autoClosingQuotes: 'never',
                acceptSuggestionOnEnter: 'off',
                ariaLabel: props.label,
                readOnly: props.readOnly ?? false,
              }}
            />
          </Suspense>
        </div>
      </EditorBoundary>
      <p className="note mt-2">
        Tip: in the editor, Tab inserts spaces. Press Ctrl+M (Windows/Linux) or Ctrl+Shift+M (macOS)
        to make Tab move focus instead.
      </p>
    </div>
  );
}
