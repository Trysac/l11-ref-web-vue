import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  define: { __APP_VERSION__: JSON.stringify('test') },
  // Same runtime-only vue-i18n build as vite.config.ts, so tests cover the shipped message compiler.
  resolve: { alias: { 'vue-i18n': 'vue-i18n/dist/vue-i18n.runtime.esm-bundler.js' } },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['src/**/*.test.ts', 'mocks/**/*.test.ts', 'tests/**/*.test.ts', 'scripts/**/*.test.mjs'],
    maxWorkers: 2,
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,vue}', 'mocks/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        'src/main.ts',
        'src/env.d.ts',
        'src/lib/api/schema.d.ts',
        'src/lib/validators.gen.*',
        'mocks/browser.ts',
      ],
      // Protocol: ≥80 % overall, ≥90 % for lib and composables.
      thresholds: {
        statements: 80,
        lines: 80,
        branches: 70,
        functions: 75,
        'src/lib/**': { statements: 90, lines: 90 },
        'src/composables/**': { statements: 90, lines: 90 },
      },
    },
  },
});
