import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable, Writable } from 'node:stream';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { createHandler } from '../server/http.mjs';

async function dispatch(handler, method, url, body = '', headers = {}) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), { method, url, headers });
  const result = new Writable({
    write(chunk, _encoding, callback) {
      this.body += chunk.toString();
      callback();
    }
  });
  Object.assign(result, {
    headers: {}, status: 200, body: '', headersSent: false,
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    writeHead(status, headers = {}) {
      this.status = status;
      this.headersSent = true;
      for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
      return this;
    }
  });
  await handler(req, result);
  return result;
}
test('HTTP handler serves only web assets and persists a browser-shaped request', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'golf-http-'));
  const db = openDatabase(':memory:');
  try {
    writeFileSync(join(dir, 'index.html'), '<script src="/app.js"></script>');
    writeFileSync(join(dir, 'staff.html'), '<script src="/staff.js"></script>');
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'assets', 'album-photo.webp'), 'photo');
    writeFileSync(join(dir, 'assets', 'first-tee.mp4'), '0123456789');
    const webAppFiles = {
      'app.js': 'text/javascript; charset=utf-8',
      'staff.js': 'text/javascript; charset=utf-8',
      'staff.css': 'text/css; charset=utf-8',
      'manifest.webmanifest': 'application/manifest+json',
      'service-worker.js': 'text/javascript; charset=utf-8',
      'app-icon-180.png': 'image/png',
      'app-icon-192.png': 'image/png',
      'app-icon-512.png': 'image/png',
      'offline.html': 'text/html; charset=utf-8'
    };
    for (const name of Object.keys(webAppFiles)) writeFileSync(join(dir, name), 'fixture');
    const handle = createHandler(db, pathToFileURL(dir + sep));
    const home = await dispatch(handle, 'GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.headers['content-type'], /^text\/html/);
    assert.match(home.body, /app\.js/);
    assert.equal(home.headers['cache-control'], 'no-cache');
    for (const path of ['/about', '/about/']) {
      const about = await dispatch(handle, 'GET', path + '?from=old-link');
      assert.equal(about.status, 302);
      assert.equal(about.headers.location, '/?from=old-link#coach');
    }
    for (const route of ['programs', 'gallery', 'contact']) {
      const document = '<title>' + route + '</title>';
      writeFileSync(join(dir, route + '.html'), document);
      for (const path of ['/' + route, '/' + route + '/']) {
        const page = await dispatch(handle, 'GET', path);
        assert.equal(page.status, 200);
        assert.equal(page.body, document);
      }
      assert.equal((await dispatch(handle, 'GET', '/' + route + '.html')).status, 404);
    }
    assert.equal((await dispatch(handle, 'GET', '/unknown-page')).status, 404);
    const staff = await dispatch(handle, 'GET', '/admin');
    assert.equal(staff.status, 200);
    assert.match(staff.body, /staff\.js/);
    assert.equal(staff.headers['x-robots-tag'], 'noindex');
    assert.equal((await dispatch(handle, 'GET', '/staff.html')).status, 404);
    assert.equal((await dispatch(handle, 'HEAD', '/')).body, '');
    assert.equal((await dispatch(handle, 'GET', '/data/academy.sqlite')).status, 404);
    for (const [name, type] of Object.entries(webAppFiles)) {
      const response = await dispatch(handle, 'GET', '/' + name);
      assert.equal(response.status, 200);
      assert.equal(response.headers['content-type'], type);
      if (name.endsWith('.webmanifest') || name === 'service-worker.js') {
        assert.equal(response.headers['cache-control'], 'no-cache');
      }
    }
    const photo = await dispatch(handle, 'GET', '/assets/album-photo.webp');
    assert.equal(photo.status, 200);
    assert.equal(photo.headers['content-type'], 'image/webp');
    const video = '/assets/first-tee.mp4';
    const partial = await dispatch(handle, 'GET', video, '', { range: 'bytes=2-4' });
    assert.equal(partial.status, 206);
    assert.equal(partial.body, '234');
    assert.equal(partial.headers['content-range'], 'bytes 2-4/10');
    const unsatisfiable = await dispatch(handle, 'GET', video, '', { range: 'bytes=11-' });
    assert.equal(unsatisfiable.status, 416);
    assert.equal(unsatisfiable.headers['content-range'], 'bytes */10');
    const videoHead = await dispatch(handle, 'HEAD', video);
    assert.equal(videoHead.headers['content-length'], 10);
    assert.equal(videoHead.body, '');
    const programs = await dispatch(handle, 'GET', '/api/programs');
    assert.equal(JSON.parse(programs.body).programs.length, 3);
    const headers = { 'content-type':'application/json', 'idempotency-key':randomUUID() };
    const saved = await dispatch(handle, 'POST', '/api/enquiries', JSON.stringify({ name:'Test Player', email:'test@example.com', experience:'new', goal:'start', programId:'group' }), headers);
    assert.equal(saved.status, 201);
    assert.equal(db.prepare('SELECT program_id FROM enquiries WHERE reference=?').get(JSON.parse(saved.body).reference).program_id, 'group');
    assert.equal((await dispatch(handle,'POST','/api/enquiries','x'.repeat(18000),headers)).status,413);
    assert.equal((await dispatch(handle,'POST','/api/enquiries','{',headers)).status,400);
    assert.equal((await dispatch(handle,'POST','/api/enquiries','{}')).status,415);
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('Google OAuth callback keeps the public HTTPS host behind the Cloud Run proxy', async () => {
  const db = openDatabase(':memory:');
  let callbackUrl;
  let callbackRequestUrl;
  try {
    const calendar = { finishConnect: async (url, request) => {
      callbackUrl = url.toString();
      callbackRequestUrl = request.url;
      return { redirect: '/admin?calendar=failed', cookie: 'gcal_oauth_state=; Path=/oauth/google/calendar/callback; Max-Age=0; HttpOnly; SameSite=Lax; Secure' };
    } };
    const handle = createHandler(db, undefined, undefined, { key: randomUUID(), calendar });
    const response = await dispatch(handle, 'GET', '/oauth/google/calendar/callback?error=denied', '', {
      host: 'golf-academy-865049396527.asia-south1.run.app', 'x-forwarded-proto': 'https'
    });
    assert.equal(callbackUrl, 'https://golf-academy-865049396527.asia-south1.run.app/oauth/google/calendar/callback?error=denied');
    assert.equal(callbackRequestUrl, callbackUrl);
    assert.equal(response.status, 302);
    assert.match(response.headers['set-cookie'], /; Secure$/);
  } finally { db.close(); }
});

test('Caddie collects visitor-supplied contact details and limits model requests', async () => {
  const db = openDatabase(':memory:');
  let calls = 0;
  let lastContext;
  let time = Date.UTC(2026, 11, 7, 12);
  try {
    const handle = createHandler(db, undefined, undefined, { caddie: {
      now: () => time,
      classify: async (text, draftContext) => {
        calls++;
        lastContext = draftContext;
        if (text === 'What are the fees?') return { intent: 'fees' };
        if (text === 'Yes') return { intent: 'join' };
        if (text === 'Unknown intent') return { intent: 'submit' };
        if (text.startsWith('मी')) return { experience: 'new', name: 'Test Golfer', phone: '+910000000001',
          language: 'mr', reply: 'तुमचा ईमेल पत्ता काय आहे?', reviewLabel: 'चौकशी तपासा' };
        return { experience: 'new', goal: 'short-game', program: 'other', party: 'solo', name: 'Test Golfer', email: 'golfer@example.com', phone: '+910000000001' };
      }
    } });
    const headers = { 'content-type': 'application/json', 'x-academy-client': 'web' };
    const ask = (text, context) => dispatch(handle, 'POST', '/api/caddie', JSON.stringify({ text, ...context }), headers);
    const contact = await ask('I’m Test Golfer, golfer@example.com, +91 00000 00001.');
    assert.deepEqual(JSON.parse(contact.body).contact, {
      name: 'Test Golfer', email: 'golfer@example.com', phone: '+910000000001'
    });
    const marathi = await ask('मी Test Golfer. माझा फोन +९१ ००००० ००००१.', { language: 'hi', knownContact: ['name', 'private value'] });
    assert.deepEqual(lastContext, { question: null, language: 'hi', knownContact: ['name'], preferences: {} });
    assert.deepEqual(JSON.parse(marathi.body), { preferences: { experience: 'new' }, language: 'mr',
      reply: 'तुमचा ईमेल पत्ता काय आहे?', reviewLabel: 'चौकशी तपासा', contact: { name: 'Test Golfer', phone: '+910000000001' } });
    const first = await ask('Own', { question: 'party', preferences: { experience: 'new', goal: 'start', name: 'Test Golfer' } });
    assert.equal(first.status, 200);
    assert.deepEqual(lastContext, { question: 'party', preferences: { experience: 'new', goal: 'start' }, language: 'en', knownContact: [] });
    assert.deepEqual(JSON.parse(first.body), { preferences: { experience: 'new', goal: 'short-game', party: 'solo' }, language: 'en' });
    assert.equal(JSON.parse((await ask('What are the fees?')).body).intent, 'fees');
    const join = await ask('Yes', { question: 'interest', browsing: true, goalAsked: true, knownContact: ['email', 'invalid'] });
    assert.equal(JSON.parse(join.body).intent, 'join');
    assert.deepEqual(lastContext, { question: 'interest', browsing: true, goalAsked: true, language: 'en', knownContact: ['email'], preferences: {} });
    assert.equal(JSON.parse((await ask('Unknown intent')).body).intent, undefined);
    for (let index = 6; index < 10; index++) assert.ok(JSON.parse((await ask('Putting')).body).preferences);
    assert.deepEqual(JSON.parse((await ask('Putting')).body), { preferences: null });
    assert.equal(calls, 10);
    time += 60000;
    assert.ok(JSON.parse((await ask('Putting')).body).preferences);
    assert.equal(calls, 11);
    assert.equal(db.prepare('SELECT count(*) AS total FROM enquiries').get().total, 0);
  } finally { db.close(); }
});
