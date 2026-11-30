// The `data-testid` and ARIA contract every Aforo web (L09-L11) must render.
// Tests locate elements only through these ids and through ARIA roles; text is asserted
// against the shared catalogs i18n/{en,es}.json. docs/testid-contract.md is generated from
// this file (scripts/gen-contract-doc.ts), so edit here and regenerate.

export type Screen =
  | "shell"
  | "login"
  | "register"
  | "agenda"
  | "event-detail"
  | "booking"
  | "my-bookings"
  | "staff"
  | "manage-events"
  | "manage-venues"
  | "webhooks"
  | "audit";

export interface TestIdSpec {
  /** Value of the `data-testid` attribute. */
  readonly id: string;
  /** Expected element (HTML tag or widget). */
  readonly element: string;
  /** ARIA role the element must expose (implicit or explicit). */
  readonly role: string;
  /** i18n key of its accessible name, when it has one. */
  readonly name?: string;
  readonly screen: Screen;
  /** Data attributes the element must carry. */
  readonly attrs?: readonly string[];
  readonly notes?: string;
}

/** Client routes every implementation serves (relative to AFORO_WEB_URL). */
export const ROUTES = {
  login: "/login",
  register: "/register",
  agenda: "/agenda",
  event: (eventId: string) => `/events/${eventId}`,
  myBookings: "/my-bookings",
  staff: "/staff",
  manageEvents: "/manage/events",
  manageVenues: "/manage/venues",
  webhooks: "/webhooks",
  audit: "/audit",
} as const;

