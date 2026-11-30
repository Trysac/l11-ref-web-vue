import { setupWorker } from 'msw/browser';
import { restoreDb, resetDb, snapshot } from './db';
import { handlers } from './handlers';

/** Per-tab demo state: a reload or a deep link keeps the session and what the visitor changed. */
const KEY = 'aforo.mock.state';

/** Starts the demo backend in the browser; API paths only, everything else passes through. */
export async function startMockWorker(): Promise<void> {
  try {
    restoreDb(sessionStorage.getItem(KEY));
  } catch {
    resetDb();
  }
  const worker = setupWorker(...handlers);
  worker.events.on('response:mocked', ({ request }) => {
    if (request.method === 'GET' || request.method === 'HEAD') return;
    try {
      sessionStorage.setItem(KEY, snapshot());
    } catch {
      /* storage full or disabled: the demo still works, it just resets on reload */
    }
  });
  await worker.start({
    serviceWorker: { url: '/mockServiceWorker.js' },
    onUnhandledFrame: 'bypass',
    quiet: true,
  });
}
