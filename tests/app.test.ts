// The whole app (router, query, i18n, auth) over the MSW demo backend, one flow per screen.
import { screen, waitFor, within } from '@testing-library/vue';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { db } from '../mocks/db';
import { server } from '../mocks/node';
import { prefs } from '../src/lib/prefs';
import { session } from '../src/stores/session';
import { fx, PASSWORD, renderAt, signIn } from './render';

describe('auth', () => {
  it('signs in and lands on the agenda', async () => {
    const { user, router } = renderAt('/login');
    await user.type(await screen.findByTestId('login-email'), fx.users.ava!.email);
    await user.type(screen.getByTestId('login-password'), PASSWORD);
    await user.click(screen.getByTestId('login-submit'));
    await screen.findByTestId('agenda-list');
    expect(router.currentRoute.value.path).toBe('/agenda');
    expect(sessionStorage.getItem('aforo.refresh')).toBeTruthy();
  });

  it('shows the API problem for a wrong password', async () => {
    const { user } = renderAt('/login');
    await user.type(await screen.findByTestId('login-email'), fx.users.ava!.email);
    await user.type(screen.getByTestId('login-password'), 'wrong-password-1');
    await user.click(screen.getByTestId('login-submit'));
    expect(await screen.findByTestId('problem-alert')).toHaveAttribute(
      'data-problem-code',
      'invalid-credentials',
    );
  });

  it('validates the login form with the spec schema', async () => {
    const { user } = renderAt('/login');
    await user.click(await screen.findByTestId('login-submit'));
    expect(await screen.findAllByText(/required/i)).not.toHaveLength(0);
  });

  it('registers a new account and rejects a taken email', async () => {
    const { user } = renderAt('/register');
    await user.type(await screen.findByTestId('register-name'), 'Test Person');
    await user.type(screen.getByTestId('register-email'), fx.users.ava!.email);
    await user.type(screen.getByTestId('register-password'), PASSWORD);
    await user.click(screen.getByTestId('register-submit'));
    expect(await screen.findByTestId('problem-alert')).toHaveAttribute('data-problem-code', 'email-taken');
    await user.clear(screen.getByTestId('register-email'));
    await user.type(screen.getByTestId('register-email'), 'new.person@example.test');
    await user.click(screen.getByTestId('register-submit'));
    await waitFor(() => expect(session.accessToken).toBeTruthy());
  });

  it('redirects to login without a session and logs out', async () => {
    const { router } = renderAt('/my-bookings');
    await screen.findByTestId('login-form');
    expect(router.currentRoute.value.path).toBe('/login');
    signIn('emma');
    const second = renderAt('/agenda');
    await second.user.click(await screen.findByTestId('logout'));
    await waitFor(() => expect(session.signedIn).toBe(false));
  });

  it('logs out with an expired access token by revoking the rotated refresh token', async () => {
    signIn('emma');
    const { user } = renderAt('/agenda');
    await screen.findAllByTestId('event-card');
    // The server no longer accepts the access token we hold (expired): logout answers 401 once.
    db.sessions.delete(session.accessToken!);
    const bodies: string[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.url.endsWith('/auth/logout'))
        bodies.push(((await request.clone().json()) as { refreshToken: string }).refreshToken);
    });
    await user.click(screen.getByTestId('logout'));
    await waitFor(() => expect(session.signedIn).toBe(false));
    expect(bodies).toHaveLength(2);
    // The second attempt revokes the rotated token, which the server no longer knows afterwards.
    expect(bodies[1]).not.toBe(bodies[0]);
    expect(db.sessions.has(bodies[1]!)).toBe(false);
    server.events.removeAllListeners();
  });

  it('signing in over a resumed session shows the new user, not the previous one (E2E-015)', async () => {
    // A reload during sign-out can resume the old tab session on the login page.
    signIn('emma');
    const { user } = renderAt('/login');
    await screen.findByText('Emma Wilson');
    await user.type(await screen.findByTestId('login-email'), 'noah@aforo.example');
    await user.type(screen.getByTestId('login-password'), PASSWORD);
    await user.click(screen.getByTestId('login-submit'));
    expect(await screen.findByTestId('nav-staff')).toBeVisible();
    expect(screen.queryByText('Emma Wilson')).toBeNull();
  });

  it('sign-out forgets the tab session before the network revoke finishes', async () => {
    signIn('emma');
    const { user } = renderAt('/agenda');
    await screen.findAllByTestId('event-card');
    let mirrored: string | null = 'unset';
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/auth/logout')) mirrored = sessionStorage.getItem('aforo.refresh');
    });
    await user.click(screen.getByTestId('logout'));
    await waitFor(() => expect(session.signedIn).toBe(false));
    expect(mirrored).toBeNull();
    server.events.removeAllListeners();
  });
});