export const CONTRACT = {
  // ----------------------------------------------------------------- shell
  skipLink: { id: "skip-link", element: "a", role: "link", name: "app.skipToContent", screen: "shell", notes: "First focusable element; moves focus to `main`." },
  main: { id: "main", element: "main", role: "main", screen: "shell", notes: "`tabindex=-1` so the skip link can focus it." },
  mainNav: { id: "main-nav", element: "nav", role: "navigation", name: "nav.label", screen: "shell", notes: "Links shown depend on the role in the current organization." },
  navAgenda: { id: "nav-agenda", element: "a", role: "link", name: "nav.agenda", screen: "shell" },
  navMyBookings: { id: "nav-my-bookings", element: "a", role: "link", name: "nav.myBookings", screen: "shell" },
  navStaff: { id: "nav-staff", element: "a", role: "link", name: "nav.staff", screen: "shell", notes: "Only for staff and owner." },
  navManageEvents: { id: "nav-manage-events", element: "a", role: "link", name: "nav.manageEvents", screen: "shell", notes: "Only for owner." },
  navManageVenues: { id: "nav-manage-venues", element: "a", role: "link", name: "nav.manageVenues", screen: "shell", notes: "Only for owner." },
  navWebhooks: { id: "nav-webhooks", element: "a", role: "link", name: "nav.webhooks", screen: "shell", notes: "Only for owner." },
  navAudit: { id: "nav-audit", element: "a", role: "link", name: "nav.audit", screen: "shell", notes: "Only for owner." },
  userMenu: { id: "user-menu", element: "button", role: "button", name: "nav.account", screen: "shell", attrs: ["data-user-id"] },
  logout: { id: "logout", element: "button", role: "button", name: "nav.logout", screen: "shell" },
  langSwitch: { id: "lang-switch", element: "select", role: "combobox", name: "settings.language", screen: "shell", notes: "Option values `en` and `es`; updates `<html lang>` and persists across reloads." },
  orgSwitch: { id: "org-switch", element: "select", role: "combobox", name: "settings.organization", screen: "shell", notes: "One option per membership; option value is the organization slug." },
  themeToggle: { id: "theme-toggle", element: "button", role: "button", name: "settings.toggleTheme", screen: "shell", attrs: ["aria-pressed"], notes: "Sets `<html data-theme=light|dark>` and persists across reloads." },
  toast: { id: "toast", element: "div", role: "status", screen: "shell", notes: "Polite live region for success messages." },
  problemAlert: { id: "problem-alert", element: "div", role: "alert", screen: "shell", attrs: ["data-problem-code"], notes: "Renders a problem+json: text = `problem.<code>` in the current language." },
  confirmDialog: { id: "confirm-dialog", element: "dialog", role: "alertdialog", screen: "shell", notes: "Used for every destructive action." },
  confirmAccept: { id: "confirm-accept", element: "button", role: "button", screen: "shell" },
  confirmDismiss: { id: "confirm-dismiss", element: "button", role: "button", name: "app.cancel", screen: "shell" },

  // ----------------------------------------------------------------- login / register
  loginForm: { id: "login-form", element: "form", role: "form", name: "auth.loginTitle", screen: "login" },
  loginEmail: { id: "login-email", element: "input[type=email]", role: "textbox", name: "auth.email", screen: "login" },
  loginPassword: { id: "login-password", element: "input[type=password]", role: "(none, by label)", name: "auth.password", screen: "login", notes: "Password inputs have no ARIA role; tests locate them by test id and check the label." },
  loginSubmit: { id: "login-submit", element: "button[type=submit]", role: "button", name: "auth.submitLogin", screen: "login" },
  toRegister: { id: "to-register", element: "a", role: "link", name: "auth.toRegister", screen: "login" },
  registerForm: { id: "register-form", element: "form", role: "form", name: "auth.registerTitle", screen: "register" },
  registerName: { id: "register-name", element: "input", role: "textbox", name: "auth.displayName", screen: "register" },
  registerEmail: { id: "register-email", element: "input[type=email]", role: "textbox", name: "auth.email", screen: "register" },
  registerPassword: { id: "register-password", element: "input[type=password]", role: "(none, by label)", name: "auth.password", screen: "register" },
  registerSubmit: { id: "register-submit", element: "button[type=submit]", role: "button", name: "auth.submitRegister", screen: "register" },

  // ----------------------------------------------------------------- agenda
  agendaFilters: { id: "agenda-filters", element: "form", role: "search", name: "agenda.filtersLabel", screen: "agenda" },
  filterFrom: { id: "filter-from", element: "input[type=date]", role: "textbox", name: "agenda.filterFrom", screen: "agenda", notes: "Value `YYYY-MM-DD`, sent as `from=<date>T00:00:00Z`." },
  filterTo: { id: "filter-to", element: "input[type=date]", role: "textbox", name: "agenda.filterTo", screen: "agenda", notes: "Inclusive day, sent as `to=<next day>T00:00:00Z`." },
  filterVenue: { id: "filter-venue", element: "select", role: "combobox", name: "agenda.filterVenue", screen: "agenda", notes: "Option values are venue ids; empty value = all venues." },
  filterText: { id: "filter-text", element: "input[type=search]", role: "searchbox", name: "agenda.filterText", screen: "agenda", notes: "Sent as `q`." },
  filterApply: { id: "filter-apply", element: "button[type=submit]", role: "button", name: "agenda.applyFilters", screen: "agenda" },
  filterClear: { id: "filter-clear", element: "button", role: "button", name: "agenda.clearFilters", screen: "agenda" },
  agendaList: { id: "agenda-list", element: "ul", role: "list", screen: "agenda", attrs: ["aria-busy"], notes: "Without filters it lists every event the caller can see (`GET .../events`, no default date filter). `aria-busy=true` while loading." },
  eventCard: { id: "event-card", element: "li", role: "listitem", screen: "agenda", attrs: ["data-event-id", "data-venue-id", "data-start", "data-status"], notes: "`data-start` is the UTC RFC 3339 `start`; `data-status` the event status." },
  eventCardLink: { id: "event-card-link", element: "a", role: "link", name: "agenda.viewDetail", screen: "agenda", notes: "Inside `event-card`; accessible name includes the event title." },
  agendaLoadMore: { id: "agenda-load-more", element: "button", role: "button", name: "app.loadMore", screen: "agenda", notes: "Follows `nextCursor`; hidden when there is no next page." },
  agendaEmpty: { id: "agenda-empty", element: "p", role: "status", name: "agenda.noResults", screen: "agenda" },

  // ----------------------------------------------------------------- event detail
  eventTitle: { id: "event-title", element: "h1", role: "heading", screen: "event-detail" },
  eventWhen: { id: "event-when", element: "time", role: "time", screen: "event-detail", attrs: ["datetime"], notes: "Shown in the venue time zone." },
  eventVenue: { id: "event-venue", element: "p", role: "paragraph", screen: "event-detail" },
  availability: { id: "availability", element: "section", role: "region", name: "event.availabilityLabel", screen: "event-detail", attrs: ["aria-live=polite", "data-seats-available", "data-seats-taken", "data-capacity", "data-waitlist-taken"], notes: "Polls `GET .../availability` every 10 s with `If-None-Match`." },
  seatsInput: { id: "seats-input", element: "input[type=number]", role: "spinbutton", name: "event.capacity", screen: "event-detail", notes: "Min 1, max 6; default 1." },
  bookButton: { id: "book-button", element: "button", role: "button", name: "event.book", screen: "event-detail", notes: "Disabled when the event is not bookable or full without waitlist." },
  waitlistButton: { id: "waitlist-button", element: "button", role: "button", name: "event.joinWaitlist", screen: "event-detail", notes: "Shown instead of `book-button` when seats are gone and the waitlist has room." },
  notBookable: { id: "not-bookable", element: "p", role: "status", screen: "event-detail", notes: "Shown when no booking is possible: draft, cancelled, finished or started event, or full with no waitlist room." },

  // ----------------------------------------------------------------- booking
  bookingDialog: { id: "booking-dialog", element: "dialog", role: "dialog", name: "booking.confirmTitle", screen: "booking", notes: "Generates a UUID Idempotency-Key when opened and reuses it for every retry." },
  bookingConfirm: { id: "booking-confirm", element: "button", role: "button", name: "booking.confirm", screen: "booking" },
  bookingRetry: { id: "booking-retry", element: "button", role: "button", name: "app.retry", screen: "booking", notes: "Shown after a network error or 5xx; resends with the same Idempotency-Key." },
  bookingResult: { id: "booking-result", element: "div", role: "status", screen: "booking", attrs: ["data-booking-id", "data-booking-status"] },

  // ----------------------------------------------------------------- my bookings
  myBookingsTable: { id: "my-bookings-table", element: "table", role: "table", name: "myBookings.tableCaption", screen: "my-bookings", notes: "Has a `<caption>` and `scope` on header cells." },
  bookingRow: { id: "booking-row", element: "tr", role: "row", screen: "my-bookings", attrs: ["data-booking-id", "data-event-id", "data-status"] },
  bookingCancel: { id: "booking-cancel", element: "button", role: "button", name: "myBookings.cancel", screen: "my-bookings", notes: "Inside `booking-row`; opens `confirm-dialog`." },
  myBookingsEmpty: { id: "my-bookings-empty", element: "p", role: "status", name: "myBookings.empty", screen: "my-bookings" },

  // ----------------------------------------------------------------- staff
  staffEventSelect: { id: "staff-event-select", element: "select", role: "combobox", name: "staff.selectEvent", screen: "staff", notes: "Option values are event ids." },
  attendeeSearch: { id: "attendee-search", element: "input[type=search]", role: "searchbox", name: "staff.searchAttendee", screen: "staff" },
  attendeesTable: { id: "attendees-table", element: "table", role: "table", screen: "staff" },
  attendeeRow: { id: "attendee-row", element: "tr", role: "row", screen: "staff", attrs: ["data-booking-id", "data-user-id", "data-status"] },
  attendeeCheckIn: { id: "attendee-check-in", element: "button", role: "button", name: "staff.checkIn", screen: "staff", notes: "Inside `attendee-row`; only for confirmed bookings." },
  checkInSummary: { id: "check-in-summary", element: "p", role: "status", screen: "staff", attrs: ["data-checked-in", "data-total"] },
  csvDownload: { id: "csv-download", element: "a[download]", role: "link", name: "staff.downloadCsv", screen: "staff", notes: "Downloads `GET .../bookings.csv` unchanged." },

  // ----------------------------------------------------------------- manage events
  eventsTable: { id: "events-table", element: "table", role: "table", screen: "manage-events" },
  eventRow: { id: "event-row", element: "tr", role: "row", screen: "manage-events", attrs: ["data-event-id", "data-status"] },
  newEvent: { id: "new-event", element: "button", role: "button", name: "manage.newEvent", screen: "manage-events" },
  eventForm: { id: "event-form", element: "form", role: "form", screen: "manage-events" },
  eventFieldTitle: { id: "event-field-title", element: "input", role: "textbox", name: "manage.fieldTitle", screen: "manage-events" },
  eventFieldVenue: { id: "event-field-venue", element: "select", role: "combobox", name: "manage.fieldVenue", screen: "manage-events" },
  eventFieldStart: { id: "event-field-start", element: "input[type=datetime-local]", role: "textbox", name: "manage.fieldStartsAt", screen: "manage-events", notes: "Interpreted in the venue time zone." },
  eventFieldEnd: { id: "event-field-end", element: "input[type=datetime-local]", role: "textbox", name: "manage.fieldEndsAt", screen: "manage-events" },
  eventFieldCapacity: { id: "event-field-capacity", element: "input[type=number]", role: "spinbutton", name: "manage.fieldCapacity", screen: "manage-events" },
  eventFieldWaitlist: { id: "event-field-waitlist", element: "input[type=checkbox]", role: "checkbox", name: "manage.fieldWaitlist", screen: "manage-events" },
  eventFormSubmit: { id: "event-form-submit", element: "button[type=submit]", role: "button", name: "app.save", screen: "manage-events" },
  eventPublish: { id: "event-publish", element: "button", role: "button", name: "manage.publish", screen: "manage-events", notes: "Inside `event-row` of a draft." },
  eventCancel: { id: "event-cancel", element: "button", role: "button", name: "manage.cancelEvent", screen: "manage-events", notes: "Inside `event-row`; opens `confirm-dialog`." },

  // ----------------------------------------------------------------- manage venues
  venuesTable: { id: "venues-table", element: "table", role: "table", screen: "manage-venues" },
  venueRow: { id: "venue-row", element: "tr", role: "row", screen: "manage-venues", attrs: ["data-venue-id"] },
  newVenue: { id: "new-venue", element: "button", role: "button", name: "manage.newVenue", screen: "manage-venues" },
  venueForm: { id: "venue-form", element: "form", role: "form", screen: "manage-venues" },
  venueFieldName: { id: "venue-field-name", element: "input", role: "textbox", name: "manage.fieldName", screen: "manage-venues" },
  venueFieldAddress: { id: "venue-field-address", element: "input", role: "textbox", name: "manage.fieldAddress", screen: "manage-venues" },
  venueFieldTimezone: { id: "venue-field-timezone", element: "select", role: "combobox", name: "manage.fieldTimeZone", screen: "manage-venues", notes: "Option values are IANA zone names." },
  venueFormSubmit: { id: "venue-form-submit", element: "button[type=submit]", role: "button", name: "app.save", screen: "manage-venues" },

  // ----------------------------------------------------------------- webhooks
  webhooksTable: { id: "webhooks-table", element: "table", role: "table", name: "webhooks.subscriptionsCaption", screen: "webhooks" },
  webhookRow: { id: "webhook-row", element: "tr", role: "row", screen: "webhooks", attrs: ["data-webhook-id"] },
  webhookDeliveriesLink: { id: "webhook-deliveries-link", element: "a", role: "link", name: "webhooks.deliveriesTitle", screen: "webhooks", notes: "Inside `webhook-row`." },
  newWebhook: { id: "new-webhook", element: "button", role: "button", name: "webhooks.newSubscription", screen: "webhooks" },
  webhookForm: { id: "webhook-form", element: "form", role: "form", screen: "webhooks" },
  webhookFieldUrl: { id: "webhook-field-url", element: "input[type=url]", role: "textbox", name: "webhooks.fieldUrl", screen: "webhooks" },
  webhookFieldEvents: { id: "webhook-field-events", element: "fieldset", role: "group", name: "webhooks.fieldEvents", screen: "webhooks", notes: "One checkbox per webhook event type; checkbox value is the type." },
  webhookFormSubmit: { id: "webhook-form-submit", element: "button[type=submit]", role: "button", name: "app.save", screen: "webhooks" },
  webhookSecret: { id: "webhook-secret", element: "output", role: "status", name: "webhooks.secret", screen: "webhooks", notes: "Shown once after creation; never rendered again." },
  deliveriesTable: { id: "deliveries-table", element: "table", role: "table", screen: "webhooks" },
  deliveryRow: { id: "delivery-row", element: "tr", role: "row", screen: "webhooks", attrs: ["data-delivery-id", "data-status", "data-event-type", "data-attempts"] },
  deliveryRedeliver: { id: "delivery-redeliver", element: "button", role: "button", name: "webhooks.redeliver", screen: "webhooks" },

  // ----------------------------------------------------------------- audit
  auditTable: { id: "audit-table", element: "table", role: "table", screen: "audit" },
  auditRow: { id: "audit-row", element: "tr", role: "row", screen: "audit", attrs: ["data-action", "data-resource-id", "data-actor-id"] },
  auditFilterAction: { id: "audit-filter-action", element: "input", role: "textbox", name: "audit.filterAction", screen: "audit", notes: "Exact action such as `booking.create`." },
} as const satisfies Record<string, TestIdSpec>;

export type ContractKey = keyof typeof CONTRACT;

/** `TID.loginEmail === "login-email"`. */
export const TID = Object.fromEntries(Object.entries(CONTRACT).map(([k, v]) => [k, v.id])) as {
  readonly [K in ContractKey]: (typeof CONTRACT)[K]["id"];
};
