// Typed API client: openapi-fetch over types generated from the spec (src/lib/api/schema.d.ts).
// One fetch wrapper adds Authorization, Accept-Language, a W3C traceparent and X-Request-Id, and
// on 401 performs a single shared refresh and replays the request once (R1).
import createClient from 'openapi-fetch';
import type { paths } from './schema';
import { NetworkError, ProblemError, rememberErrorBody, toProblem } from '../problems';
import { session, type TokenPair } from '../../stores/session';

let languageProvider: () => string = () => 'en';
export function setLanguageProvider(fn: () => string): void {
  languageProvider = fn;
}

const hex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
export const newTraceparent = () => `00-${hex(16)}-${hex(8)}-01`;

const AUTH_FREE = /\/api\/v1\/auth\/(login|register|refresh)$/;
/** Logout carries the refresh token in its body: replaying it after a rotation would revoke the old
 * token and leave the new one valid, so the AuthProvider's signOut handles its 401 itself. */
const NO_REPLAY = /\/api\/v1\/auth\/logout$/;

export async function rawRefresh(refreshToken: string): Promise<TokenPair | null> {
  const res = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept-Language': languageProvider() },
    body: JSON.stringify({ refreshToken }),
  });
  return res.ok ? ((await res.json()) as TokenPair) : null;
}

/**
 * Copies the request with the extra headers. The body is passed as text, not as the original
 * stream, so it stays a plain (inspectable, replayable) payload.
 */
async function decorate(req: Request): Promise<Request> {
  const headers = new Headers(req.headers);
  headers.set('Accept-Language', languageProvider());
  headers.set('traceparent', newTraceparent());
  if (!headers.has('X-Request-Id')) headers.set('X-Request-Id', crypto.randomUUID());
  const token = session.accessToken;
  const url = new URL(req.url, location.origin);
  // Same-origin API only: the token never goes to another host, whatever the path.
  if (token && url.origin === location.origin && !AUTH_FREE.test(url.pathname))
    headers.set('Authorization', `Bearer ${token}`);
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.text();
  return new Request(req.url, {
    method: req.method,
    headers,
    body: body || undefined,
    signal: req.signal,
    credentials: req.credentials,
  });
}

const settle = (res: Response) => (res.ok || res.status === 304 ? res : rememberErrorBody(res));

/** fetch used by every API call: auth headers, one refresh+replay on 401, network errors typed. */
export async function apiFetch(input: Request): Promise<Response> {
  const replay = input.clone();
  const sentWith = session.accessToken;
  let res: Response;
  try {
    res = await fetch(await decorate(input));
  } catch {
    throw new NetworkError('network');
  }
  const path = new URL(input.url, location.origin).pathname;
  if (res.status === 401 && !AUTH_FREE.test(path) && !NO_REPLAY.test(path) && session.refreshToken) {
    // A rotation that finished while this request was in flight already gave us a new token.
    const fresh = session.accessToken;
    const ok = (fresh !== null && fresh !== sentWith) || (await session.refresh(rawRefresh));
    if (!ok) return settle(res);
    let again: Response;
    try {
      again = await fetch(await decorate(replay));
    } catch {
      throw new NetworkError('network');
    }
    return settle(again);
  }
  return settle(res);
}

/** Restores the access token after a reload from the refresh token in the per-tab mirror. */
export async function restoreSession(): Promise<boolean> {
  session.hydrate();
  if (session.accessToken) return true;
  if (!session.refreshToken) return false;
  return session.refresh(rawRefresh);
}

export const api = createClient<paths>({ baseUrl: '', fetch: apiFetch });

/** Unwraps an openapi-fetch result: returns data or throws the API problem. */
export async function unwrap<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, response } = await p;
  if (!response.ok) throw await toProblem(response);
  return data as T;
}

export { ProblemError };