describe('agenda and event', () => {
  it('filters the agenda by text and clears it', async () => {
    signIn('emma');
    const { user, router } = renderAt('/agenda');
    const cards = await screen.findAllByTestId('event-card');
    expect(cards.length).toBeGreaterThan(0);
    const title = within(cards[0]!).getByRole('heading').textContent ?? '';
    await user.type(screen.getByTestId('filter-text'), title);
    await user.click(screen.getByTestId('filter-apply'));
    await waitFor(() => expect(router.currentRoute.value.query).toMatchObject({ q: title }));
    await user.click(screen.getByTestId('filter-clear'));
    await waitFor(() => expect(router.currentRoute.value.query).toEqual({}));
  });

  it('shows the empty agenda', async () => {
    signIn('emma');
    renderAt('/agenda?q=zzz-no-such-event');
    expect(await screen.findByTestId('agenda-empty')).toBeInTheDocument();
  });

  it('books a seat with an idempotency key', async () => {
    signIn('sofia');
    let key: string | null = null;
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/bookings'))
        key = request.headers.get('Idempotency-Key');
    });
    const { user } = renderAt(`/events/${fx.events.northwindOpen}`);
    await screen.findByTestId('event-title');
    await waitFor(() => expect(screen.getByTestId('availability')).toHaveAttribute('data-seats-available'));
    await user.click(await screen.findByTestId('book-button'));
    await user.click(await screen.findByTestId('booking-confirm'));
    const result = await screen.findByTestId('booking-result');
    expect(result).toHaveAttribute('data-booking-status', 'confirmed');
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    server.events.removeAllListeners();
  });

  it('retries a failed booking with the same key', async () => {
    signIn('sofia');
    let calls = 0;
    const keys = new Set<string | null>();
    server.use(
      http.post('*/api/v1/orgs/:orgId/events/:eventId/bookings', ({ request }) => {
        calls++;
        keys.add(request.headers.get('Idempotency-Key'));
        if (calls === 1) return HttpResponse.error();
        return undefined;
      }),
    );
    const { user } = renderAt(`/events/${fx.events.northwindOpen}`);
    await user.click(await screen.findByTestId('book-button'));
    await user.click(await screen.findByTestId('booking-confirm'));
    await user.click(await screen.findByTestId('booking-retry'));
    await screen.findByTestId('booking-result');
    expect(keys.size).toBe(1);
  });

  it('offers the waitlist or says why booking is closed', async () => {
    signIn('sofia');
    renderAt(`/events/${fx.events.northwindFull}`);
    await screen.findByTestId('event-title');
    await waitFor(() =>
      expect(screen.queryByTestId('waitlist-button') ?? screen.queryByTestId('not-bookable')).not.toBeNull(),
    );
  });

  it('shows not found for an unknown event', async () => {
    signIn('emma');
    renderAt('/events/00000000-0000-4000-8000-000000000000');
    expect(await screen.findByTestId('problem-alert')).toHaveAttribute('data-problem-code', 'not-found');
  });
});

describe('my bookings', () => {
  it('lists and cancels a booking after confirmation', async () => {
    signIn('sofia');
    const ev = db.event(fx.orgs.northwind!, fx.events.northwindOpen!);
    db.book(fx.orgs.northwind!, fx.users.sofia!.id, ev.id, 1);
    const { user } = renderAt('/my-bookings');
    const rows = await screen.findAllByTestId('booking-row');
    expect(rows.length).toBeGreaterThan(0);
    const cancel =
      within(rows.at(-1)!).queryByTestId('booking-cancel') ?? screen.getAllByTestId('booking-cancel')[0]!;
    await user.click(cancel);
    await user.click(await screen.findByTestId('confirm-accept'));
    expect(await screen.findByTestId('toast')).not.toBeEmptyDOMElement();
  });
});

