# User guide

The demo runs with no backend: everything you do is kept in memory in the browser tab and starts
from the seed again when the page reloads. Sign in with any seed user and the demo password
`Aforo-Demo-2027!` (public synthetic seed value):

| User                 | Role                            | Try                                   |
| -------------------- | ------------------------------- | ------------------------------------- |
| `ava@aforo.example`  | owner of Northwind              | events, venues, webhooks, audit       |
| `noah@aforo.example` | staff                           | staff panel: attendees, check-in, CSV |
| `emma@aforo.example` | member of several organizations | organization switcher, bookings       |

## Members

1. **Agenda**: filter by date range, venue or text; filters live in the URL, so a filtered view can
   be shared. "Load more" fetches the next page.
2. **Event**: availability refreshes every 10 s while the tab is visible. Choose seats (1–6) and
   **Book a seat**. The confirmation dialog sends the booking with a key generated in your browser:
   if the connection drops, **Retry** cannot create a second booking. When the event is full and the
   waitlist has room, **Join the waitlist** appears instead.
3. **My bookings**: cancel a booking until the event's cancellation window closes.

## Staff

**Staff panel**: pick an event, search attendees, **Check in** (from 30 minutes before the start
until the end) and download the attendee **CSV** produced by the API.

## Owners

- **Events**: create (as draft), edit, publish and cancel. If someone else changed the event since
  you opened it, the form shows their values next to yours and lets you go back or overwrite.
- **Venues**: name, address and IANA time zone; event times are entered in the venue's time zone.
- **Webhooks**: the signing secret is shown **once** after creation; deliveries can be redelivered.
- **Audit**: every change with actor, resource and trace id; filter by action.

## Connecting to a real Aforo API

Run `./make up` (reference oracle on 127.0.0.1:21180 plus a proxy build on 127.0.0.1:21173), or
point `AFORO_API_URL` at any Aforo API, then choose **Backend → proxy** in the footer. The spec API
does not enable CORS, so the browser talks to this origin and the preview server forwards `/api`.
`AFORO_API_URL` must be `http://localhost`, `http://127.0.0.1` or an `https://` URL.
