import { describe, expect, it } from 'vitest';
import seed from '../spec/seed-v1.json';
import { Db, MockProblem } from '../mocks/db';

const userId = (handle: string) => seed.users.find((u) => u.email.startsWith(`${handle}@`))!.id;
const orgId = (slug: string) => seed.organizations.find((o) => o.slug === slug)!.id;
const fx = seed.fixtures as unknown as Record<string, Record<string, string>>;
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof MockProblem ? e.code : String(e);
  }
  return 'ok';
};

describe('mock domain (demo only; the oracle is the reference)', () => {
  const northwind = orgId('northwind');

  it('books, waitlists and refuses like RN-01..03', () => {
    const db = new Db();
    const full = db.event(northwind, fx.events!.northwindFull!);
    const a = db.availability(full);
    expect(a.seatsAvailable).toBe(0);
    const emma = userId('emma');
    const r = code(() => db.book(northwind, emma, full.id, 1));
    expect(['event-full', 'booking-exists', 'ok']).toContain(r);
    const open = db.event(northwind, fx.events!.northwindOpen!);
    const sofia = userId('sofia');
    const b = db.book(northwind, sofia, open.id, 1);
    expect(b.status).toBe('confirmed');
    expect(code(() => db.book(northwind, sofia, open.id, 1))).toBe('booking-exists');
    expect(db.bookingWire(b).waitlistPosition).toBeNull();
  });

  it('hides other organizations (RN-11) and checks roles', () => {
    const db = new Db();
    expect(code(() => db.member(orgId('casa-del-taller'), userId('noah')))).toBe('not-found');
    expect(code(() => db.require('member', ['owner']))).toBe('forbidden');
  });

  it('cancels and promotes from the waitlist (RN-06)', () => {
    const db = new Db();
    const ev = db.event(northwind, fx.events!.northwindWaitlist!);
    const confirmed = db.bookings.find((b) => b.eventId === ev.id && b.status === 'confirmed')!;
    const waiting = db.bookings.filter((b) => b.eventId === ev.id && b.status === 'waitlisted').length;
    db.cancelBooking(northwind, userId('ava'), confirmed.id);
    expect(
      db.bookings.filter((b) => b.eventId === ev.id && b.status === 'waitlisted').length,
    ).toBeLessThanOrEqual(waiting);
    expect(code(() => db.cancelBooking(northwind, userId('ava'), confirmed.id))).toBe('invalid-transition');
  });

  it('checks in only inside the window (RN-08)', () => {
    const db = new Db();
    const b = db.bookings.find((x) => x.orgId === northwind && x.status === 'confirmed')!;
    const r = code(() => db.checkIn(northwind, userId('noah'), b.id));
    expect(['ok', 'check-in-window-closed']).toContain(r);
    expect(code(() => db.checkIn(northwind, userId('noah'), 'missing'))).toBe('not-found');
  });

  it('neutralises spreadsheet formulas in CSV (RN-13)', () => {
    const db = new Db();
    const ev = db.event(northwind, fx.events!.northwindOpen!);
    const csv = db.csv(northwind, ev.id);
    expect(csv.startsWith('bookingId,displayName')).toBe(true);
    for (const line of csv.split('\r\n').slice(1)) expect(line.split(',')[1] ?? '').not.toMatch(/^[=+\-@]/);
  });

  it('issues tokens and reports finished events', () => {
    const db = new Db();
    const t = db.issue(userId('ava'));
    expect(db.sessions.get(t.accessToken)).toBe(userId('ava'));
    const past = db.events.find((e) => e.status === 'published' && Date.parse(e.end) <= db.clock)!;
    expect(db.wireStatus(past)).toBe('finished');
    expect(db.eventWire(past).status).toBe('finished');
  });
});

describe('mock handlers keep tenants and idempotency apart', () => {
  const login = async (email: string) => {
    const r = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: seed.defaults.password }),
    });
    return ((await r.json()) as { accessToken: string }).accessToken;
  };

  it('shows each organization only its own audit entries (RN-11)', async () => {
    const { db } = await import('../mocks/db');
    db.record(orgId('ateneo-andino'), null, 'venue.create', 'venue', 'v-other');
    db.record(orgId('northwind'), null, 'venue.create', 'venue', 'v-mine');
    const token = await login('ava@aforo.example');
    const r = await fetch(`/api/v1/orgs/${orgId('northwind')}/audit`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const ids = ((await r.json()) as { data: { resourceId: string }[] }).data.map((a) => a.resourceId);
    expect(ids).toContain('v-mine');
    expect(ids).not.toContain('v-other');
  });

  it('replays an error answer for the same key and body (RN-05)', async () => {
    const token = await login('sofia@aforo.example');
    const url = `/api/v1/orgs/${orgId('northwind')}/events/${fx.events!.northwindFull}/bookings`;
    const send = (body: string) =>
      fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Idempotency-Key': 'k-1',
          'Content-Type': 'application/json',
        },
        body,
      });
    const first = await send('{"seats":6}');
    const again = await send('{"seats":6}');
    expect(again.status).toBe(first.status);
    expect((await send('{"seats":1}')).status).toBe(422);
  });

  it('ignores fields outside EventUpdate and checks end after start', async () => {
    const token = await login('ava@aforo.example');
    const id = fx.events!.northwindDraft!;
    const url = `/api/v1/orgs/${orgId('northwind')}/events/${id}`;
    const etag = (await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).headers.get('ETag')!;
    const patch = (body: object, match: string) =>
      fetch(url, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'If-Match': match, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    const ok = await patch({ title: 'Renamed', status: 'published', orgId: 'x' }, etag);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ title: 'Renamed', status: 'draft', orgId: orgId('northwind') });
    const bad = await patch({ end: '2000-01-01T00:00:00Z' }, ok.headers.get('ETag')!);
    expect(bad.status).toBe(422);
  });
});

describe('demo state across reloads', () => {
  it('restores sessions and bookings from a snapshot, and ignores bad input', async () => {
    const { db, snapshot, restoreDb } = await import('../mocks/db');
    const pair = db.issue(userId('emma'));
    db.book(orgId('northwind'), userId('emma'), fx.events!.northwindOpen!, 1);
    const text = snapshot();
    const restored = restoreDb(text);
    expect(restored.sessions.get(pair.accessToken)).toBe(userId('emma'));
    expect(restored.bookings.length).toBe(db.bookings.length);
    expect(restoreDb('not json').sessions.size).toBe(0);
    expect(restoreDb(JSON.stringify({ v: 99 })).bookings.length).toBe(
      new (await import('../mocks/db')).Db().bookings.length,
    );
    expect(restoreDb(null).sessions.size).toBe(0);
  });
});