describe('staff', () => {
  it('shows attendees, checks one in and offers the CSV', async () => {
    signIn('noah');
    // Move the open event into its check-in window (start − 30 min … end) at the seed clock.
    const ev = db.event(fx.orgs.northwind!, fx.events.northwindOpen!);
    ev.start = '2027-03-01T12:10:00Z';
    ev.end = '2027-03-01T14:00:00Z';
    const { user } = renderAt('/staff');
    const select = await screen.findByTestId('staff-event-select');
    await waitFor(() =>
      expect(within(select).getByRole('option', { name: new RegExp(ev.title) })).toBeInTheDocument(),
    );
    await user.selectOptions(select, ev.id);
    await screen.findByTestId('attendees-table');
    expect(screen.getByTestId('check-in-summary')).toBeInTheDocument();
    const button = (await screen.findAllByTestId('attendee-check-in')).find(
      (b) => !(b as HTMLButtonElement).disabled,
    );
    expect(button).toBeDefined();
    const bookingId = button!.closest('[data-testid="attendee-row"]')?.getAttribute('data-booking-id');
    await user.click(button!);
    await waitFor(() => expect(db.bookings.find((b) => b.id === bookingId)?.status).toBe('checked_in'));
    await user.type(screen.getByTestId('attendee-search'), 'zz-no-such-person');
    await waitFor(() => expect(screen.queryAllByTestId('attendee-row')).toHaveLength(0));
    expect(screen.getByTestId('csv-download')).toBeInTheDocument();
  });

  it('is hidden from members', async () => {
    signIn('sofia');
    renderAt('/agenda');
    await screen.findByTestId('main-nav');
    expect(screen.queryByTestId('nav-staff')).toBeNull();
  });
});

describe('owner screens', () => {
  it('creates, edits and publishes an event', async () => {
    signIn('ava');
    const { user } = renderAt('/manage/events');
    await screen.findByTestId('events-table');
    await user.click(screen.getByTestId('new-event'));
    const form = await screen.findByTestId('event-form');
    await user.click(within(form).getByTestId('event-form-submit'));
    await waitFor(() => expect(form.querySelectorAll('[aria-invalid="true"]').length).toBeGreaterThan(0));
    await user.type(screen.getByTestId('event-field-title'), 'Unit Test Meetup');
    await user.type(screen.getByTestId('event-field-start'), '2027-04-10T18:00');
    await user.type(screen.getByTestId('event-field-end'), '2027-04-10T20:00');
    await user.click(screen.getByTestId('event-form-submit'));
    await waitFor(() => expect(db.events.some((e) => e.title === 'Unit Test Meetup')).toBe(true));
    const row = (await screen.findAllByTestId('event-row')).find((r) =>
      r.textContent?.includes('Unit Test Meetup'),
    )!;
    await user.click(within(row).getByTestId('event-publish'));
    await waitFor(() =>
      expect(db.events.find((e) => e.title === 'Unit Test Meetup')?.status).toBe('published'),
    );
  });

  it('reports a stale edit (412) with the server values', async () => {
    signIn('ava');
    const { user } = renderAt('/manage/events');
    const id = fx.events.northwindDraft!;
    const row = (await screen.findAllByTestId('event-row')).find(
      (r) => r.getAttribute('data-event-id') === id,
    );
    expect(row).toBeDefined();
    await user.click(within(row!).getByRole('button', { name: 'Edit' }));
    const form = await screen.findByTestId('event-form');
    // Someone else saves first.
    const ev = db.events.find((e) => e.id === id)!;
    ev.title = 'Changed on the server';
    ev.version += 1;
    await user.type(within(form).getByTestId('event-field-title'), ' (edited)');
    await user.click(within(form).getByTestId('event-form-submit'));
    const alert = await within(form).findByRole('alert');
    expect(alert).toHaveTextContent('Changed on the server');
    // A further edit after the 412 is kept, and the save targets the version just shown.
    await user.type(within(form).getByTestId('event-field-title'), '!');
    await user.click(within(alert).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(db.events.find((e) => e.id === id)?.title).toMatch(/\(edited\)!$/));
  });

  it('cancels an event after confirmation', async () => {
    signIn('ava');
    const { user } = renderAt('/manage/events');
    const id = fx.events.northwindOpen!;
    const target = (await screen.findAllByTestId('event-row')).find(
      (r) => r.getAttribute('data-event-id') === id,
    );
    expect(target).toBeDefined();
    await user.click(within(target!).getByTestId('event-cancel'));
    await user.click(await screen.findByTestId('confirm-accept'));
    expect(await screen.findByTestId('toast')).not.toBeEmptyDOMElement();
    expect(db.events.find((e) => e.id === id)?.status).toBe('cancelled');
    expect(db.bookings.filter((b) => b.eventId === id && b.status === 'confirmed')).toHaveLength(0);
  });

  it('creates a venue', async () => {
    signIn('ava');
    const { user } = renderAt('/manage/venues');
    await screen.findByTestId('venues-table');
    await user.click(screen.getByTestId('new-venue'));
    await user.type(await screen.findByTestId('venue-field-name'), 'Unit Room');
    await user.click(screen.getByTestId('venue-form-submit'));
    await waitFor(() => expect(db.venues.some((v) => v.name === 'Unit Room')).toBe(true));
  });

  it('creates a webhook, shows its secret once and lists deliveries', async () => {
    signIn('ava');
    const { user } = renderAt('/webhooks');
    await screen.findByTestId('webhooks-table');
    await user.click(screen.getByTestId('new-webhook'));
    await user.type(await screen.findByTestId('webhook-field-url'), 'https://hooks.example.test/aforo');
    const boxes = within(screen.getByTestId('webhook-field-events')).getAllByRole('checkbox');
    await user.click(boxes[0]!);
    await user.click(screen.getByTestId('webhook-form-submit'));
    expect((await screen.findByTestId('webhook-secret')).textContent).toMatch(/^whsec_/);
    db.emit(fx.orgs.northwind!, 'booking.confirmed');
    const seedRow = screen
      .getAllByTestId('webhook-row')
      .find((r) => r.getAttribute('data-webhook-id') === fx.webhooks.northwind)!;
    await user.click(within(seedRow).getByTestId('webhook-deliveries-link'));
    await screen.findByTestId('deliveries-table');
    const delivery = db.deliveries.find((d) => d.webhookId === fx.webhooks.northwind)!;
    await user.click((await screen.findAllByTestId('delivery-redeliver'))[0]!);
    expect(await screen.findByTestId('toast')).not.toBeEmptyDOMElement();
    expect(delivery.attempts).toBe(2);
  });

  it('shows and filters the audit log', async () => {
    signIn('ava');
    db.book(fx.orgs.northwind!, fx.users.ava!.id, fx.events.northwindOpen!, 1);
    const { user } = renderAt('/audit');
    await screen.findByTestId('audit-table');
    expect((await screen.findAllByTestId('audit-row')).length).toBeGreaterThan(0);
    await user.type(screen.getByTestId('audit-filter-action'), 'nothing-matches{Enter}');
    await waitFor(() => expect(screen.queryAllByTestId('audit-row')).toHaveLength(0));
  });

  it('forbids owner screens to members', async () => {
    signIn('sofia');
    renderAt('/audit');
    expect(await screen.findByTestId('problem-alert')).toHaveAttribute('data-problem-code', 'forbidden');
  });
});

