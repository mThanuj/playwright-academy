import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/generated/**',
      '**/test-results/**',
      '**/playwright-report/**',
      'data/**',
      '.claude/worktrees/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['apps/academy/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // Architectural boundary: UI may only import shared contracts from other workspaces.
    files: ['apps/academy/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '@academy/api*',
            '@academy/sandbox*',
            '@academy/evaluation*',
            '@academy/curriculum*',
          ],
        },
      ],
    },
  },
  {
    files: [
      'packages/shared/src/**/*.ts',
      'packages/evaluation/src/**/*.ts',
      'packages/sandbox/src/**/*.{ts,mjs}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@academy/api*', '@academy/curriculum*', '@academy/academy*'] },
      ],
    },
  },
  prettier,
);
