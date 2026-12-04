import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'docs', 'supabase'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Arquitetura: o SDK do Supabase só pode ser usado na camada de adaptadores.
      // Componentes, hooks e features dependem apenas de data/contracts.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@supabase/supabase-js',
              message:
                'Use os contratos de src/data/contracts. Apenas src/data/supabase pode importar o SDK do Supabase.',
            },
          ],
          patterns: [
            {
              group: ['@/data/supabase', '@/data/supabase/*'],
              message:
                'Dependa de src/data/contracts. Somente o bootstrap (src/main.tsx) instancia os adaptadores Supabase.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/data/supabase/**/*.ts', 'src/main.tsx'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Scripts de operação (CLI, Node): usam a Admin API com a secret key.
    files: ['scripts/**/*.ts', 'tests/scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['vite.config.ts', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
);
