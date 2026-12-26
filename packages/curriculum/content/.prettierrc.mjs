// Code blocks in lesson and reference Markdown must stay exactly as written: learners copy them,
// and some deliberately show mistakes (a missing quote) or styles the root config would rewrite
// (double quotes, no semicolon). So this folder turns off formatting of code embedded in Markdown.
// Every other option comes from the root Prettier config.
import root from '../../../.prettierrc.json' with { type: 'json' };

export default {
  ...root,
  overrides: [{ files: '*.md', options: { embeddedLanguageFormatting: 'off' } }],
};
