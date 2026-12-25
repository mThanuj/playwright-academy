import type { StdoutCase } from '@academy/shared';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function differenceHint(expected: string, actual: string): string {
  if (expected.toLowerCase() === actual.toLowerCase()) return ' Check capital letters.';
  if (expected.replace(/\s+/g, '') === actual.replace(/\s+/g, '')) return ' Check the spaces.';
  return '';
}

export function checkStdoutCase(c: StdoutCase, lines: string[]) {
  const norm = (s: string) => (c.ignoreCase ? s.toLowerCase() : s);
  const expected = c.expectedLines.join('\n');
  const actual = lines.join('\n');
  const result = (met: boolean, message: string) => ({ met, message, expected, actual });

  if (lines.length === 0 && c.expectedLines.length > 0) {
    return result(
      false,
      "Your program didn't print anything. Use console.log(...) to print a line.",
    );
  }

  if (c.match === 'includes-lines') {
    let from = 0;
    for (const want of c.expectedLines) {
      const found = lines.findIndex((line, i) => i >= from && norm(line) === norm(want));
      if (found === -1)
        return result(
          false,
          `Expected to see the line \`${want}\` (in this order), but it was not printed.`,
        );
      from = found + 1;
    }
    return result(true, 'All expected lines were printed.');
  }

  for (let i = 0; i < c.expectedLines.length; i++) {
    const want = c.expectedLines[i]!;
    const got = lines[i];
    if (got === undefined) {
      return result(
        false,
        `Your program printed ${plural(lines.length, 'line')}, but ${c.expectedLines.length} were expected. The first missing line is: \`${want}\`.`,
      );
    }
    if (norm(got) !== norm(want)) {
      return result(
        false,
        `Line ${i + 1} is different. Expected \`${want}\` but your program printed \`${got}\`.${differenceHint(want, got)}`,
      );
    }
  }
  if (lines.length > c.expectedLines.length) {
    return result(
      false,
      `Your program printed extra lines after the expected output, starting with \`${lines[c.expectedLines.length]}\`.`,
    );
  }
  return result(true, 'The output matches exactly.');
}
