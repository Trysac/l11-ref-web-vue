import { render, screen, within } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import AttendeesTable from '../src/features/staff/AttendeesTable.vue';
import { VIRTUALIZE_FROM, type AttendeeRow } from '../src/features/staff/attendees';
import { makeI18n } from '../src/i18n';
import { vTestid } from '../src/directives/testid';

const row = (i: number, name: string): AttendeeRow => ({
  id: `b${i}`,
  userId: `u${i}`,
  name,
  email: `${name.toLowerCase()}@example.test`,
  status: 'confirmed',
  statusLabel: 'Confirmed',
  action: null,
});

const show = (rows: AttendeeRow[]) =>
  render(AttendeesTable, {
    props: { rows, caption: 'Attendees' },
    global: { plugins: [makeI18n('en')], directives: { testid: vTestid } },
  });
const names = () =>
  screen.getAllByTestId('attendee-row').map((r) => within(r).getAllByRole('cell')[0]!.textContent);

describe('attendee table', () => {
  it('sorts by a column and announces the direction', async () => {
    show([row(1, 'Carmen'), row(2, 'Ava'), row(3, 'Noah')]);
    expect(names()).toEqual(['Carmen', 'Ava', 'Noah']);
    const header = screen.getByRole('button', { name: /Name/ });
    await userEvent.click(header);
    expect(names()).toEqual(['Ava', 'Carmen', 'Noah']);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.click(header);
    expect(names()).toEqual(['Noah', 'Carmen', 'Ava']);
    expect(header.closest('th')).toHaveAttribute('aria-sort', 'descending');
  });

  it('renders every row below the threshold and only a window above it', () => {
    const many = Array.from({ length: 500 }, (_, i) => row(i, `Person ${String(i).padStart(3, '0')}`));
    show(many.slice(0, VIRTUALIZE_FROM - 1));
    expect(screen.getAllByTestId('attendee-row')).toHaveLength(VIRTUALIZE_FROM - 1);
    document.body.innerHTML = '';
    show(many);
    const table = screen.getByTestId('attendees-table');
    expect(table).toHaveAttribute('aria-rowcount', '501');
    expect(screen.queryAllByTestId('attendee-row').length).toBeLessThan(100);
  });
});
