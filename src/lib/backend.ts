// Which backend the client talks to (L09 §2):
//  - "mock": MSW in the browser serves the seed (default on the public demo).
//  - "proxy": same-origin /api, forwarded by the dev/preview server to AFORO_API_URL. The Aforo API
//    does not enable CORS, so a direct cross-origin URL cannot work from the browser (ADR-0005).
import { prefs } from './prefs';

export type BackendMode = 'mock' | 'proxy';

export function defaultBackend(): BackendMode {
  return import.meta.env.VITE_AFORO_BACKEND === 'proxy' ? 'proxy' : 'mock';
}

export function currentBackend(): BackendMode {
  const saved = prefs.get('backend');
  return saved === 'mock' || saved === 'proxy' ? saved : defaultBackend();
}

export function setBackend(mode: BackendMode): void {
  prefs.set('backend', mode);
}

export { isAllowedBackendUrl } from './backend-url';
