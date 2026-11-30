import js from '@eslint/js';
import globals from 'globals';
import vue from 'eslint-plugin-vue';
import vueA11y from 'eslint-plugin-vuejs-accessibility';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting';

export default defineConfigWithVueTs(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      '.aforo-e2e/**',
      'test-results/**',
      'playwright-report/**',
      'public/mockServiceWorker.js',
      'src/lib/validators.gen.*',
      'src/lib/api/schema.d.ts',
      'spec/**',
      'evidence/**',
      'results/**',
    ],
  },
  js.configs.recommended,
  vue.configs['flat/recommended'],
  vueA11y.configs['flat/recommended'],
  vueTsConfigs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      'vue/no-v-html': 'error',
      'vue/multi-word-component-names': 'off',
      // A wrapping <label> or for/id is enough; requiring both rejects valid markup.
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] } }],
      // FormField renders the <label for> and passes the id to its slot control.
      'vuejs-accessibility/form-control-has-label': ['error', { labelComponents: ['FormField'] }],
      'no-restricted-syntax': [
        'error',
        { selector: "CallExpression[callee.name='eval']", message: 'eval is banned (strict CSP).' },
        {
          selector: "NewExpression[callee.name='Function']",
          message: 'new Function is banned (strict CSP).',
        },
      ],
    },
  },
  {
    // ADR-0002: Pinia holds only session and preferences; features read server state via TanStack Query.
    files: ['src/features/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pinia', message: 'Pinia is only for the session and preferences stores (ADR-0002).' },
          ],
        },
      ],
    },
  },
  // Prettier owns formatting; drop the stylistic rules that fight it.
  skipFormatting,
);
