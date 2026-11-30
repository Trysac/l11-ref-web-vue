// Session tokens (R1, ADR-0003): held in memory in this Pinia store, mirrored per tab only through
// src/lib/session-persist.ts. Refresh is single-flight: concurrent 401s share one rotation, because
// the API revokes the whole token family when a rotated refresh token is presented twice. Across
// tabs a Web Lock serialises rotations and a BroadcastChannel hands the new pair to every tab that
// held the old refresh token, so only one tab ever rotates it.
import { defineStore } from 'pinia';
import type { components } from '../lib/api/schema';
import { clearMirror, readMirror, writeMirror } from '../lib/session-persist';
import { pinia } from './pinia';

export type TokenPair = components['schemas']['TokenPair'];
type Listener = () => void;

const SKEW_MS = 30_000;
const LOCK = 'aforo-refresh';

export const useSessionStore = defineStore('session', {
  state: () => {
    const m = readMirror();
    return { accessToken: m.accessToken, refreshToken: m.refreshToken };
  },
  getters: {
    signedIn: (s) => s.accessToken !== null || s.refreshToken !== null,
  },
  actions: {
    /** Picks up a mirror written before this store existed (same tab). */
    hydrate() {
      if (this.accessToken !== null || this.refreshToken !== null) return;
      const m = readMirror();
      this.accessToken = m.accessToken;
      this.refreshToken = m.refreshToken;
    },
    set(pair: TokenPair) {
      this.accessToken = pair.accessToken;
      this.refreshToken = pair.refreshToken;
      writeMirror(pair.refreshToken, pair.accessToken, Date.now() + pair.expiresIn * 1000 - SKEW_MS);
    },
    clear() {
      this.accessToken = null;
      this.refreshToken = null;
      clearMirror();
    },
  },
});

const store = () => useSessionStore(pinia);
const listeners = new Set<Listener>();
let inFlight: Promise<boolean> | null = null;
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('aforo-session');

/** Runs fn while holding the cross-tab refresh lock when the browser supports Web Locks. */
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? (locks.request(LOCK, fn) as Promise<T>) : fn();
}

/** Plain facade over the store for code outside components (API client, router guards). */
export const session = {
  get accessToken(): string | null {
    return store().accessToken;
  },
  get refreshToken(): string | null {
    return store().refreshToken;
  },
  get signedIn(): boolean {
    return store().signedIn;
  },
  hydrate(): void {
    store().hydrate();
  },
  set(pair: TokenPair): void {
    store().set(pair);
    listeners.forEach((l) => l());
  },
  clear(): void {
    store().clear();
    listeners.forEach((l) => l());
  },
  subscribe(l: Listener): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /**
   * Rotates the refresh token once for all concurrent callers. Resolves true when a new access
   * token is available, false when the session is over (the caller should sign the user out).
   */
  refresh(doRefresh: (refreshToken: string) => Promise<TokenPair | null>): Promise<boolean> {
    if (inFlight) return inFlight;
    const token = this.refreshToken;
    if (!token) return Promise.resolve(false);
    inFlight = withLock(async () => {
      // Another tab may have rotated our token while we waited for the lock and sent us the pair.
      const current = this.refreshToken;
      if (current !== token) return current !== null;
      const pair = await doRefresh(token);
      if (!pair) {
        this.clear();
        return false;
      }
      this.set(pair);
      channel?.postMessage({ old: token, pair });
      // Keep the lock a moment so tabs queued behind it receive the pair first.
      await new Promise((r) => setTimeout(r, 50));
      return true;
    })
      .catch(() => false) // network failure: keep the tokens, the next request can retry
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  },
};

channel?.addEventListener('message', (e: MessageEvent<{ old: string; pair: TokenPair }>) => {
  if (e.data?.old && e.data.old === session.refreshToken) session.set(e.data.pair);
});