describe('shell', () => {
  it('switches language, theme and organization', async () => {
    signIn('emma');
    const { user } = renderAt('/agenda');
    await screen.findAllByTestId('event-card');
    await user.selectOptions(screen.getByTestId('lang-switch'), 'es');
    await waitFor(() => expect(document.documentElement.lang).toBe('es'));
    const toggle = screen.getByTestId('theme-toggle');
    const before = toggle.getAttribute('aria-pressed');
    await user.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).not.toBe(before);
    const org = screen.getByTestId('org-switch');
    const other = within(org)
      .getAllByRole('option')
      .map((o) => (o as HTMLOptionElement).value)
      .find((v) => v !== (org as HTMLSelectElement).value);
    expect(other).toBeDefined(); // emma belongs to several organizations
    await user.selectOptions(org, other!);
    await waitFor(() => expect(prefs.get('org')).toBe(other));
  });

  it('renders the not-found page', async () => {
    signIn('emma');
    renderAt('/no-such-page');
    expect(await screen.findByTestId('problem-alert')).toHaveAttribute('data-problem-code', 'not-found');
  });

  it('keeps the skip link as the first Tab stop on load and focuses main after navigation (E2E-027)', async () => {
    const { user, router } = renderAt('/login');
    await screen.findByTestId('login-form');
    const main = screen.getByTestId('main');
    expect(document.activeElement).not.toBe(main);
    await user.tab();
    expect(screen.getByTestId('skip-link')).toHaveFocus();
    await router.push('/register');
    await waitFor(() => expect(main).toHaveFocus());
  });
});
