// MSW handlers of the demo (same paths as the OpenAPI, /api/v1/*), backed by mocks/db.ts.
import { http, HttpResponse, type HttpResponseResolver } from 'msw';
import { db, MockProblem, resetDb } from './db';

const API = '*/api/v1';

function problem(status: number, code: string) {
  return HttpResponse.json(
    {
      type: `https://github.com/Trysac/r1-aforo-spec/blob/main/docs/problems.md#${code}`,
      title: code,
      status,
      code,
    },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** Wraps a resolver: authenticates (unless `open`) and turns MockProblem into problem+json. */
function route(
  fn: (ctx: {
    userId: string;
    request: Request;
    params: Record<string, string>;
  }) => Response | Promise<Response>,
  open = false,
): HttpResponseResolver {
  return async ({ request, params }) => {
    try {
      const token = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
      const userId = db.sessions.get(token);
      if (!open && (!userId || !token.startsWith('mock-access.'))) return problem(401, 'unauthorized');
      return await fn({ userId: userId ?? '', request, params: params as Record<string, string> });
    } catch (e) {
      if (e instanceof MockProblem) return problem(e.status, e.code);
      return problem(500, 'internal-error');
    }
  };
}

const page = <T>(all: T[], url: URL) => {
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 20)));
  const offset = Number(url.searchParams.get('cursor') ?? 0) || 0;
  const data = all.slice(offset, offset + limit);
  return { data, nextCursor: offset + limit < all.length ? String(offset + limit) : null };
};
const etagOf = (kind: string, id: string, version: number) => `"${kind}-${id}-v${version}"`;

