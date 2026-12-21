import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../server/database.mjs';
import { createApi } from '../server/api.mjs';
import { sqliteRecords } from '../server/records.mjs';

const base = 'http://localhost';
const sample = { name: 'Test Golfer', email: 'GOLFER@example.com', phone: '+1 (202) 555-0146', experience: 'beginner', goal: 'consistency', programId: 'private', message: 'Saturday morning' };
function post(data = sample, key = randomUUID()) {
  return new Request(base + '/api/enquiries', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(data) });
}
test('catalog is seeded and enquiries survive server restart; a retry returns the original reference', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'academy-test-'));
  const file = join(dir, 'test.sqlite');
  let db = openDatabase(file);
  try {
    const api = createApi(db);
    const catalog = await (await api(new Request(base + '/api/programs'))).json();
    assert.deepEqual(catalog.programs.map(p => p.id), ['foundations', 'private', 'group']);
    const key = randomUUID();
    const [first, concurrent] = await Promise.all([api(post(sample, key)), api(post(sample, key))]);
    assert.deepEqual([first.status, concurrent.status].sort(), [200, 201]);
    const receipt = await first.json();
    assert.match(receipt.reference, /^TG-[A-F0-9]{16}$/);
    assert.deepEqual(await concurrent.json(), receipt);
    db.close();
    db = openDatabase(file);
    const restarted = createApi(db);
    assert.deepEqual(await (await restarted(post(sample, key))).json(), receipt);
    assert.deepEqual(await (await restarted(post({ ...sample, phone: '+12025550146' }, key))).json(), receipt);
    assert.equal((await restarted(post({ ...sample, phone: '+12025550147' }, key))).status, 409);
    assert.equal((await restarted(post({ ...sample, message:'Other details' }, key))).status, 409);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, 1);
    assert.equal(db.prepare('SELECT email FROM enquiries').get().email, 'golfer@example.com');
    assert.equal(db.prepare('SELECT phone FROM enquiries').get().phone, '+12025550146');
    assert.equal(db.prepare('SELECT experience FROM enquiries').get().experience, 'beginner');
    assert.equal(db.prepare('SELECT goal FROM enquiries').get().goal, 'consistency');
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('invalid submissions never write a row and personal enquiry records are not publicly listed', async () => {
  const db = openDatabase(':memory:');
  try {
    const api = createApi(db);
    for (const fields of [{...sample, name:' '},{...sample, email:'bad'},{...sample, email:'x,<x@example.com>'},{...sample, programId:'missing'}, {...sample,message:'a'.repeat(701)}, null]) {
      assert.equal((await api(post(fields))).status, 422);
    }
    for (const phone of ['12', 'call-me', '1234567890123456', '123+4567890', null, 2025550146]) {
      const invalid = await api(post({ ...sample, phone }));
      assert.equal(invalid.status, 422);
      assert.equal((await invalid.json()).field, 'phone');
    }
    for (const experience of ['expert', '', null, 4]) {
      const invalid = await api(post({ ...sample, experience }));
      assert.equal(invalid.status, 422);
      assert.equal((await invalid.json()).field, 'experience');
    }
    for (const goal of ['swing-surgeon', 3]) {
      assert.equal((await api(post({ ...sample, goal }))).status, 422);
    }
    assert.equal((await api(post(sample, 'bad-key'))).status, 400);
    assert.equal((await api(new Request(base + '/api/enquiries'))).status, 405);
    assert.equal((await api(new Request(base + '/api/other'))).status, 404);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, 0);
    assert.equal((await api(post({...sample,programId:null}))).status, 201);
  } finally { db.close(); }
});

test('a discussion booking is tied to the enquiry contact and appears in the protected staff record', async () => {
  const db = openDatabase(':memory:');
  try {
    const records = sqliteRecords(db);
    const requestId = randomUUID();
    const start = Date.parse('2026-12-02T10:00:00+05:30');
    await records.change('calendar', '2026-12-02', () => ({ value: { slots: [{
      id: 'gc-20261202-1000', start, end: start + 30 * 60_000, state: 'booked',
      booking: { name: 'Test Golfer', email: 'golfer@example.com', phone: '+12025550146', reference: 'DISC-BOOKED', requestId }
    }] } }));
    const api = createApi(db, undefined, records);
    const key = randomUUID();
    const payload = { ...sample, email: 'golfer@example.com', discussion: { date: '2026-12-02', id: 'gc-20261202-1000', requestId } };
    assert.equal((await api(post({ ...payload, discussion: { ...payload.discussion, requestId: randomUUID() } }, randomUUID()))).status, 409);
    const response = await api(post(payload, key));
    assert.equal(response.status, 201);
    const { reference } = await response.json();
    const row = (await records.enquiries(null, 10)).find(entry => entry.reference === reference);
    assert.equal(row.discussion_start, start);
    assert.equal(row.discussion_end, start + 30 * 60_000);
    assert.equal(row.discussion_reference, 'DISC-BOOKED');
  } finally { db.close(); }
});

test('the phone migration preserves enquiries and retries created without a number', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'academy-migration-'));
  const file = join(dir, 'test.sqlite');
  const key = randomUUID();
  let db = new DatabaseSync(file);
  try {
    db.exec(readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../database/enquiry-email.sql', import.meta.url), 'utf8'));
    db.exec('PRAGMA user_version = 2');
    db.prepare('INSERT INTO enquiries (reference, request_key, name, email, message) VALUES (?, ?, ?, ?, ?)')
      .run('TG-LEGACY', key, 'Old Golfer', 'old@example.com', '');
    db.close();
    db = openDatabase(file);
    const result = await createApi(db)(post({ name: 'Old Golfer', email: 'old@example.com' }, key));
    assert.equal(result.status, 200);
    assert.equal((await result.json()).reference, 'TG-LEGACY');
    assert.equal(db.prepare('SELECT phone FROM enquiries').get().phone, null);
    assert.equal(db.prepare('SELECT experience FROM enquiries').get().experience, null);
    assert.equal(db.prepare('SELECT count(*) AS total FROM enquiry_email').get().total, 1);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
