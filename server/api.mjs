import { randomBytes } from 'node:crypto';

export const bodyLimit = 16384;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

function readFields(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const { name, email, programId = null, message = '' } = input;
  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') return null;
  if (programId !== null && (typeof programId !== 'string' || !programId || programId.length > 64)) return null;
  const fields = { name: name.trim(), email: email.trim().toLowerCase(), programId, message: message.trim() };
  if (!fields.name || fields.name.length > 80 || fields.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) || fields.message.length > 700) return null;
  return fields;
}

export function createApi(db) {
  const catalog = db.prepare('SELECT id, name, detail FROM programs ORDER BY position');
  const exists = db.prepare('SELECT id FROM programs WHERE id = ?');
  const lookup = db.prepare('SELECT reference, name, email, program_id, message FROM enquiries WHERE request_key = ?');
  const insert = db.prepare(`INSERT INTO enquiries (reference, request_key, name, email, program_id, message)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING`);

  return async function handleApi(request) {
    const path = new URL(request.url).pathname;
    if (path === '/api/programs') {
      if (request.method !== 'GET') return json({ error: 'Use GET for the program catalog.' }, 405, { Allow: 'GET' });
      const programs = catalog.all().map(({ id, name, detail }) => ({ id, name, ...JSON.parse(detail) }));
      return json({ programs });
    }
    if (path !== '/api/enquiries') return json({ error: 'Unknown API route.' }, 404);
    if (request.method !== 'POST') return json({ error: 'Use POST to submit an enquiry.' }, 405, { Allow: 'POST' });
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return json({ error: 'Send the enquiry as JSON.' }, 415);
    }
    const key = request.headers.get('idempotency-key');
    if (!uuid.test(key || '')) return json({ error: 'A valid request key is required.' }, 400);
    const text = await request.text();
    if (Buffer.byteLength(text) > bodyLimit) return json({ error: 'The enquiry is too long.' }, 413);
    let input;
    try { input = JSON.parse(text); } catch { return json({ error: 'The request contains invalid JSON.' }, 400); }
    const fields = readFields(input);
    if (!fields) return json({ error: 'Enter your name, a valid email, and a message of up to 700 characters.' }, 422);
    const { name, email, programId, message } = fields;
    if (programId !== null && !exists.get(programId)) return json({ error: 'Choose an available program.' }, 422);

    const reference = 'TG-' + randomBytes(8).toString('hex').toUpperCase();
    const saved = insert.run(reference, key, name, email, programId, message);
    if (saved.changes) return json({ reference }, 201);
    const prior = lookup.get(key);
    if (prior.name !== name || prior.email !== email || prior.program_id !== programId || prior.message !== message) {
      return json({ error: 'This request key has already been used for a different enquiry.' }, 409);
    }
    return json({ reference: prior.reference });
  };
}
