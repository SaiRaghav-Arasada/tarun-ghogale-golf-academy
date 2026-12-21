import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { sqliteRecords } from '../server/records.mjs';
import { createStaffAuth, ownerEmail } from '../server/staff-auth.mjs';
import { createStaffApi, staffMailEnv } from '../server/staff.mjs';

const password = 'test example 32 characters';
const newPassword = 'new test example credentials';
const regular1 = 'regular1@example.com';
const regular2 = 'regular2@example.com';
const powerCandidate = 'coach@example.com';

function harness(db) {
  const records = sqliteRecords(db);
  const key = randomBytes(32);
  const handler = createStaffApi(records, key, { secure: true });
  const auth = createStaffAuth(records, key, true);
  const outbound = [];
  const flush = () => auth.deliverAccessMail(async (email, code, kind) => outbound.push({ email, code, kind }));
  const request = (path, body, cookie) => {
    const url = new URL('https://academy.example.com/api/' + path);
    return handler(new Request(url, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/json', 'X-Academy-Client': 'web' },
      body: body === undefined ? undefined : JSON.stringify(body)
    }), url);
  };
  async function enroll(email) {
    assert.equal((await request('staff/apply', { email, name: 'Demo applicant', reason: 'Help with lessons' })).status, 202);
    await flush();
    const code = outbound.findLast(item => item.email === email && item.kind === 'verify')?.code;
    assert.match(code, /^\d{8}$/);
    assert.equal((await request('staff/verify', { email, code, password })).status, 200);
    assert.equal((await request('staff/verify', { email, code, password })).status, 422);
    await flush();
  }
  async function signIn(email, secret = password) {
    const response = await request('staff/sign-in', { email, password: secret });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('Set-Cookie');
    assert.match(cookie, /HttpOnly; SameSite=Strict; Max-Age=\d+; Secure/);
    return cookie.split(';')[0];
  }
  return { request, enroll, signIn, records, key, outbound, flush };
}

test('staff enrollment, review, promotion, resets and suspension enforce the role matrix', async () => {
  const db = openDatabase(':memory:');
  try {
    const { request, enroll, signIn, outbound, flush } = harness(db);
    assert.equal((await request('staff/enquiries')).status, 401);
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    await enroll(regular1);
    assert.ok(outbound.some(item => item.email === regular1 && item.kind === 'review'));
    assert.equal((await request('staff/sign-in', { email: regular1, password })).status, 401);
    assert.equal((await request('staff/accounts', { email: regular1, action: 'approve' }, owner)).status, 200);
    const regular = await signIn(regular1);
    await enroll(powerCandidate);
    for (const route of ['staff/slots', 'staff/google-calendar', 'staff/mail', 'staff/accounts']) {
      assert.equal((await request(route, undefined, regular)).status, 403);
    }
    for (const route of ['staff/slots', 'staff/google-calendar', 'staff/google-calendar/connect',
      'staff/google-calendar/disconnect', 'staff/calendar-config', 'staff/mail', 'staff/accounts']) {
      assert.equal((await request(route, {}, regular)).status, 403);
    }
    assert.equal((await request('staff/enquiries', undefined, regular)).status, 200);
    assert.equal((await request('staff/photos', undefined, regular)).status, 200);
    assert.equal((await request('staff/accounts', { email: powerCandidate, action: 'approve' }, owner)).status, 200);
    const prePromotion = await signIn(powerCandidate);
    assert.equal((await request('staff/accounts', { email: powerCandidate, action: 'promote' }, owner)).status, 200);
    assert.equal((await request('staff/session', undefined, prePromotion)).status, 401);
    const promoted = await signIn(powerCandidate);
    assert.equal((await (await request('staff/session', undefined, promoted)).json()).power, true);
    await enroll(regular2);
    assert.equal((await request('staff/accounts', { email: regular2, action: 'approve' }, promoted)).status, 200);
    assert.equal((await request('staff/accounts', { email: ownerEmail, action: 'revoke' }, promoted)).status, 422);
    assert.equal((await request('staff/accounts', { email: regular2, action: 'revoke' }, promoted)).status, 200);
    assert.equal((await request('staff/sign-in', { email: regular2, password })).status, 401);
    assert.equal((await request('staff/accounts', { email: powerCandidate, action: 'reset' }, owner)).status, 200);
    assert.equal((await request('staff/session', undefined, promoted)).status, 401);
    await flush();
    const code = outbound.findLast(item => item.email === powerCandidate && item.kind === 'reset')?.code;
    assert.match(code, /^\d{8}$/);
    assert.equal((await request('staff/verify', { email: powerCandidate, code, password: newPassword })).status, 200);
    const reset = await signIn(powerCandidate, newPassword);
    assert.equal((await (await request('staff/session', undefined, reset)).json()).power, true);
  } finally { db.close(); }
});

