// The per-tab token mirror (ADR-0003): the only module that writes tokens to web storage, and only
// to sessionStorage. The Pinia session store keeps the tokens in memory and calls this mirror so a
// reload or a deep link in the same tab can resume the session; a new tab or window starts signed
// out. localStorage, IndexedDB and cookies are never used for tokens (scripts/check-security.mjs).
const REFRESH_KEY = 'aforo.refresh';
const ACCESS_KEY = 'aforo.access';

export interface Mirror {
  refreshToken: string | null;
  accessToken: string | null;
  /** Epoch ms after which the mirrored access token must not be reused. */
  accessExp: number;
}

function storage(): Storage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

/** Reads the mirror; a corrupt or expired access entry is ignored (a refresh replaces it). */
export function readMirror(): Mirror {
  const s = storage();
  const refreshToken = s?.getItem(REFRESH_KEY) ?? null;
  try {
    const saved = JSON.parse(s?.getItem(ACCESS_KEY) ?? 'null') as { token: string; exp: number } | null;
    if (saved && typeof saved.token === 'string' && saved.exp > Date.now())
      return { refreshToken, accessToken: saved.token, accessExp: saved.exp };
  } catch {
    /* corrupt entry */
  }
  return { refreshToken, accessToken: null, accessExp: 0 };
}

export function writeMirror(refreshToken: string, accessToken: string, accessExp: number): void {
  const s = storage();
  s?.setItem(REFRESH_KEY, refreshToken);
  s?.setItem(ACCESS_KEY, JSON.stringify({ token: accessToken, exp: accessExp }));
}

export function clearMirror(): void {
  const s = storage();
  s?.removeItem(REFRESH_KEY);
  s?.removeItem(ACCESS_KEY);
}
