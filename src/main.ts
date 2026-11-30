import { createApp } from 'vue';
import '../spec/tokens.css';
import './styles/app.css';
import App from './App.vue';
import { appPlugins } from './app';
import { currentBackend } from './lib/backend';
import { applyTheme, initialTheme } from './lib/theme';
import { makeRouter } from './router';

applyTheme(initialTheme());

async function boot() {
  // Demo mode: the MSW worker answers /api in the browser; it must be ready before the first call.
  if (currentBackend() === 'mock') await (await import('../mocks/browser')).startMockWorker();
  const app = createApp(App);
  for (const p of appPlugins(makeRouter())) {
    if (Array.isArray(p)) app.use(...(p as [never, ...never[]]));
    else app.use(p);
  }
  app.mount('#app');
}

void boot();
