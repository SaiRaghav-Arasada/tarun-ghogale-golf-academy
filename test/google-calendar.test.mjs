import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { sqliteRecords } from '../server/records.mjs';
import { deliverCalendarNotices } from '../server/enquiry-email.mjs';
import { createGoogleCalendar, calendarScopes } from '../server/google-calendar.mjs';

test('Google Calendar OAuth keeps credentials and tokens encrypted, returns only free slots, and creates an idempotent booking', async () => {
  const db = openDatabase(':memory:');
  const records = sqliteRecords(db);
  const key = randomBytes(32);
  const now = Date.parse('2026-11-30T08:00:00+05:30');
  const calls = [];
  let signedInAs = 'tarun@example.com';
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      const body = new URLSearchParams(options.body);
      if (body.get('grant_type') === 'authorization_code') return Response.json({
        access_token: signedInAs, refresh_token: 'calendar-refresh-token', expires_in: 3600,
        scope: calendarScopes.join(' ')
      });
      return Response.json({ access_token: 'calendar-refreshed-token', expires_in: 3600 });
    }
    if (String(url) === 'https://openidconnect.googleapis.com/v1/userinfo') return Response.json({ email: signedInAs, email_verified: true });
    if (String(url).includes('/freeBusy')) return Response.json({ calendars: { primary: {
      busy: [{ start: '2026-12-01T04:30:00.000Z', end: '2026-12-01T05:30:00.000Z' }]
    } } });
    if (String(url).includes('/events?sendUpdates=all')) return Response.json({ id: JSON.parse(options.body).id });
    if (options.method === 'DELETE') return new Response(null, { status: 204 });
    if (String(url).includes('/events/')) return Response.json({ extendedProperties: { private: { academyRequestId: 'none' } } });
    throw new Error('Unexpected request ' + url);
  };
  try {
    const calendar = createGoogleCalendar(records, key, {
      fetchImpl, clock: () => now,
      clientId: '123456-example.apps.googleusercontent.com', clientSecret: 'secret-value-that-is-not-logged'
    });
    assert.equal((await calendar.status('https://academy.example.com')).configured, true);
    const start = await calendar.startConnect('https://academy.example.com/api/staff/google-calendar/connect');
    const auth = new URL(start.url);
    assert.equal(auth.searchParams.get('redirect_uri'), 'https://academy.example.com/oauth/google/calendar/callback');
    assert.equal(auth.searchParams.get('prompt'), 'select_account consent');
    assert.deepEqual(auth.searchParams.get('scope').split(' '), calendarScopes);
    const state = auth.searchParams.get('state');
    const callback = new URL('https://academy.example.com/oauth/google/calendar/callback');
    callback.searchParams.set('state', state);
    callback.searchParams.set('code', 'authorization-code');
    const connected = await calendar.finishConnect(callback, new Request(callback, {
      headers: { Cookie: `gcal_oauth_state=${state}` }
    }));
    assert.equal(connected.redirect, '/admin?calendar=connected');
    assert.equal((await calendar.status('https://academy.example.com/api/staff/google-calendar')).connectedEmail, 'tarun@example.com');
    const stored = await records.get('settings', 'google-calendar');
    assert.equal(stored.clientId, undefined);
    assert.equal(stored.clientSecret, undefined);

    const slots = await calendar.publicSlots('2026-12-01', '2026-12-01');
    assert.ok(slots.length > 0);
    assert.ok(slots.every(slot => slot.start >= Date.parse('2026-12-01T09:00:00+05:30') && slot.end <= Date.parse('2026-12-01T17:00:00+05:30')));
    assert.equal(slots.some(slot => slot.start === Date.parse('2026-12-01T10:00:00+05:30')), false);

    const slot = slots[0];
    const requestId = randomUUID();
    const booking = { date: slot.date, id: slot.id, requestId, name: 'Example Golfer', email: 'golfer@example.com', phone: '+919876543210' };
    const created = await calendar.bookSlot(records, booking);
    assert.equal(created.start, slot.start);
    const day = await records.get('calendar', slot.date);
    const booked = day.slots.find(row => row.id === slot.id);
    assert.equal(booked.state, 'booked');
    assert.ok(booked.googleEventId);
    assert.equal((await calendar.bookSlot(records, booking)).reference, created.reference);
    assert.equal(await calendar.bookSlot(records, { ...booking, requestId: randomUUID() }), null);
    assert.ok(calls.some(call => call.url.includes('/events?sendUpdates=all')));
    await calendar.saveCredentials({ clientId: '123456-next.apps.googleusercontent.com', clientSecret: 'fake-secret-next' }, 'admin@example.com');
    const staged = await calendar.status('https://academy.example.com');
    assert.equal(staged.connectedEmail, 'tarun@example.com');
    assert.equal(staged.pendingClient, true);
    await assert.rejects(calendar.startConnect(callback, { email: 'admin@example.com' }), /Confirm/);
    const switchTo = await calendar.startConnect(callback, { email: 'admin@example.com', confirmed: true, sessionId: 'session' });
    const switchState = new URL(switchTo.url).searchParams.get('state');
    callback.searchParams.set('state', switchState);
    signedInAs = 'second@example.com';
    assert.equal((await calendar.finishConnect(callback, new Request(callback, {
      headers: { Cookie: `gcal_oauth_state=${switchState}` }
    }), async id => id === 'session')).redirect, '/admin?calendar=connected');
    const switched = await calendar.status('https://academy.example.com');
    assert.equal(switched.connectedEmail, 'second@example.com');
    assert.equal(switched.pendingClient, false);
    assert.equal(switched.notice.email, 'admin@example.com');
    assert.equal((await records.get('calendar', slot.date)).slots.find(row => row.id === slot.id).state, 'booked');
    assert.equal((await calendar.publicSlots(slot.date, slot.date)).some(row => row.id === slot.id), false);
    await calendar.deleteEvent(booked.googleEventId, booked.googleConnectionId);
    assert.equal(calls.at(-1).options.headers.Authorization, 'Bearer tarun@example.com');
    const notices = [];
    await deliverCalendarNotices(records, (...item) => notices.push(item));
    assert.deepEqual(notices, [
      ['admin@example.com', 'prepared new Google app settings', 'calendar-change'],
      ['admin@example.com', 'changed the booking calendar', 'calendar-change']
    ]);
    await deliverCalendarNotices(records, () => assert.fail('Delivered notices must not be queued again.'));
    const unauthorized = await calendar.finishConnect(new URL('https://academy.example.com/oauth/google/calendar/callback?state=bad&code=code'),
      new Request('https://academy.example.com/oauth/google/calendar/callback?state=bad&code=code'));
    assert.equal(unauthorized.redirect, '/admin?calendar=failed');
  } finally { db.close(); }
});
