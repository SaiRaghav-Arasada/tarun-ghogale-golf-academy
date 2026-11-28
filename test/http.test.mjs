import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { createHandler } from '../server/http.mjs';

async function dispatch(handler, method, url, body = '', headers = {}) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), { method, url, headers });
  const result = {
    headers: {}, status: 200,
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    writeHead(status, headers = {}) {
      this.status = status;
      for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
      return this;
    },
    end(value) { this.body = value?.toString() || ''; }
  };
  await handler(req, result);
  return result;
}
test('HTTP handler serves only web assets and persists a browser-shaped request', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'golf-http-'));
  const db = openDatabase(':memory:');
  try {
    writeFileSync(join(dir, 'index.html'), '<title>Academy</title>');
    const handle = createHandler(db, pathToFileURL(dir + sep));
    const home = await dispatch(handle, 'GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.headers['content-type'], /^text\/html/);
    assert.equal((await dispatch(handle, 'HEAD', '/')).body, '');
    assert.equal((await dispatch(handle, 'GET', '/data/academy.sqlite')).status, 404);
    const programs = await dispatch(handle, 'GET', '/api/programs');
    assert.equal(JSON.parse(programs.body).programs.length, 3);
    const headers = { 'content-type':'application/json', 'idempotency-key':randomUUID() };
    const saved = await dispatch(handle, 'POST', '/api/enquiries', JSON.stringify({ name:'Test Player', email:'test@example.com', programId:'group' }), headers);
    assert.equal(saved.status, 201);
    assert.equal(db.prepare('SELECT program_id FROM enquiries WHERE reference=?').get(JSON.parse(saved.body).reference).program_id, 'group');
    assert.equal((await dispatch(handle,'POST','/api/enquiries','x'.repeat(18000),headers)).status,413);
    assert.equal((await dispatch(handle,'POST','/api/enquiries','{',headers)).status,400);
    assert.equal((await dispatch(handle,'POST','/api/enquiries','{}')).status,415);
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});
