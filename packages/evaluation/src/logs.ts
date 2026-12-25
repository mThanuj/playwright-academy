import type { ResultLog, SandboxOutcome } from '@academy/shared';

export function toResultLogs(outcome: SandboxOutcome): ResultLog[] {
  return outcome.logs.map((log, i) => ({
    stream: log.stream,
    text: log.text,
    truncated: outcome.truncated && i === outcome.logs.length - 1,
  }));
}

/** Printed stdout as lines: multi-line logs split, line ends trimmed, trailing blank lines dropped. */
export function stdoutLines(outcome: SandboxOutcome): string[] {
  const lines = outcome.logs
    .filter((l) => l.stream === 'stdout')
    .flatMap((l) => l.text.split('\n'))
    .map((l) => l.trimEnd());
  while (lines.length > 0 && lines.at(-1) === '') lines.pop();
  return lines;
}
