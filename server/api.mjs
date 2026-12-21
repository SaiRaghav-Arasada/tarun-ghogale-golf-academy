import { randomBytes } from 'node:crypto';
import { programDetails } from './catalog.mjs';
import { experiences, focuses } from '../shared/enquiry.js';
import { json } from './responses.mjs';

export const bodyLimit = 16384;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const emailAddress = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const experienceIds = new Set(experiences.map(([id]) => id));
const goalIds = new Set(focuses.map(([id]) => id));


function readFields(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const { name, email, programId = null, message = '' } = input;
  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') return null;
  if (programId !== null && (typeof programId !== 'string' || !programId || programId.length > 64)) return null;
  const fields = { name: name.trim(), email: email.trim().toLowerCase(), programId, message: message.trim() };
  if (!fields.name || fields.name.length > 80 || fields.email.length > 254 ||
      !emailAddress.test(fields.email) || fields.message.length > 700) return null;
  return fields;
}

function normalizePhone(value) {
  if (typeof value !== 'string' || value.length > 32) return null;
  const trimmed = value.trim();
  if (!/^\+?[0-9 ().-]+$/.test(trimmed)) return null;
  const phone = trimmed.replace(/[ ().-]/g, '');
  return /^\+?\d{7,15}$/.test(phone) ? phone : null;
}

function sqliteEnquiries(db) {
  const catalog = db.prepare('SELECT id, name, detail FROM programs ORDER BY position');
  const exists = db.prepare('SELECT id FROM programs WHERE id = ?');
  const lookup = db.prepare('SELECT reference, name, email, phone, experience, goal, program_id, message, discussion_start, discussion_end, discussion_reference FROM enquiries WHERE request_key = ?');
  const insert = db.prepare(`INSERT INTO enquiries (reference, request_key, name, email, phone, experience, goal, program_id, message, discussion_start, discussion_end, discussion_reference)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING`);

  return {
    programs: () => catalog.all().map(({ id, name, detail }) => ({ id, name, ...JSON.parse(detail) })),
    hasProgram: id => Boolean(exists.get(id)),
    save(key, reference, { name, email, phone, experience, goal, programId, message,
      discussionStart = null, discussionEnd = null, discussionReference = null }) {
      const saved = insert.run(reference, key, name, email, phone, experience, goal, programId, message, discussionStart, discussionEnd, discussionReference);
      if (saved.changes) return { created: true, enquiry: { reference } };
      return { created: false, enquiry: lookup.get(key) };
    }
  };
}

export function createApi(db, store = sqliteEnquiries(db), records) {
  return async function handleApi(request) {
    const path = new URL(request.url).pathname;
    if (path === '/api/programs') {
      if (request.method !== 'GET') return json({ error: 'Use GET for the program catalog.' }, 405, { Allow: 'GET' });
      const programs = store.programs();
      return json({ programs: records ? await programDetails(records, programs) : programs });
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
    const phone = input.phone === undefined ? null : normalizePhone(input.phone);
    if (input.phone !== undefined && !phone) {
      return json({ error: 'Enter a phone number using 7 to 15 digits.', field: 'phone' }, 422);
    }
    const experience = input.experience === undefined ? null : input.experience;
    if (input.experience !== undefined && (typeof experience !== 'string' || !experienceIds.has(experience))) {
      return json({ error: 'Choose the option that best describes your golf experience.', field: 'experience' }, 422);
    }
    const goal = input.goal === '' || input.goal == null ? null : input.goal;
    if (goal !== null && (typeof goal !== 'string' || !goalIds.has(goal))) {
      return json({ error: 'Choose one of the listed lesson focuses.', field: 'goal' }, 422);
    }
    const { name, email, programId, message } = fields;
    if (programId !== null && !store.hasProgram(programId)) return json({ error: 'Choose an available program.' }, 422);

    let discussion = { discussionStart: null, discussionEnd: null, discussionReference: null };
    if (input.discussion != null) {
      const booking = input.discussion;
      if (!records || !booking || typeof booking !== 'object' || !datePattern.test(booking.date ?? '') ||
          typeof booking.id !== 'string' || booking.id.length > 100 || !uuid.test(booking.requestId ?? '')) {
        return json({ error: 'Choose an available discussion time, or leave it blank.' }, 422);
      }
      const day = await records.get('calendar', booking.date);
      const slot = day?.slots?.find(row => row.id === booking.id && row.state === 'booked' && row.booking?.requestId === booking.requestId);
      if (!slot || slot.booking.email !== email || slot.booking.name !== name || slot.booking.phone !== phone) {
        return json({ error: 'The discussion booking could not be matched to these contact details.' }, 409);
      }
      discussion = { discussionStart: slot.start, discussionEnd: slot.end, discussionReference: slot.booking.reference };
    }

    const reference = 'TG-' + randomBytes(8).toString('hex').toUpperCase();
    const { created, enquiry: prior } = await store.save(key, reference, { ...fields, phone, experience, goal, ...discussion });
    if (created) return json({ reference: prior.reference }, 201);
    if (prior.name !== name || prior.email !== email || (prior.phone ?? null) !== phone ||
        prior.program_id !== programId || prior.message !== message ||
        (prior.experience ?? null) !== experience || (prior.goal ?? null) !== goal ||
        (prior.discussion_reference ?? null) !== discussion.discussionReference) {
      return json({ error: 'This request key has already been used for a different enquiry.' }, 409);
    }
    return json({ reference: prior.reference });
  };
}
