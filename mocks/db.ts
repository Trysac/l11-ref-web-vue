// In-memory Aforo for the backend-free demo (ADR-0004): the spec seed plus the booking rules the UI
// can exercise (RN-01, RN-02, RN-03, RN-05, RN-06, RN-07, RN-08, RN-09, RN-10, RN-11, RN-12, RN-13).
// It is a demo, not a conformance target: the reference behaviour is the spec's oracle.
import seedJson from '../spec/seed-v1.json';
import type { components } from '../src/lib/api/schema';

type S = components['schemas'];
export type Role = S['Role'];
interface SeedEvent {
  id: string;
  orgId: string;
  venueId: string;
  title: string;
  description: string | null;
  start: string;
  end: string;
  capacity: number;
  waitlistEnabled: boolean;
  cancellationWindowMinutes: number;
  status: 'draft' | 'published' | 'cancelled' | 'finished';
  createdAt: string;
  updatedAt: string;
}
interface Seed {
  clock: string;
  defaults: { password: string };
  organizations: S['Organization'][];
  users: (S['User'] & { email: string })[];
  memberships: { orgId: string; userId: string; role: Role; createdAt: string }[];
  venues: Omit<S['Venue'], 'version'>[];
  events: SeedEvent[];
  bookings: Omit<S['Booking'], 'waitlistPosition'>[];
  webhookSubscriptions: (Omit<S['WebhookSubscription'], 'version' | 'active'> & { secret: string })[];
}
const seed = seedJson as unknown as Seed;

export class MockProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

export interface EventRow extends SeedEvent {
  version: number;
  seq: number;
}
export interface BookingRow {
  id: string;
  orgId: string;
  eventId: string;
  userId: string;
  seats: number;
  status: S['BookingStatus'];
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  checkedInAt: string | null;
  seq: number;
}

let counter = 0;
const uuid = () => crypto.randomUUID();
const nowIso = (db: Db) => new Date(db.clock).toISOString().replace('.000Z', 'Z');

export class Db {
  clock = Date.parse(seed.clock);
  password = seed.defaults.password;
  orgs = seed.organizations.map((o) => ({ ...o }));
  users = seed.users.map((u) => ({ ...u, password: seed.defaults.password }));
  memberships = seed.memberships.map((m) => ({ ...m, version: 1 }));
  venues = seed.venues.map((v) => ({ ...v, version: 1 }));
  events: EventRow[] = seed.events.map((e, i) => ({ ...e, version: 1, seq: i }));
  bookings: BookingRow[] = seed.bookings.map((b, i) => ({
    ...b,
    cancelledAt: b.cancelledAt ?? null,
    checkedInAt: b.checkedInAt ?? null,
    seq: i,
  }));
  webhooks = seed.webhookSubscriptions.map((w) => ({ ...w, active: true, version: 1 }));
  deliveries: S['WebhookDelivery'][] = [];
  audit: S['AuditEntry'][] = [];
  auditOrg = new Map<string, string>();
  idempotency = new Map<string, { body: string; status: number; response: unknown }>();
  sessions = new Map<string, string>(); // token -> userId (access and refresh)

  now(): string {
    return nowIso(this);
  }
  role(orgId: string, userId: string): Role | undefined {
    return this.memberships.find((m) => m.orgId === orgId && m.userId === userId)?.role;
  }
  /** RN-11: anything outside the caller's organizations is "not found". */
  member(orgId: string, userId: string): Role {
    const r = this.role(orgId, userId);
    if (!r) throw new MockProblem(404, 'not-found');
    return r;
  }
  require(role: Role, allowed: Role[]): void {
    if (!allowed.includes(role)) throw new MockProblem(403, 'forbidden');
  }

