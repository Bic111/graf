// ESLint flat config for Next.js 15
// Requires: eslint, @next/eslint-plugin-next, @typescript-eslint/parser, @typescript-eslint/eslint-plugin
import next from '@next/eslint-plugin-next';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';

export default [
  {
    ignores: [
      'node_modules/**',
      'chrome-devtools-mcp/**',
      'emulator-data/**',
      '.next/**',
      'add-employees-to-db.js',
      'check-employees.js',
      'cleanup-duplicates.js',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      '@next/next': next,
      '@typescript-eslint': tsPlugin,
    },
    rules: {
      ...next.configs['core-web-vitals'].rules,
      'no-debugger': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['src/lib/logger.ts'],
    rules: {
      'no-console': 'off',
    },
  },
];
