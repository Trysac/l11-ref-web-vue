// Venue-local wall-clock time ↔ UTC instants (the wire is always UTC RFC 3339; the venue's IANA
// zone is only for display and for the event form, spec §2).

function partsIn(timeZone: string, date: Date): Record<string, number> {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(date)) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return out;
}

/** Offset of `timeZone` from UTC at `date`, in minutes (Toronto in winter: -300). */
export function offsetMinutes(timeZone: string, date: Date): number {
  const p = partsIn(timeZone, date);
  const asUtc = Date.UTC(
    p.year ?? 0,
    (p.month ?? 1) - 1,
    p.day ?? 1,
    p.hour ?? 0,
    p.minute ?? 0,
    p.second ?? 0,
  );
  return Math.round((asUtc - date.getTime()) / 60_000);
}

/** `2027-03-20T18:00` in `America/Toronto` → `2027-03-20T22:00:00Z`. */
export function zonedLocalToUtc(local: string, timeZone: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return '';
  const naive = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  // Two passes settle the offset around DST transitions.
  let guess = naive - offsetMinutes(timeZone, new Date(naive)) * 60_000;
  guess = naive - offsetMinutes(timeZone, new Date(guess)) * 60_000;
  return new Date(guess).toISOString().replace('.000Z', 'Z');
}

/** `2027-03-20T22:00:00Z` in `America/Toronto` → `2027-03-20T18:00` (value of datetime-local). */
export function utcToZonedLocal(iso: string, timeZone: string): string {
  const p = partsIn(timeZone, new Date(iso));
  const pad = (n: number | undefined) => String(n ?? 0).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** IANA zones for the venue form: the browser's list, or a small fallback. */
export function timeZones(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] };
  const list = intl.supportedValuesOf?.('timeZone') ?? [
    'America/Lima',
    'America/Toronto',
    'Europe/Madrid',
    'UTC',
  ];
  return list.includes('UTC') ? list : [...list, 'UTC'];
}
