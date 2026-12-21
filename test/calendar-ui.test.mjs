import test from 'node:test';
import assert from 'node:assert/strict';
import { indiaDay, slotTime } from '../client/src/calendar-ui.js';

test('calendar time labels stay compact and include the period when it changes', () => {
  assert.equal(slotTime({ start: Date.parse('2026-11-30T10:00:00+05:30'), end: Date.parse('2026-11-30T11:30:00+05:30') }), '10:00–11:30 am');
  assert.equal(slotTime({ start: Date.parse('2026-11-30T11:30:00+05:30'), end: Date.parse('2026-11-30T12:00:00+05:30') }), '11:30 am–12:00 pm');
});

test('calendar API dates use the India day across the UTC date boundary', () => {
  assert.equal(indiaDay(Date.parse('2026-12-03T18:29:59Z')), '2026-12-03');
  assert.equal(indiaDay(Date.parse('2026-12-03T18:30:00Z')), '2026-12-04');
});