export const handlers = [
  http.post('*/__test__/reset', () => {
    resetDb();
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(
    `${API}/auth/login`,
    route(async ({ request }) => {
      const body = (await request.json()) as { email?: string; password?: string };
      const u = db.users.find((x) => x.email.toLowerCase() === (body.email ?? '').toLowerCase());
      if (!u || u.password !== body.password) return problem(401, 'invalid-credentials');
      return HttpResponse.json(db.issue(u.id));
    }, true),
  ),
  http.post(
    `${API}/auth/register`,
    route(async ({ request }) => {
      const body = (await request.json()) as {
        email: string;
        password: string;
        displayName: string;
        locale?: 'en' | 'es';
      };
      if (db.users.some((x) => x.email.toLowerCase() === body.email.toLowerCase()))
        return problem(409, 'email-taken');
      const id = crypto.randomUUID();
      db.users.push({
        id,
        email: body.email,
        displayName: body.displayName,
        locale: body.locale ?? 'en',
        password: body.password,
      });
      return HttpResponse.json(db.issue(id), { status: 201 });
    }, true),
  ),
  http.post(
    `${API}/auth/refresh`,
    route(async ({ request }) => {
      const { refreshToken } = (await request.json()) as { refreshToken: string };
      const userId = db.sessions.get(refreshToken);
      if (!userId || !refreshToken.startsWith('mock-refresh.')) return problem(401, 'unauthorized');
      db.sessions.delete(refreshToken);
      return HttpResponse.json(db.issue(userId));
    }, true),
  ),
  http.post(
    `${API}/auth/logout`,
    route(async ({ request }) => {
      const { refreshToken } = (await request.json()) as { refreshToken: string };
      db.sessions.delete(refreshToken);
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  http.get(
    `${API}/me`,
    route(({ userId }) => {
      const u = db.users.find((x) => x.id === userId);
      return HttpResponse.json({
        id: userId,
        email: u?.email ?? '',
        displayName: u?.displayName ?? '',
        locale: u?.locale ?? 'en',
        memberships: db.memberships
          .filter((m) => m.userId === userId)
          .map((m) => ({ orgId: m.orgId, role: m.role })),
      });
    }),
  ),
  http.get(
    `${API}/orgs`,
    route(({ userId, request }) => {
      const mine = new Set(db.memberships.filter((m) => m.userId === userId).map((m) => m.orgId));
      return HttpResponse.json(
        page(
          db.orgs.filter((o) => mine.has(o.id)),
          new URL(request.url),
        ),
      );
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/members`,
    route(({ userId, params, request }) => {
      db.require(db.member(params.orgId ?? '', userId), ['staff', 'owner']);
      const rows = db.memberships
        .filter((m) => m.orgId === params.orgId)
        .map((m) => {
          const u = db.users.find((x) => x.id === m.userId);
          return { ...m, displayName: u?.displayName ?? '', email: u?.email ?? '' };
        });
      return HttpResponse.json(page(rows, new URL(request.url)));
    }),
  ),

  http.get(
    `${API}/orgs/:orgId/venues`,
    route(({ userId, params, request }) => {
      db.member(params.orgId ?? '', userId);
      return HttpResponse.json(
        page(
          db.venues.filter((v) => v.orgId === params.orgId),
          new URL(request.url),
        ),
      );
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/venues`,
    route(async ({ userId, params, request }) => {
      const orgId = params.orgId ?? '';
      db.require(db.member(orgId, userId), ['owner']);
      const body = (await request.json()) as { name: string; address?: string | null; timezone: string };
      const v = {
        id: crypto.randomUUID(),
        orgId,
        name: body.name,
        address: body.address ?? null,
        timezone: body.timezone,
        version: 1,
        createdAt: db.now(),
        updatedAt: db.now(),
      };
      db.venues.push(v);
      db.record(orgId, userId, 'venue.create', 'venue', v.id);
      return HttpResponse.json(v, { status: 201, headers: { ETag: etagOf('venue', v.id, 1) } });
    }),
  ),

  http.get(
    `${API}/orgs/:orgId/events`,
    route(({ userId, params, request }) => {
      const orgId = params.orgId ?? '';
      const role = db.member(orgId, userId);
      const url = new URL(request.url);
      const q = url.searchParams.get('q')?.toLowerCase();
      const from = url.searchParams.get('from');
      const to = url.searchParams.get('to');
      const venueId = url.searchParams.get('venueId');
      const rows = db.events
        .filter((e) => e.orgId === orgId && !(e.status === 'draft' && role === 'member'))
        .filter(
          (e) =>
            (!from || e.start >= from) &&
            (!to || e.start < to) &&
            (!venueId || e.venueId === venueId) &&
            (!q || e.title.toLowerCase().includes(q)),
        )
        .sort((a, b) => a.start.localeCompare(b.start) || a.seq - b.seq)
        .map((e) => db.eventWire(e));
      return HttpResponse.json(page(rows, url));
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/events`,
    route(async ({ userId, params, request }) => {
      const orgId = params.orgId ?? '';
      db.require(db.member(orgId, userId), ['owner']);
      const b = (await request.json()) as {
        venueId: string;
        title: string;
        start: string;
        end: string;
        capacity: number;
        waitlistEnabled?: boolean;
        cancellationWindowMinutes?: number;
      };
      if (!db.venues.some((v) => v.id === b.venueId && v.orgId === orgId))
        return problem(422, 'validation-failed');
      if (b.end <= b.start) return problem(422, 'validation-failed');
      const e = {
        id: crypto.randomUUID(),
        orgId,
        venueId: b.venueId,
        title: b.title,
        description: null,
        start: b.start,
        end: b.end,
        capacity: b.capacity,
        waitlistEnabled: b.waitlistEnabled ?? false,
        cancellationWindowMinutes: b.cancellationWindowMinutes ?? 120,
        status: 'draft' as const,
        createdAt: db.now(),
        updatedAt: db.now(),
        version: 1,
        seq: db.events.length,
      };
      db.events.push(e);
      db.record(orgId, userId, 'event.create', 'event', e.id);
      return HttpResponse.json(db.eventWire(e), { status: 201, headers: { ETag: etagOf('event', e.id, 1) } });
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/events/:eventId`,
    route(({ userId, params }) => {
      const role = db.member(params.orgId ?? '', userId);
      const e = db.event(params.orgId ?? '', params.eventId ?? '');
      if (e.status === 'draft' && role === 'member') return problem(404, 'not-found');
      return HttpResponse.json(db.eventWire(e), { headers: { ETag: etagOf('event', e.id, e.version) } });
    }),
  ),
  http.patch(
    `${API}/orgs/:orgId/events/:eventId`,
    route(async ({ userId, params, request }) => {
      const orgId = params.orgId ?? '';
      db.require(db.member(orgId, userId), ['owner']);
      const e = db.event(orgId, params.eventId ?? '');
      const ifMatch = request.headers.get('If-Match');
      if (!ifMatch) return problem(428, 'precondition-required');
      if (ifMatch !== etagOf('event', e.id, e.version)) return problem(412, 'precondition-failed');
      // EventUpdate fields only: never orgId, status, version or ids from the body.
      const raw = (await request.json()) as Record<string, unknown>;
      const allowed = [
        'title',
        'description',
        'start',
        'end',
        'capacity',
        'waitlistEnabled',
        'cancellationWindowMinutes',
      ];
      const patch = Object.fromEntries(Object.entries(raw).filter(([k]) => allowed.includes(k))) as Partial<{
        title: string;
        start: string;
        end: string;
        capacity: number;
        waitlistEnabled: boolean;
      }>;
      if ((patch.end ?? e.end) <= (patch.start ?? e.start)) return problem(422, 'validation-failed');
      if (patch.capacity !== undefined && patch.capacity < db.taken(e.id).seats)
        return problem(409, 'capacity-below-taken');
      Object.assign(e, patch, { version: e.version + 1, updatedAt: db.now() });
      db.record(orgId, userId, 'event.update', 'event', e.id);
      db.emit(orgId, 'event.updated');
      return HttpResponse.json(db.eventWire(e), { headers: { ETag: etagOf('event', e.id, e.version) } });
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/events/:eventId/publish`,
    route(({ userId, params }) => {
      const orgId = params.orgId ?? '';
      db.require(db.member(orgId, userId), ['owner']);
      const e = db.event(orgId, params.eventId ?? '');
      if (e.status !== 'draft') return problem(409, 'invalid-transition');
      e.status = 'published';
      e.version++;
      db.record(orgId, userId, 'event.publish', 'event', e.id);
      return HttpResponse.json(db.eventWire(e), { headers: { ETag: etagOf('event', e.id, e.version) } });
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/events/:eventId/cancel`,
    route(({ userId, params }) => {
      const orgId = params.orgId ?? '';
      db.require(db.member(orgId, userId), ['owner']);
      const e = db.event(orgId, params.eventId ?? '');
      if (e.status === 'cancelled' || db.wireStatus(e) === 'finished')
        return problem(409, 'invalid-transition');
      e.status = 'cancelled';
      e.version++;
      for (const b of db.bookings.filter(
        (x) => x.eventId === e.id && (x.status === 'confirmed' || x.status === 'waitlisted'),
      )) {
        b.status = 'cancelled';
        b.cancelledAt = b.updatedAt = db.now();
        db.emit(orgId, 'booking.cancelled');
      }
      db.record(orgId, userId, 'event.cancel', 'event', e.id);
      db.emit(orgId, 'event.cancelled');
      return HttpResponse.json(db.eventWire(e), { headers: { ETag: etagOf('event', e.id, e.version) } });
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/events/:eventId/availability`,
    route(({ userId, params, request }) => {
      const role = db.member(params.orgId ?? '', userId);
      const e = db.event(params.orgId ?? '', params.eventId ?? '');
      if (e.status === 'draft' && role === 'member') return problem(404, 'not-found');
      const etag = etagOf('av', e.id, e.version);
      if (request.headers.get('If-None-Match') === etag)
        return new HttpResponse(null, { status: 304, headers: { ETag: etag } });
      return HttpResponse.json(db.availability(e), { headers: { ETag: etag } });
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/events/:eventId/bookings`,
    route(({ userId, params, request }) => {
      db.require(db.member(params.orgId ?? '', userId), ['staff', 'owner']);
      const rows = db.bookings
        .filter((b) => b.eventId === params.eventId && b.orgId === params.orgId)
        .map((b) => db.bookingWire(b));
      return HttpResponse.json(page(rows, new URL(request.url)));
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/events/:eventId/bookings`,
    route(async ({ userId, params, request }) => {
      const orgId = params.orgId ?? '';
      db.member(orgId, userId);
      const key = request.headers.get('Idempotency-Key');
      if (!key) return problem(400, 'idempotency-key-required');
      const raw = await request.text();
      // RN-05: the key is scoped to user + endpoint; same body → the same answer (errors included),
      // a different body → 422.
      const scope = `${userId}:${orgId}:${params.eventId}:${key}`;
      const stored = db.idempotency.get(scope);
      if (stored)
        return stored.body === raw
          ? HttpResponse.json(stored.response as object, { status: stored.status })
          : problem(422, 'idempotency-mismatch');
      const { seats } = JSON.parse(raw) as { seats: number };
      try {
        const response = db.bookingWire(db.book(orgId, userId, params.eventId ?? '', seats));
        db.idempotency.set(scope, { body: raw, status: 201, response });
        return HttpResponse.json(response, { status: 201 });
      } catch (e) {
        if (e instanceof MockProblem && e.status < 500) {
          const body = await problem(e.status, e.code).json();
          db.idempotency.set(scope, { body: raw, status: e.status, response: body });
        }
        throw e;
      }
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/events/:eventId/bookings.csv`,
    route(({ userId, params }) => {
      db.require(db.member(params.orgId ?? '', userId), ['staff', 'owner']);
      db.event(params.orgId ?? '', params.eventId ?? '');
      return new HttpResponse(db.csv(params.orgId ?? '', params.eventId ?? ''), {
        headers: { 'Content-Type': 'text/csv; charset=utf-8' },
      });
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/bookings/:bookingId/cancel`,
    route(({ userId, params }) =>
      HttpResponse.json(db.bookingWire(db.cancelBooking(params.orgId ?? '', userId, params.bookingId ?? ''))),
    ),
  ),
  http.post(
    `${API}/orgs/:orgId/bookings/:bookingId/check-in`,
    route(({ userId, params }) =>
      HttpResponse.json(db.bookingWire(db.checkIn(params.orgId ?? '', userId, params.bookingId ?? ''))),
    ),
  ),
  http.get(
    `${API}/orgs/:orgId/me/bookings`,
    route(({ userId, params, request }) => {
      db.member(params.orgId ?? '', userId);
      const rows = db.bookings
        .filter((b) => b.userId === userId && b.orgId === params.orgId)
        .map((b) => db.bookingWire(b));
      return HttpResponse.json(page(rows, new URL(request.url)));
    }),
  ),

  http.get(
    `${API}/orgs/:orgId/webhooks`,
    route(({ userId, params, request }) => {
      db.require(db.member(params.orgId ?? '', userId), ['owner']);
      const rows = db.webhooks
        .filter((w) => w.orgId === params.orgId)
        .map(({ secret: _s, ...w }) => (void _s, w));
      return HttpResponse.json(page(rows, new URL(request.url)));
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/webhooks`,
    route(async ({ userId, params, request }) => {
      const orgId = params.orgId ?? '';
      db.require(db.member(orgId, userId), ['owner']);
      const b = (await request.json()) as { url: string; events: string[]; description?: string | null };
      const secret = `whsec_${crypto.randomUUID().replace(/-/g, '')}${crypto.randomUUID().replace(/-/g, '')}`;
      const w = {
        id: crypto.randomUUID(),
        orgId,
        url: b.url,
        events: b.events as never,
        description: b.description ?? null,
        active: true,
        version: 1,
        createdAt: db.now(),
        secret,
      };
      db.webhooks.push(w);
      db.record(orgId, userId, 'webhook.create', 'webhook', w.id);
      return HttpResponse.json(w, { status: 201 });
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/webhooks/:webhookId/deliveries`,
    route(({ userId, params, request }) => {
      db.require(db.member(params.orgId ?? '', userId), ['owner']);
      if (!db.webhooks.some((w) => w.id === params.webhookId && w.orgId === params.orgId))
        return problem(404, 'not-found');
      return HttpResponse.json(
        page(
          db.deliveries.filter((d) => d.webhookId === params.webhookId),
          new URL(request.url),
        ),
      );
    }),
  ),
  http.post(
    `${API}/orgs/:orgId/webhooks/:webhookId/deliveries/:deliveryId/redeliver`,
    route(({ userId, params }) => {
      db.require(db.member(params.orgId ?? '', userId), ['owner']);
      const d = db.deliveries.find((x) => x.id === params.deliveryId && x.webhookId === params.webhookId);
      if (!d) return problem(404, 'not-found');
      d.attempts += 1;
      d.lastAttemptAt = db.now();
      return new HttpResponse(null, { status: 202 });
    }),
  ),
  http.get(
    `${API}/orgs/:orgId/audit`,
    route(({ userId, params, request }) => {
      db.require(db.member(params.orgId ?? '', userId), ['owner']);
      const rows = db.audit.filter((a) => db.auditOrg.get(a.id) === params.orgId).toReversed();
      return HttpResponse.json(page(rows, new URL(request.url)));
    }),
  ),
];