  issue(userId: string) {
    counter++;
    // Random suffix: tokens survive a reload (restored state) and must never collide with new ones.
    const id = `${counter}-${crypto.randomUUID().slice(0, 8)}`;
    const accessToken = `mock-access.${userId}.${id}`;
    const refreshToken = `mock-refresh.${userId}.${id}`;
    this.sessions.set(accessToken, userId);
    this.sessions.set(refreshToken, userId);
    const u = this.users.find((x) => x.id === userId);
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer' as const,
      expiresIn: 900 as const,
      user: {
        id: userId,
        email: u?.email ?? '',
        displayName: u?.displayName ?? '',
        locale: u?.locale ?? 'en',
      },
    };
  }

  wireStatus(e: EventRow): S['EventStatus'] {
    if (e.status === 'published' && Date.parse(e.end) <= this.clock) return 'finished';
    return e.status;
  }
  taken(eventId: string) {
    const active = this.bookings.filter((b) => b.eventId === eventId);
    return {
      seats: active
        .filter((b) => b.status === 'confirmed' || b.status === 'checked_in')
        .reduce((s, b) => s + b.seats, 0),
      waitlist: active.filter((b) => b.status === 'waitlisted').reduce((s, b) => s + b.seats, 0),
    };
  }
  eventWire(e: EventRow): S['Event'] {
    const { seq: _seq, ...rest } = e;
    void _seq;
    const t = this.taken(e.id);
    return { ...rest, status: this.wireStatus(e), seatsTaken: t.seats, waitlistTaken: t.waitlist };
  }
  availability(e: EventRow): S['Availability'] {
    const t = this.taken(e.id);
    const waitlistCapacity = e.waitlistEnabled ? Math.ceil(e.capacity * 0.5) : 0;
    return {
      eventId: e.id,
      status: this.wireStatus(e),
      capacity: e.capacity,
      seatsTaken: t.seats,
      seatsAvailable: Math.max(0, e.capacity - t.seats),
      waitlistEnabled: e.waitlistEnabled,
      waitlistCapacity,
      waitlistTaken: t.waitlist,
      version: e.version,
    };
  }
  bookingWire(b: BookingRow): S['Booking'] {
    const { seq: _seq, ...rest } = b;
    void _seq;
    const queue = this.bookings
      .filter((x) => x.eventId === b.eventId && x.status === 'waitlisted')
      .sort((x, y) => x.seq - y.seq);
    const pos = queue.findIndex((x) => x.id === b.id);
    return { ...rest, waitlistPosition: b.status === 'waitlisted' ? pos + 1 : null };
  }
  event(orgId: string, eventId: string): EventRow {
    const e = this.events.find((x) => x.id === eventId && x.orgId === orgId);
    if (!e) throw new MockProblem(404, 'not-found');
    return e;
  }

  record(
    orgId: string,
    actorId: string | null,
    action: string,
    resourceType: S['AuditResourceType'],
    resourceId: string,
  ): void {
    const id = uuid();
    this.auditOrg.set(id, orgId); // RN-11: the audit log is per organization
    this.audit.push({
      id,
      at: this.now(),
      actorId,
      action,
      resourceType,
      resourceId,
      patch: [],
      traceId: crypto.randomUUID().replace(/-/g, ''),
    });
  }
  emit(orgId: string, eventType: S['WebhookEventType']): void {
    for (const w of this.webhooks.filter((x) => x.orgId === orgId && x.events.includes(eventType)))
      this.deliveries.push({
        id: uuid(),
        webhookId: w.id,
        eventType,
        payloadId: uuid(),
        status: 'succeeded',
        attempts: 1,
        responseStatus: 204,
        lastAttemptAt: this.now(),
        nextAttemptAt: null,
        createdAt: this.now(),
      });
  }

  /** RN-01, RN-02, RN-03 (waitlist cap = ceil(capacity × 0.5) seats). */
  book(orgId: string, userId: string, eventId: string, seats: number): BookingRow {
    const e = this.event(orgId, eventId);
    if (e.status === 'draft' && this.role(orgId, userId) === 'member')
      throw new MockProblem(404, 'not-found');
    if (this.wireStatus(e) !== 'published' || Date.parse(e.start) <= this.clock)
      throw new MockProblem(409, 'event-not-bookable');
    if (
      this.bookings.some(
        (b) =>
          b.eventId === eventId &&
          b.userId === userId &&
          (b.status === 'confirmed' || b.status === 'waitlisted'),
      )
    )
      throw new MockProblem(409, 'booking-exists');
    const a = this.availability(e);
    let status: BookingRow['status'];
    if (a.seatsTaken + seats <= a.capacity) status = 'confirmed';
    else if (a.waitlistEnabled && a.waitlistTaken + seats <= a.waitlistCapacity) status = 'waitlisted';
    else throw new MockProblem(409, 'event-full');
    const b: BookingRow = {
      id: uuid(),
      orgId,
      eventId,
      userId,
      seats,
      status,
      createdAt: this.now(),
      updatedAt: this.now(),
      cancelledAt: null,
      checkedInAt: null,
      seq: this.bookings.length,
    };
    this.bookings.push(b);
    e.version++;
    this.record(orgId, userId, 'booking.create', 'booking', b.id);
    this.emit(orgId, status === 'confirmed' ? 'booking.confirmed' : 'booking.waitlisted');
    return b;
  }

  /** RN-06 promotion in FIFO order of whoever fits; RN-07 window for members. */
  cancelBooking(orgId: string, userId: string, bookingId: string): BookingRow {
    const role = this.member(orgId, userId);
    const b = this.bookings.find((x) => x.id === bookingId && x.orgId === orgId);
    if (!b || (role === 'member' && b.userId !== userId)) throw new MockProblem(404, 'not-found');
    if (b.status !== 'confirmed' && b.status !== 'waitlisted')
      throw new MockProblem(409, 'invalid-transition');
    const e = this.event(orgId, b.eventId);
    if (role === 'member' && this.clock > Date.parse(e.start) - e.cancellationWindowMinutes * 60_000)
      throw new MockProblem(409, 'cancellation-window-closed');
    b.status = 'cancelled';
    b.cancelledAt = b.updatedAt = this.now();
    this.record(orgId, userId, 'booking.cancel', 'booking', b.id);
    this.emit(orgId, 'booking.cancelled');
    for (const w of this.bookings
      .filter((x) => x.eventId === e.id && x.status === 'waitlisted')
      .sort((x, y) => x.seq - y.seq)) {
      if (this.taken(e.id).seats + w.seats <= e.capacity) {
        w.status = 'confirmed';
        w.updatedAt = this.now();
        this.record(orgId, null, 'booking.promote', 'booking', w.id);
        this.emit(orgId, 'booking.promoted');
      }
    }
    e.version++;
    return b;
  }

  /** RN-08: staff/owner, between start − 30 min and end. */
  checkIn(orgId: string, userId: string, bookingId: string): BookingRow {
    this.require(this.member(orgId, userId), ['staff', 'owner']);
    const b = this.bookings.find((x) => x.id === bookingId && x.orgId === orgId);
    if (!b) throw new MockProblem(404, 'not-found');
    if (b.status !== 'confirmed') throw new MockProblem(409, 'invalid-transition');
    const e = this.event(orgId, b.eventId);
    if (this.clock < Date.parse(e.start) - 30 * 60_000 || this.clock > Date.parse(e.end))
      throw new MockProblem(409, 'check-in-window-closed');
    b.status = 'checked_in';
    b.checkedInAt = b.updatedAt = this.now();
    this.record(orgId, userId, 'booking.check_in', 'booking', b.id);
    this.emit(orgId, 'booking.checked_in');
    return b;
  }

  /** RN-13: neutralise spreadsheet formulas with a leading quote. */
  csv(orgId: string, eventId: string): string {
    const esc = (v: string) => {
      const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
      return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const rows = this.bookings
      .filter((b) => b.eventId === eventId && b.orgId === orgId && b.status !== 'cancelled')
      .sort((a, b) => a.seq - b.seq)
      .map((b) => {
        const u = this.users.find((x) => x.id === b.userId);
        return [
          b.id,
          u?.displayName ?? '',
          u?.email ?? '',
          String(b.seats),
          b.status,
          b.createdAt,
          b.checkedInAt ?? '',
        ]
          .map(esc)
          .join(',');
      });
    return ['bookingId,displayName,email,seats,status,createdAt,checkedInAt', ...rows].join('\r\n') + '\r\n';
  }
}

