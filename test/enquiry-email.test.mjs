import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createApi } from '../server/api.mjs';
import { openDatabase } from '../server/database.mjs';
import { formatEnquiryEmail, startEnquiryEmail } from '../server/enquiry-email.mjs';

test('the enquiry email keeps visitor input as text in its HTML and plain text versions', () => {
  const email = formatEnquiryEmail({
    reference: 'TG-TEST', name: 'Player & Friend', email: 'sample@example.com',
    phone: '+12025550146', experience: 'improver', goal: 'short-game',
    discussion_start: Date.parse('2026-12-01T10:00:00+05:30'), discussion_end: Date.parse('2026-12-01T10:30:00+05:30'), discussion_reference: 'DISC-TEST',
    program: 'Private Coaching', message: '<img src="visitor-url">\r\nSaturday, please.',
    created_at: '2026-11-29T08:00:00Z'
  });
  assert.match(email.html, /Player &amp; Friend/);
  assert.match(email.html, /&lt;img src=&quot;visitor-url&quot;&gt;<br>Saturday, please/);
  assert.doesNotMatch(email.html, /<img/);
  assert.match(email.html, /Short game and putting/);
  assert.match(email.text, /Phone: \+12025550146/);
  assert.match(email.text, /Discussion booking: .*DISC-TEST/);
  assert.match(email.html, /DISC-TEST/);
  assert.match(email.text, /<img src="visitor-url">/);
});

test('a saved enquiry queues one notification with the selected program', async () => {
  const db = openDatabase(':memory:');
  try {
    const api = createApi(db);
    const key = randomUUID();
    const sendRequest = () => api(new Request('http://localhost/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({
        name: 'Sample Player', email: 'sample@example.com', phone: '+1 (202) 555-0146', experience: 'improver', goal: 'short-game', programId: 'group', message: 'Saturday please'
      })
    }));
    const first = await sendRequest();
    const { reference } = await first.json();
    assert.equal(first.status, 201);
    assert.equal((await sendRequest()).status, 200);
    assert.equal(db.prepare('SELECT count(*) AS total FROM enquiry_email').get().total, 1);

    const sent = [];
    const stop = startEnquiryEmail(db, async enquiry => sent.push(enquiry));
    await stop();

    assert.equal(sent.length, 1);
    assert.equal(sent[0].reference, reference);
    assert.equal(sent[0].email, 'sample@example.com');
    assert.equal(sent[0].phone, '+12025550146');
    assert.equal(sent[0].experience, 'improver');
    assert.equal(sent[0].goal, 'short-game');
    assert.equal(sent[0].program, 'Small Group Lessons');
    assert.equal(sent[0].message, 'Saturday please');
    assert.ok(db.prepare('SELECT sent_at FROM enquiry_email WHERE reference = ?').get(reference).sent_at);
  } finally {
    db.close();
  }
});
