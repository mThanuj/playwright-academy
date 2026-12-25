import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { HOME } from '../../fixtures/practice-fs.ts';
import { createTerminal, runCommand, type TerminalState } from './engine.ts';

interface Line {
  kind: 'info' | 'input' | 'output';
  text: string;
}

const INTRO: Line[] = [
  {
    kind: 'info',
    text: 'Practice terminal. Nothing here touches your real computer. Type help to begin.',
  },
];

function promptFor(cwd: string): string {
  const shown =
    cwd === HOME ? '~' : cwd.startsWith(`${HOME}/`) ? `~${cwd.slice(HOME.length)}` : cwd;
  return `learner@academy:${shown} $`;
}

export function TerminalSim() {
  const [term, setTerm] = useState<TerminalState>(createTerminal);
  const [lines, setLines] = useState<Line[]>(INTRO);
  const [history, setHistory] = useState<string[]>([]);
  const [historyPos, setHistoryPos] = useState<number | undefined>(undefined);
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const inputId = useId();

  const scrollToEnd = () =>
    requestAnimationFrame(() => {
      if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
    });

  function submit() {
    const command = input;
    const result = runCommand(term, command);
    const echo: Line = { kind: 'input', text: `${promptFor(term.cwd)} ${command}` };
    setTerm(result.state);
    setLines((prev) => [
      ...(result.clear ? [] : [...prev, echo]),
      ...result.output.map((text): Line => ({ kind: 'output', text })),
    ]);
    if (command.trim()) setHistory((h) => [...h, command]);
    setHistoryPos(undefined);
    setInput('');
    scrollToEnd();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      const pos = historyPos === undefined ? history.length - 1 : Math.max(0, historyPos - 1);
      setHistoryPos(pos);
      setInput(history[pos] ?? '');
    } else if (e.key === 'ArrowDown' && historyPos !== undefined) {
      e.preventDefault();
      const pos = historyPos + 1;
      if (pos >= history.length) {
        setHistoryPos(undefined);
        setInput('');
      } else {
        setHistoryPos(pos);
        setInput(history[pos] ?? '');
      }
    }
  }

  function reset() {
    setTerm(createTerminal());
    setLines(INTRO);
    setHistory([]);
    setHistoryPos(undefined);
    setInput('');
    inputRef.current?.focus();
  }

  // The terminal keeps the same dark look in both themes, like a real terminal window.
  return (
    <section
      role="region"
      aria-labelledby={titleId}
      className="overflow-hidden rounded-lg border border-line bg-[#0b0e14] text-[#e6e9f0]"
    >
      <div className="flex items-center justify-between border-b border-[#2d3445] px-4 py-2">
        <span id={titleId} className="font-mono text-xs uppercase tracking-wide text-[#aab3c7]">
          Practice terminal
        </span>
        <button
          type="button"
          onClick={reset}
          className="on-dark rounded-md border border-[#3a4258] px-3 py-1 text-xs font-medium text-[#e6e9f0] hover:bg-[#1a2030]"
        >
          Reset
        </button>
      </div>
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Terminal output"
        tabIndex={0}
        className="on-dark max-h-72 min-h-32 overflow-y-auto px-4 py-3 font-mono text-sm leading-6"
      >
        {lines.map((line, i) => (
          <div
            key={i}
            className={`whitespace-pre-wrap break-words ${
              line.kind === 'input'
                ? 'text-[#9db0ff]'
                : line.kind === 'info'
                  ? 'text-[#aab3c7]'
                  : 'text-[#e6e9f0]'
            }`}
          >
            {line.text}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-[#2d3445] px-4 py-2 font-mono text-sm">
        <label htmlFor={inputId} className="sr-only-text">
          Type a command
        </label>
        <span aria-hidden="true" className="shrink-0 text-[#9db0ff]">
          {promptFor(term.cwd)}
        </span>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="on-dark min-w-0 flex-1 bg-transparent text-[#e6e9f0] caret-[#9db0ff]"
        />
      </div>
    </section>
  );
}
