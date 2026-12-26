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

function harness(db, calendar) {
  const records = sqliteRecords(db);
  const key = randomBytes(32);
  const handler = createStaffApi(records, key, { secure: true, calendar });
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

test('hidden uploads are previewable only by signed-in staff, including after re-hiding', async () => {
  const db = openDatabase(':memory:');
  try {
    const { enroll, signIn, request } = harness(db);
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    await enroll(regular1);
    await request('staff/accounts', { email: regular1, action: 'approve' }, owner);
    const admin = await signIn(regular1);
    const bytes = Buffer.concat([Buffer.from([255, 216, 255]), Buffer.alloc(40), Buffer.from([255, 217])]);
    const fields = { title: 'Practice', alt: 'Test golf ball', description: '', category: 'Coaching', order: 7, hidden: true };
    const upload = await request('staff/photos', { ...fields, image: bytes.toString('base64') }, admin);
    assert.equal(upload.status, 201);
    const { id } = await upload.json();
    const preview = 'staff/photos/' + id;
    const visible = async () => (await (await request('album')).json()).photos.some(photo => photo.id === id);
    assert.equal((await request(preview)).status, 401);
    for (const cookie of [admin, owner]) {
      const response = await request(preview, undefined, cookie);
      assert.equal(response.headers.get('content-type'), 'image/jpeg');
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    }
    for (const focus of [{ focusX: -1, focusY: 50 }, { focusX: 101, focusY: 80 }, { focusX: 0 }]) {
      assert.equal((await request('staff/photos', { ...fields, id, ...focus }, admin)).status, 422);
    }
    for (const hidden of [true, false, true]) {
      assert.equal((await request('staff/photos', { ...fields, id, hidden, focusX: 0, focusY: 80 }, admin)).status, 200);
      assert.equal(await visible(), !hidden);
      if (!hidden) {
        const row = (await (await request('album')).json()).photos.find(photo => photo.id === id);
        assert.deepEqual([row.focusX, row.focusY], [0, 80]);
      }
      assert.equal((await request('photos/' + id)).status, hidden ? 404 : 200);
      const { photos } = await (await request('staff/photos', undefined, admin)).json();
      assert.equal(photos.find(photo => photo.id === id).hidden, hidden);
    }
    await request('staff/accounts', { email: regular1, action: 'revoke' }, owner);
    assert.equal((await request(preview, undefined, admin)).status, 401);
  } finally { db.close(); }
});

test('editing program text preserves variable length and excludes staff metadata from public details', async () => {
  const db = openDatabase(':memory:');
  try {
    const { enroll, signIn, request, records } = harness(db);
    const { programDetails } = await import('../server/catalog.mjs');
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    const fields = { id: 'private', name: 'Individual lessons', description: 'Individual lesson', introduction: 'Practice with a coach.' };
    for (const duration of ['', '50']) {
      assert.equal((await request('staff/programs', { ...fields, duration }, owner)).status, 200);
      const result = (await programDetails(records)).find(item => item.id === fields.id);
      assert.equal(result.name, fields.name);
      assert.equal(result.duration, duration === '' ? null : 50);
      assert.equal(Object.hasOwn(result, 'updatedBy'), false);
    }
    assert.equal((await request('staff/programs', { ...fields, duration: 181 }, owner)).status, 422);
  } finally { db.close(); }
});

test('album includes uploads beyond the first storage page without repeating the boundary', async () => {
  const db = openDatabase(':memory:');
  try {
    const { records, request, enroll, signIn } = harness(db);
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    for (let index = 0; index < 501; index++) {
      const id = String(index).padStart(36, '0');
      await records.change('photo-info', id, () => ({ value: {
        src: '/api/photos/' + id, title: 'Fixture', order: index, hidden: index === 500
      } }));
    }
    const { photos } = await (await request('staff/photos', undefined, owner)).json();
    const uploads = photos.filter(row => row.src.startsWith('/api/photos/'));
    assert.equal(uploads.length, 501);
    assert.equal(new Set(uploads.map(row => row.id)).size, 501);
    assert.equal(uploads.at(-1).hidden, true);
    const album = await (await request('album')).json();
    assert.equal(album.photos.filter(row => row.src.startsWith('/api/photos/')).length, 500);
  } finally { db.close(); }
});

test('Show slots checks the requested Google dates and distinguishes failure from an empty calendar', async () => {
  const db = openDatabase(':memory:');
  try {
    const calendar = {
      status: async () => ({ connected: true }),
      publicSlots: async (from, through) => {
        assert.equal(from, through);
        if (from === '2027-01-02') return [];
        if (from === '2027-01-03') throw new Error('Provider failure');
        return [{ date: from, state: 'available', id: 'fixture' }];
      }
    };
    const { enroll, signIn, request } = harness(db, calendar);
    await enroll(ownerEmail);
    const owner = await signIn(ownerEmail);
    const find = async date => (await request('staff/slots?from=' + date + '&through=' + date, undefined, owner)).json();
    const first = await find('2027-01-01');
    assert.equal(first.availability[0].date, '2027-01-01');
    assert.deepEqual(first.slots, []);
    assert.deepEqual((await find('2027-01-02')).availability, []);
    const failure = await find('2027-01-03');
    assert.match(failure.availabilityError, /Google Calendar/);
    assert.equal(failure.availability, undefined);
    assert.equal((await request('staff/slots?from=2027-01-03&through=2027-01-01', undefined, owner)).status, 422);
  } finally { db.close(); }
});
