import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../mocks/node';
import {
  api,
  apiFetch,
  newTraceparent,
  restoreSession,
  setLanguageProvider,
  unwrap,
} from '../src/lib/api/client';
import { currentBackend, defaultBackend, isAllowedBackendUrl, setBackend } from '../src/lib/backend';
import { lazyValidator, specSchema, toFieldErrors } from '../src/lib/forms';
import { initialLocale, lookup, translate } from '../src/i18n';
import { prefs } from '../src/lib/prefs';
import { errorCode, NetworkError, ProblemError, toProblem } from '../src/lib/problems';
import { session } from '../src/stores/session';
import { applyTheme, initialTheme } from '../src/lib/theme';
import { offsetMinutes, timeZones, utcToZonedLocal, zonedLocalToUtc } from '../src/lib/time';
import { BookingCreate, EventCreate, LoginRequest } from '../src/lib/validators.gen';

const pair = (n: number) => ({
  accessToken: `a${n}`,
  refreshToken: `r${n}`,
  tokenType: 'Bearer' as const,
  expiresIn: 900 as const,
  user: { id: 'u', email: 'x@example.test', displayName: 'X', locale: 'en' as const },
});

describe('backend URL policy (card §8)', () => {
  it.each([
    ['http://localhost:20980', true],
    ['http://127.0.0.1:8080/api', true],
    ['https://api.example.test', true],
    ['http://api.example.test', false],
    ['https://user:pw@api.example.test', false],
    ['javascript:alert(1)', false],
    ['not a url', false],
  ])('%s → %s', (url, ok) => expect(isAllowedBackendUrl(url)).toBe(ok));

  it('defaults to the mock backend and remembers a choice', () => {
    expect(defaultBackend()).toBe('mock');
    expect(currentBackend()).toBe('mock');
    setBackend('proxy');
    expect(currentBackend()).toBe('proxy');
  });
});

describe('problems', () => {
  it('reads a problem+json code', async () => {
    const res = new Response(
      JSON.stringify({
        type: 't',
        title: 'Full',
        status: 409,
        code: 'event-full',
        detail: 'd',
        errors: [{ field: 'x' }],
      }),
      { status: 409 },
    );
    const p = await toProblem(res);
    expect(p).toBeInstanceOf(ProblemError);
    expect([p.code, p.status, p.message]).toEqual(['event-full', 409, 'd']);
    expect(errorCode(p)).toBe('event-full');
  });
  it.each([
    [404, 'not-found'],
    [403, 'forbidden'],
    [401, 'unauthorized'],
    [503, 'internal-error'],
    [418, 'generic'],
  ])('falls back from status %i to %s', async (status, code) => {
    expect((await toProblem(new Response('nope', { status }))).code).toBe(code);
  });
  it('classifies other errors', () => {
    expect(errorCode(new NetworkError('x'))).toBe('network');
    expect(errorCode(new Error('x'))).toBe('generic');
  });
});

describe('session', () => {
  it('keeps tokens in sessionStorage, never localStorage', () => {
    session.set(pair(1));
    expect(session.accessToken).toBe('a1');
    expect(sessionStorage.getItem('aforo.refresh')).toBe('r1');
    expect(JSON.stringify(localStorage)).not.toContain('r1');
    expect(session.signedIn).toBe(true);
    session.clear();
    expect(session.signedIn).toBe(false);
  });
  it('survives a reload without rotating while the access token is valid', async () => {
    session.set(pair(7));
    expect(JSON.parse(sessionStorage.getItem('aforo.access') ?? '{}').token).toBe('a7');
    sessionStorage.setItem('aforo.access', JSON.stringify({ token: 'old', exp: Date.now() - 1 }));
    session.clear();
    sessionStorage.setItem('aforo.access', 'not json');
    expect(session.accessToken).toBeNull();
  });
  it('rotates once for concurrent callers', async () => {
    session.set(pair(1));
    const doRefresh = vi.fn(async () => pair(2));
    const [a, b] = await Promise.all([session.refresh(doRefresh), session.refresh(doRefresh)]);
    expect([a, b]).toEqual([true, true]);
    expect(doRefresh).toHaveBeenCalledTimes(1);
    expect(session.accessToken).toBe('a2');
  });
  it('ends the session when the refresh is refused', async () => {
    session.set(pair(1));
    expect(await session.refresh(async () => null)).toBe(false);
    expect(session.signedIn).toBe(false);
    expect(await session.refresh(async () => pair(3))).toBe(false);
  });
  it('notifies subscribers', () => {
    const l = vi.fn();
    const off = session.subscribe(l);
    session.set(pair(1));
    off();
    session.clear();
    expect(l).toHaveBeenCalledTimes(1);
  });
});

