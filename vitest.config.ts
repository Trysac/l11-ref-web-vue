import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  define: { __APP_VERSION__: JSON.stringify('test') },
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
      thresholds: { statements: 80, lines: 80, branches: 70, functions: 75 },
    },
  },
});