test('bookings prevent overlapping availability and competing reservations and keep contact details private', async () => {
  const db = openDatabase(':memory:');
  try {
    const { request, enroll, signIn } = harness(db);
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short' })
      .format(Date.now() + 4 * 86_400_000);
    const setup = { date, action: 'publish', time: '10:00', duration: 30 };
    const first = await request('staff/slots', setup, owner);
    assert.equal(first.status, 201);
    assert.equal((await request('staff/slots', { ...setup, time: '10:15' }, owner)).status, 409);
    const { slot: { id } } = await first.json();
    const payload = { id, date, name: 'Example Golfer', email: 'test@example.com', phone: '+1 202 555 0146', requestId: randomUUID() };
    const responses = await Promise.all([request('bookings', payload), request('bookings', { ...payload, requestId: randomUUID() })]);
    assert.deepEqual(responses.map(response => response.status), [201, 409]);
    assert.equal((await request('bookings', payload)).status, 200);
    const publicState = await (await request('slots')).json();
    assert.deepEqual(Object.keys(publicState.slots[0]).sort(), ['date', 'end', 'id', 'start', 'state']);
    assert.equal(publicState.slots[0].state, 'booked');
    const staffView = await (await request('staff/slots', undefined, owner)).json();
    assert.equal(staffView.slots[0].booking.email, payload.email);
    assert.equal((await request('staff/slots', { id, date, action: 'complete' }, owner)).status, 200);
    assert.equal((await (await request('slots')).json()).slots.length, 0);
  } finally { db.close(); }
});

test('staff mail settings encrypt the app password and never return it, and gallery edits keep hidden photos off the public API', async () => {
  const db = openDatabase(':memory:');
  try {
    const { request, enroll, signIn, records, key } = harness(db);
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    const input = { recipients: 'one@example.com\ntwo@example.com', sender: 'sender@gmail.com', password: 'fake fake fake fake' };
    assert.equal((await request('staff/mail', input, owner)).status, 200);
    const preferences = await (await request('staff/mail', undefined, owner)).json();
    assert.deepEqual(preferences.recipients, ['one@example.com', 'two@example.com']);
    assert.equal(preferences.password, undefined);
    assert.notEqual(records.get('settings', 'mail').password, 'fakefakefakefake');
    assert.equal((await staffMailEnv(records, key, {})).SMTP_PASSWORD, 'fakefakefakefake');
    const album = await (await request('album')).json();
    assert.ok(!album.photos.some(image => image.id === 'original-0'));
    const clubface = album.photos.find(image => image.src === '/assets/academy-clubface.webp');
    assert.equal(clubface.id, 'original-10');
    const photo = { ...clubface, hidden: true };
    assert.equal((await request('staff/photos', photo, owner)).status, 200);
    assert.ok(!(await (await request('album')).json()).photos.some(image => image.id === photo.id));
    assert.ok((await (await request('staff/photos', undefined, owner)).json()).photos.some(image => image.id === photo.id && image.hidden));
  } finally { db.close(); }
});
