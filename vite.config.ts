import vue from '@vitejs/plugin-vue';
import { defineConfig, type ProxyOptions } from 'vite';
import pkg from './package.json' with { type: 'json' };
import { isAllowedBackendUrl } from './src/lib/backend-url';

// The Aforo API does not enable CORS (spec §security), so in "proxy" mode the browser talks to
// this origin and the dev/preview server forwards API paths to AFORO_API_URL.
const apiTarget = process.env.AFORO_API_URL ?? 'http://127.0.0.1:21180';
// Card §8: only http://localhost / 127.0.0.1 or https:// targets.
if (!isAllowedBackendUrl(apiTarget))
  throw new Error(`AFORO_API_URL must be http://localhost, http://127.0.0.1 or https:// (got ${apiTarget})`);
const proxy: Record<string, ProxyOptions> = Object.fromEntries(
  ['/api', '/.well-known', '/healthz', '/readyz'].map((p) => [p, { target: apiTarget, changeOrigin: true }]),
);

export default defineConfig({
  base: '/',
  plugins: [vue()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Every component is <script setup> or a render function: Vue's Options API and devtools hooks
    // are compiled out of the initial chunk (ADR-0009).
    __VUE_OPTIONS_API__: 'false',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    // Composition API only, no devtools hooks: lets the bundler drop vue-i18n's legacy API.
    __VUE_I18N_FULL_INSTALL__: 'false',
    __VUE_I18N_LEGACY_API__: 'false',
    __INTLIFY_PROD_DEVTOOLS__: 'false',
  },
  resolve: {
    // src/i18n supplies its own CSP-safe message compiler, so the runtime-only build is enough.
    alias: { 'vue-i18n': 'vue-i18n/dist/vue-i18n.runtime.esm-bundler.js' },
  },
  server: { host: '127.0.0.1', port: 21100, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: Number(process.env.WEB_PORT ?? 21173), strictPort: true, proxy },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Vue, the router and the query core in one long-lived vendor chunk.
        manualChunks: (id) =>
          /node_modules[\\/](@vue|vue|vue-router|pinia|@tanstack[\\/](vue-query|query-core))[\\/]/.test(id)
            ? 'vendor'
            : undefined,
      },
    },
  },
});