describe('api client', () => {
  it('adds tracing, language and auth headers', async () => {
    let seen: Headers | null = null;
    server.use(
      http.get('*/api/v1/me', ({ request }) => {
        seen = request.headers;
        return HttpResponse.json({});
      }),
    );
    setLanguageProvider(() => 'es');
    session.set(pair(1));
    await apiFetch(new Request('/api/v1/me'));
    const h = seen as unknown as Headers;
    expect(h.get('Accept-Language')).toBe('es');
    expect(h.get('Authorization')).toBe('Bearer a1');
    expect(h.get('traceparent')).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    expect(h.get('X-Request-Id')).toBeTruthy();
    expect(newTraceparent()).not.toBe(newTraceparent());
    setLanguageProvider(() => 'en');
  });
  it('refreshes once on 401 and replays', async () => {
    let calls = 0;
    server.use(
      http.get('*/api/v1/me', ({ request }) => {
        calls++;
        return request.headers.get('Authorization') === 'Bearer a2'
          ? HttpResponse.json({ ok: true })
          : new HttpResponse(null, { status: 401 });
      }),
      http.post('*/api/v1/auth/refresh', () => HttpResponse.json(pair(2))),
    );
    session.set(pair(1));
    const res = await apiFetch(new Request('/api/v1/me'));
    expect(res.status).toBe(200);
    expect(calls).toBe(2);
  });
  it('returns the 401 when the refresh fails', async () => {
    server.use(
      http.get('*/api/v1/me', () => new HttpResponse(null, { status: 401 })),
      http.post('*/api/v1/auth/refresh', () => new HttpResponse(null, { status: 401 })),
    );
    session.set(pair(1));
    expect((await apiFetch(new Request('/api/v1/me'))).status).toBe(401);
    expect(session.signedIn).toBe(false);
  });
  it('types network failures', async () => {
    server.use(http.get('*/api/v1/me', () => HttpResponse.error()));
    await expect(apiFetch(new Request('/api/v1/me'))).rejects.toBeInstanceOf(NetworkError);
  });
  it('restores a session from the refresh token', async () => {
    expect(await restoreSession()).toBe(false);
    server.use(http.post('*/api/v1/auth/refresh', () => HttpResponse.json(pair(5))));
    sessionStorage.setItem('aforo.refresh', 'r4');
    expect(await restoreSession()).toBe(true);
    expect(await restoreSession()).toBe(true);
  });
  it('unwrap throws the problem', async () => {
    await expect(unwrap(api.GET('/api/v1/me'))).rejects.toMatchObject({ code: 'unauthorized' });
  });
});

describe('time zones', () => {
  it('converts venue-local time both ways across DST', () => {
    expect(zonedLocalToUtc('2027-03-20T18:00', 'America/Toronto')).toBe('2027-03-20T22:00:00Z');
    expect(zonedLocalToUtc('2027-01-20T18:00', 'America/Toronto')).toBe('2027-01-20T23:00:00Z');
    expect(utcToZonedLocal('2027-03-20T22:00:00Z', 'America/Toronto')).toBe('2027-03-20T18:00');
    expect(zonedLocalToUtc('bad', 'UTC')).toBe('');
    expect(offsetMinutes('America/Lima', new Date('2027-03-01T12:00:00Z'))).toBe(-300);
    expect(timeZones()).toContain('UTC');
  });
});

describe('spec validators and forms', () => {
  it('accepts and rejects like the API', () => {
    expect(LoginRequest({ email: 'a@b.co', password: 'x' })).toBe(true);
    expect(BookingCreate({ seats: 7 })).toBe(false);
    expect(EventCreate({})).toBe(false);
  });
  it('maps Ajv errors to one i18n key per field', () => {
    BookingCreate({ seats: 0 });
    expect(toFieldErrors(BookingCreate.errors ?? [])).toEqual({ seats: 'problem.validation-failed' });
    LoginRequest({ password: '' });
    expect(toFieldErrors(LoginRequest.errors ?? [])).toMatchObject({ email: 'app.required' });
  });
  it('schema reports errors under form names, after the body transform', async () => {
    const schema = specSchema(
      lazyValidator(async () => BookingCreate),
      (v: { n: string }) => ({ seats: Number(v.n) }),
      {
        seats: 'n',
      },
    );
    expect(await schema.parse({ n: '0' })).toEqual({
      errors: [{ path: 'n', errors: ['problem.validation-failed'] }],
    });
    expect(await schema.parse({ n: '2' })).toEqual({ value: { n: '2' }, errors: [] });
    expect((await specSchema(LoginRequest, (v: object) => v).parse({})).errors).toContainEqual({
      path: 'email',
      errors: ['app.required'],
    });
  });
});

describe('i18n, prefs and theme', () => {
  it('translates with fallback and placeholders', () => {
    expect(translate('es', 'nav.agenda')).toBe(lookup('es', 'nav.agenda'));
    expect(translate('en', 'agenda.seatsLeft', { count: 3 })).toContain('3');
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
  });
  it('picks the saved or browser language', () => {
    prefs.set('lang', 'es');
    expect(initialLocale()).toBe('es');
    prefs.set('lang', null);
    expect(['en', 'es']).toContain(initialLocale());
  });
  it('applies and remembers the theme', () => {
    prefs.set('theme', 'dark');
    expect(initialTheme()).toBe('dark');
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('cross-tab refresh', () => {
  it('adopts a pair rotated by another tab instead of rotating again', async () => {
    session.set(pair(1));
    const other = new BroadcastChannel('aforo-session');
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- BroadcastChannel
    other.postMessage({ old: 'r1', pair: pair(9) });
    await vi.waitFor(() => expect(session.refreshToken).toBe('r9'));
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- BroadcastChannel
    other.postMessage({ old: 'not-mine', pair: pair(10) });
    await new Promise((r) => setTimeout(r, 20));
    expect(session.refreshToken).toBe('r9');
    other.close();
  });
});

describe('seeded QA defects (R7)', () => {
  it('are off without a QA build and parse only B11–B20', async () => {
    const { parseQaBugs, qaBug } = await import('../src/lib/qaBugs');
    expect(qaBug('B11')).toBe(false); // this build has no VITE_QA_BUGS
    expect(parseQaBugs(undefined, 'B11', null).size).toBe(0);
    expect([...parseQaBugs('B11, b15,B03,B21', null, null)]).toEqual(['B11', 'B15']);
    expect([...parseQaBugs('url', 'B20', null)]).toEqual(['B20']);
    expect([...parseQaBugs('url', null, 'B12')]).toEqual(['B12']);
    expect(parseQaBugs('url', null, null).size).toBe(0);
  });
});