/** Demo state as JSON (sessionStorage in the browser): a reload keeps the session and the bookings. */
export function snapshot(d: Db = db): string {
  return JSON.stringify({
    v: 1,
    clock: d.clock,
    orgs: d.orgs,
    users: d.users,
    memberships: d.memberships,
    venues: d.venues,
    events: d.events,
    bookings: d.bookings,
    webhooks: d.webhooks,
    deliveries: d.deliveries,
    audit: d.audit,
    auditOrg: [...d.auditOrg],
    idempotency: [...d.idempotency],
    sessions: [...d.sessions],
  });
}

export let db = new Db();
export function resetDb(): Db {
  db = new Db();
  return db;
}

/** Restores a snapshot; anything unreadable or from another version starts from the seed. */
export function restoreDb(text: string | null): Db {
  db = new Db();
  if (!text) return db;
  try {
    const s = JSON.parse(text) as ReturnType<typeof JSON.parse>;
    if (s?.v !== 1) return db;
    Object.assign(db, {
      clock: s.clock,
      orgs: s.orgs,
      users: s.users,
      memberships: s.memberships,
      venues: s.venues,
      events: s.events,
      bookings: s.bookings,
      webhooks: s.webhooks,
      deliveries: s.deliveries,
      audit: s.audit,
      auditOrg: new Map(s.auditOrg),
      idempotency: new Map(s.idempotency),
      sessions: new Map(s.sessions),
    });
  } catch {
    db = new Db();
  }
  return db;
}
