import js from '@eslint/js';
import globals from 'globals';
import vue from 'eslint-plugin-vue';
import vueA11y from 'eslint-plugin-vuejs-accessibility';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';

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
);
