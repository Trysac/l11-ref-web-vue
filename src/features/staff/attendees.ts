// Attendee rows as the staff table shows them (R7).
export interface AttendeeRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  status: string;
  statusLabel: string;
  /** Text for the check-in cell when no button applies (e.g. "Checked in at 18:05"); null → "—". */
  action: string | null;
}

/** From this many rows on, only the visible window is in the DOM (a 500-seat event). */
export const VIRTUALIZE_FROM = 100;
export const ROW_PX = 56;
