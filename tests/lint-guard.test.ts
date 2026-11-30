// ADR-0002 / R14: features cannot import Pinia. R13: templates cannot use v-html.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();
const rules = async (code: string, filePath: string) =>
  (await eslint.lintText(code, { filePath }))[0]!.messages.map((m) => m.ruleId);
const store = "import { defineStore } from 'pinia';\n\nexport const s = defineStore;\n";

describe('lint guards', () => {
  it('rejects pinia in src/features only', async () => {
    expect(await rules(store, 'src/features/x.ts')).toContain('no-restricted-imports');
    expect(await rules(store, 'src/stores/x.ts')).not.toContain('no-restricted-imports');
  }, 30_000);

  it('rejects v-html', async () => {
    const sfc =
      '<script setup lang="ts">\nconst h = \'x\';\n</script>\n\n<template>\n  <div v-html="h" />\n</template>\n';
    expect(await rules(sfc, 'src/components/X.vue')).toContain('vue/no-v-html');
  }, 30_000);
});
