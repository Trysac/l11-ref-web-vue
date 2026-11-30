// Pure (no browser APIs) so vite.config.ts can use it to validate AFORO_API_URL.
/**
 * Card §8: only http://localhost:* / http://127.0.0.1:* or https:// URLs are acceptable API
 * targets (used to validate AFORO_API_URL-like values shown in settings and docs).
 */
export function isAllowedBackendUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
}
