import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/database.mjs';
import { createApi } from '../server/api.mjs';

const base = 'http://localhost';
const sample = { name: 'Test Golfer', email: 'GOLFER@example.com', programId: 'private', message: 'Saturday morning' };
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
    assert.equal((await restarted(post({ ...sample, message:'Other details' }, key))).status, 409);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, 1);
    assert.equal(db.prepare('SELECT email FROM enquiries').get().email, 'golfer@example.com');
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('invalid submissions never write a row and personal enquiry records are not publicly listed', async () => {
  const db = openDatabase(':memory:');
  try {
    const api = createApi(db);
    for (const fields of [{...sample, name:' '},{...sample, email:'bad'},{...sample, programId:'missing'}, {...sample,message:'a'.repeat(701)}, null]) {
      assert.equal((await api(post(fields))).status, 422);
    }
    assert.equal((await api(post(sample, 'bad-key'))).status, 400);
    assert.equal((await api(new Request(base + '/api/enquiries'))).status, 405);
    assert.equal((await api(new Request(base + '/api/other'))).status, 404);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n, 0);
    assert.equal((await api(post({...sample,programId:null}))).status, 201);
  } finally { db.close(); }
});
