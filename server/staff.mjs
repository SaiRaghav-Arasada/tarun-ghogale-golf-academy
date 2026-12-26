import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createStaffAuth, ownerEmail, seal, unseal, validStaffPassword } from './staff-auth.mjs';
import { catalog } from './catalog.mjs';
import { json } from './responses.mjs';

const defaultAlbum = JSON.parse(readFileSync(new URL('../database/album.json', import.meta.url), 'utf8'));
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const categories = new Set(['On the course', 'Coaching', 'Community']);
const idPattern = /^[\w-]{1,100}$/;
const photoPath = /^\/api\/photos\/([a-f0-9-]{36})$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short' });
const maxImageBytes = 600_000;
const nextVersion = () => randomBytes(16).toString('hex');
const clean = (value, limit) => typeof value === 'string' && value.length <= limit ? value.trim() : null;
const emailOf = value => {
  const email = clean(value, 254)?.toLowerCase();
  return emailPattern.test(email ?? '') ? email : null;
};
const error = (message, status = 422) => json({ error: message }, status);

function range(url) {
  const now = new Date();
  const today = dayFormat.format(now);
  const horizon = dayFormat.format(new Date(now.valueOf() + 90 * 86_400_000));
  const from = url.searchParams.get('from') || today;
  const through = url.searchParams.get('through') || horizon;
  if (!datePattern.test(from) || !datePattern.test(through) || from > through ||
      Date.parse(through) - Date.parse(from) > 91 * 86_400_000 ||
      !Number.isFinite(Date.parse(from)) || !Number.isFinite(Date.parse(through))) return null;
  return { from, through, limit: 92 };
}

async function slots(records, days, isPublic) {
  const rows = await records.list('calendar', days);
  return rows.flatMap(day => day.slots.filter(slot => !isPublic ||
    (slot.start > Date.now() && ['available', 'booked'].includes(slot.state)))
    .map(slot => isPublic ? { id: slot.id, date: day.id, start: slot.start, end: slot.end, state: slot.state }
      : { ...slot, date: day.id }));
}

function validAppointmentUrl(value) {
  if (typeof value !== 'string' || !value) return value === '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'calendar.google.com' &&
      /\/appointments\/schedules\/[A-Za-z0-9_-]+/.test(url.pathname) && value.length <= 2000;
  } catch { return false; }
}

async function publishSlot(records, actor, input) {
  const { date, time, duration } = input;
  if (typeof date !== 'string' || !datePattern.test(date) || typeof time !== 'string' ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !Number.isInteger(duration) || duration < 10 || duration > 120) return error('Choose a date, time and duration between 10 and 120 minutes.');
  const startMinute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  if (startMinute < 9 * 60 || startMinute + duration > 17 * 60) return error('Discussion times must be between 9 AM and 5 PM India time.');
  const start = Date.parse(date + 'T' + time + ':00+05:30');
  const end = start + duration * 60_000;
  if (!Number.isFinite(start) || dayFormat.format(new Date(start)) !== date ||
      dayFormat.format(new Date(end - 1)) !== date || start <= Date.now() ||
      start > Date.now() + 90 * 86_400_000) return error('Choose a future time within 90 days. The slot must fit within one day.');
  const result = await records.change('calendar', date, day => {
    const prior = day?.slots ?? [];
    if (prior.some(slot => slot.state !== 'cancelled' && start < slot.end && end > slot.start)) return {};
    const slot = { id: randomUUID(), start, end, state: 'available', updatedBy: actor.email };
    return { value: { slots: [...prior, slot].sort((a, b) => a.start - b.start) }, result: slot };
  });
  return result ? json({ slot: result }, 201) : error('That time overlaps another slot.', 409);
}

async function changeSlot(records, date, id, apply) {
  return records.change('calendar', date, day => {
    const slot = day?.slots.find(entry => entry.id === id);
    if (!slot) return { result: { missing: true } };
    const change = apply(slot, day.slots);
    if (!change.value) return { result: change.result };
    return { value: { slots: day.slots.map(entry => entry.id === id ? change.value : entry) }, result: change.result };
  });
}

async function bookSlot(records, input, calendar) {
  const name = clean(input.name, 80);
  const email = emailOf(input.email);
  const phoneSource = clean(input.phone, 32) ?? '';
  const phone = phoneSource.replace(/[ ().-]/g, '');
  const { date, id, requestId } = input;
  if (!name || !email || !/^\+?\d{7,15}$/.test(phone) ||
      !datePattern.test(date) || !idPattern.test(id) || typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(requestId)) {
    return error('Select a time and provide your name, email and phone number.');
  }
  if (id.startsWith('gc-')) {
    if (!calendar) return error('Google Calendar booking is not available right now. Please send the enquiry and the academy will follow up.', 503);
    try {
      const result = await calendar.bookSlot(records, { ...input, name, email, phone, date, id, requestId });
      return result ? json(result, result.replay ? 200 : 201)
        : error('That time is no longer available. Please choose another time.', 409);
    } catch (cause) {
      return error(cause.message || 'Google Calendar could not add this appointment. Please try again.', 503);
    }
  }
  const result = await changeSlot(records, date, id, (slot, all) => {
    if (slot.booking?.requestId === requestId && slot.state === 'booked') {
      const booking = slot.booking;
      return booking.email === email && booking.name === name && booking.phone === phone
        ? { result: { reference: booking.reference, start: slot.start, end: slot.end, replay: true } } : {};
    }
    if (slot.state !== 'available' || slot.start <= Date.now() || all.some(other =>
      other.id !== slot.id && (other.state === 'booked' || other.state === 'pending' && other.pendingUntil > Date.now()) &&
      other.start < slot.end && other.end > slot.start)) return {};
    const reference = 'DISC-' + randomBytes(8).toString('hex').toUpperCase();
    return { value: { ...slot, state: 'booked', booking: { name, email, phone, reference, requestId, at: Date.now() } },
      result: { reference, start: slot.start, end: slot.end } };
  });
  if (!result?.reference) return error('That time is no longer available. Please choose another slot.', 409);
  return json({ reference: result.reference, start: result.start, end: result.end }, result.replay ? 200 : 201);
}

async function manageSlot(records, actor, input, calendar) {
  const { date, id, action } = input;
  const reason = clean(input.reason ?? '', 200);
  if (!datePattern.test(date) || !idPattern.test(id) || reason === null) return error('Invalid slot or note.');
  if (action === 'cancel') {
    const current = (await records.get('calendar', date))?.slots?.find(slot => slot.id === id);
    if (current?.state === 'booked' && current.googleEventId) {
      if (!calendar) return error('Google Calendar is unavailable.', 503);
      try { await calendar.deleteEvent(current.googleEventId, current.googleConnectionId); }
      catch (cause) { return error(cause.message || 'Google Calendar could not cancel the appointment.', 503); }
    }
  }
  const result = await changeSlot(records, date, id, (slot, all) => {
    let state;
    if (action === 'block' && slot.state === 'available') state = 'blocked';
    if (action === 'complete' && slot.state === 'booked') state = 'completed';
    if (action === 'cancel' && ['booked', 'available', 'blocked'].includes(slot.state)) state = 'cancelled';
    if (action === 'reopen' && ['blocked', 'cancelled'].includes(slot.state) && slot.start > Date.now() &&
        !all.some(other => other.id !== id && other.state !== 'cancelled' && slot.start < other.end && slot.end > other.start)) state = 'available';
    if (!state) return {};
    return { value: { ...slot, state, reason, booking: state === 'available' ? null : slot.booking ?? null, updatedBy: actor.email },
      result: { state } };
  });
  return result?.state ? json(result) : error('This slot can no longer be changed that way.', 409);
}

function photoMetadata(input) {
  const title = clean(input.title, 100);
  const alt = clean(input.alt, 180);
  const description = clean(input.description ?? '', 400);
  const { category, order } = input;
  if (!title || !alt || description === null || !categories.has(category) ||
      !Number.isInteger(order) || order < -9999 || order > 9999 || typeof input.hidden !== 'boolean') return null;
  const { focusX = null, focusY = null } = input;
  if (![focusX, focusY].every(value => value === null ||
      Number.isInteger(value) && value >= 0 && value <= 100)) return null;
  if ((focusX === null) !== (focusY === null)) return null;
  return { title, alt, description, category, order, hidden: input.hidden, focusX, focusY };
}

function publicPhoto({ id, src, title, alt, description, category, date, post, order, hidden, focusX, focusY }) {
  return { id, src, title, alt, description, category, date, post, order, hidden, focusX, focusY };
}

async function photoResponse(records, id, staff) {
  const info = await records.get('photo-info', id);
  const file = info && (staff || !info.hidden) ? await records.get('photo-data', id) : null;
  if (!file) return error('Photo not found.', 404);
  return new Response(Buffer.from(file.image, 'base64'), { headers: {
    'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'"
  } });
}

async function uploadedPhotos(records) {
  const photos = [];
  let from = '';
  // Both stores use an inclusive lower bound. Resume at the first unused ID.
  while (true) {
    const page = await records.list('photo-info', { from, limit: 500 });
    if (page.length < 500) return photos.concat(page);
    from = page.pop().id;
    photos.push(...page);
  }
}

async function album(records, showHidden) {
  const [custom, overrides] = await Promise.all([
    uploadedPhotos(records), records.list('album-overrides', { limit: defaultAlbum.length })
  ]);
  const updates = new Map(overrides.map(photo => [photo.id, photo]));
  const original = defaultAlbum.map((photo, index) => {
    const id = 'original-' + index;
    return { order: index, hidden: false, ...photo, id, ...updates.get(id) };
  });
  return [...original, ...custom].filter(photo => showHidden || !photo.hidden)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)).map(publicPhoto);
}

async function managePhoto(records, actor, input) {
  const details = photoMetadata(input);
  if (!details) return error('Enter a title, alternative text, category and valid display order.');
  if (input.id) {
    const original = /^original-(0|[1-9]\d*)$/.exec(input.id);
    const kind = original && defaultAlbum[Number(original[1])] ? 'album-overrides' : 'photo-info';
    if (kind === 'photo-info' && (!idPattern.test(input.id) || !await records.get(kind, input.id))) return error('Photo not found.', 404);
    await records.change(kind, input.id, current => ({ value: { ...current, ...details, updatedBy: actor.email } }));
    return json({ id: input.id });
  }
  const source = input.image;
  if (typeof source !== 'string' || source.length > maxImageBytes * 4 / 3 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(source)) {
    return error('Select a JPEG image under 600 KB.');
  }
  const bytes = Buffer.from(source, 'base64');
  if (bytes.length < 32 || bytes.length > maxImageBytes || bytes.readUInt16BE(0) !== 0xffd8 ||
      bytes[2] !== 0xff || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return error('Select a valid JPEG image.');
  const id = randomUUID();
  await records.change('photo-data', id, () => ({ value: { image: source } }));
  try {
    await records.change('photo-info', id, () => ({ value: { ...details, date: dayFormat.format(new Date()),
      src: '/api/photos/' + id, updatedBy: actor.email } }));
  } catch (err) {
    await records.change('photo-data', id, () => ({ value: null }));
    throw err;
  }
  return json({ id }, 201);
}

async function updateProgram(records, actor, input) {
  const program = catalog.find(entry => entry.id === input.id);
  const name = clean(input.name, 75);
  const introduction = clean(input.introduction, 600);
  const description = clean(input.description, 260);
  const duration = input.duration === '' ? null : Number(input.duration);
  if (!program || !name || !introduction || !description ||
      (duration !== null && (!Number.isInteger(duration) || duration < 10 || duration > 180))) {
    return error('Provide a name, description and introduction. Optional duration must be 10–180 minutes.');
  }
  await records.change('catalog', program.id, () => ({
    value: { name, description, introduction, duration, updatedBy: actor.email }
  }));
  return json({ saved: true });
}

export async function staffMailEnv(records, key, env = process.env) {
  if (!key) return env;
  const settings = await records.get('settings', 'mail');
  if (!settings) return env;
  const smtp = settings.password ? {
    SMTP_USER: settings.sender, SMTP_FROM: settings.sender, SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '587',
    SMTP_PASSWORD: unseal(key, settings.password, 'smtp-password')
  } : {};
  return { ...env, ...smtp, ENQUIRY_EMAIL_TO: settings.recipients.join(',') };
}

async function updateMail(records, key, actor, input) {
  const raw = clean(input.recipients, 2000);
  const recipients = raw?.split(/[,\n]/).filter(value => value.trim()).map(emailOf) ?? [];
  const sender = input.sender ? emailOf(input.sender) : null;
  const password = clean(input.password ?? '', 128)?.replace(/\s/g, '');
  if (!recipients.length || recipients.length > 10 || recipients.some(recipient => !recipient)) return error('Enter up to 10 valid recipient addresses.');
  if ((input.sender || input.password) && (!sender || !/^[a-z0-9]{16}$/i.test(password ?? ''))) {
    return error('Enter the Google account email and its 16-character app password together.');
  }
  const sealed = sender ? seal(key, password, 'smtp-password') : null;
  await records.change('settings', 'mail', current => ({ value: {
    ...current, recipients: [...new Set(recipients)],
    ...(sealed ? { sender, password: sealed } : {}), updatedBy: actor.email, updatedAt: Date.now()
  } }));
  return json({ saved: true });
}

export function createStaffApi(records, key, { secure = false, calendar } = {}) {
  const auth = key ? createStaffAuth(records, key, secure) : null;
  return async function staffApi(request, target) {
    const { pathname: path } = target;
    const method = request.method;
    if (method === 'GET' && path === '/api/slots') {
      const days = range(target);
      if (!days) return error('Choose a valid date range.');
      const current = await calendar?.publicSlots(days.from, days.through);
      return json({ slots: current ?? await slots(records, days, true), calendarConnected: current !== null && current !== undefined });
    }
    if (method === 'GET' && path === '/api/calendar-config') {
      const config = await records.get('settings', 'calendar');
      return json({ bookingUrl: config?.bookingUrl ?? '' });
    }
    if (method === 'GET' && path === '/api/album') return json({ photos: await album(records, false) });
    const photo = method === 'GET' && photoPath.exec(path);
    if (photo) return photoResponse(records, photo[1], false);
    if (method !== 'GET' && (method !== 'POST' || request.headers.get('x-academy-client') !== 'web' ||
        !/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? ''))) {
      return error('This request is not allowed.', 403);
    }
    let input = {};
    if (method === 'POST') {
      try { input = await request.json(); } catch { return error('Invalid request data.', 400); }
      if (!input || typeof input !== 'object' || Array.isArray(input)) return error('Invalid request data.', 400);
    }
    if (method === 'POST' && path === '/api/bookings') return bookSlot(records, input, calendar);
    if (!auth) return error('Staff access has not been configured.', 503);

    if (method === 'POST' && path === '/api/staff/apply') {
      const email = emailOf(input.email);
      const name = email === ownerEmail ? 'Academy owner' : clean(input.name, 100);
      const reason = email === ownerEmail ? 'Owner enrollment' : clean(input.reason, 500);
      if (!email || !name || !reason) return error('Enter your name, email and reason for requesting access.');
      await auth.requestAccess(email, name, reason);
      return json({ message: 'If eligible, you’ll receive a verification code. Check your inbox in a minute.' }, 202);
    }
    if (method === 'POST' && path === '/api/staff/verify') {
      if (!validStaffPassword(input.password)) return error('Use a password with at least 15 characters.');
      const email = emailOf(input.email);
      const state = email ? await auth.verifyAccess(email, input.code, input.password) : false;
      if (!state) return error('That email or verification code could not be verified.');
      return json({ message: state === 'active' ? 'Your password is ready. Sign in to continue.'
        : 'Your email is verified. An admin will review your request.' });
    }
    if (method === 'POST' && path === '/api/staff/sign-in') {
      const email = emailOf(input.email);
      const session = email ? await auth.signIn(email, input.password) : null;
      return session ? json({ signedIn: true }, 200, { 'Set-Cookie': session })
        : error('Unable to sign in with those details.', 401);
    }
    const actor = await auth.current(request);
    if (!actor) return error('Sign in to continue.', 401);
    if (method === 'POST' && path === '/api/staff/sign-out') return json({}, 200, { 'Set-Cookie': await auth.signOut(request) });
    if (method === 'GET' && path === '/api/staff/session') return json(actor);
    // The same staff roles that manage the album may preview unpublished uploads.
    if (method === 'GET' && path.startsWith('/api/staff/photos/')) {
      const preview = photoPath.exec(path.replace('/api/staff/photos/', '/api/photos/'));
      return preview ? photoResponse(records, preview[1], true) : error('Photo not found.', 404);
    }
    if (!actor.power && !['enquiries', 'photos', 'programs'].includes(path.slice('/api/staff/'.length))) {
      return error('Power Admin access is required.', 403);
    }
    if (method === 'GET' && path === '/api/staff/enquiries') {
      const after = target.searchParams.get('after');
      if (after && !idPattern.test(after)) return error('Invalid page cursor.', 400);
      const page = await records.enquiries(after, 51);
      const visible = page.slice(0, 50).map(row => {
        if (actor.power) return row;
        const { discussion_start, discussion_end, discussion_reference, ...enquiry } = row;
        return enquiry;
      });
      return json({ enquiries: visible, next: page.length > 50 ? page[49].id : null });
    }
    if (method === 'POST' && path === '/api/staff/enquiries') {
      const note = clean(input.note, 3000);
      if (!idPattern.test(input.id) || !['new', 'contacted', 'closed'].includes(input.status) || note === null) return error('Invalid status or note.');
      return await records.updateEnquiry(input.id, input.status, note) ? json({ saved: true }) : error('Enquiry not found.', 404);
    }
    if (method === 'GET' && path === '/api/staff/slots') {
      const days = range(target);
      if (!days) return error('Choose a valid date range.');
      const [current, status] = await Promise.all([slots(records, days, false), calendar?.status(request.url)]);
      const result = { slots: current, googleCalendar: status ?? { configured: false, connected: false, workingDays: [] } };
      if (status?.connected) {
        try {
          result.availability = await calendar.publicSlots(days.from, days.through);
          if (!result.availability) throw new Error('Disconnected');
        } catch {
          // Keep saved appointments accessible during a free/busy outage.
          result.availabilityError = 'Could not check Google Calendar. Try Show slots again.';
        }
      }
      return json(result);
    }
    if (method === 'POST' && path === '/api/staff/slots') {
      return input.action === 'publish' ? publishSlot(records, actor, input) : manageSlot(records, actor, input, calendar);
    }
    if (method === 'POST' && path === '/api/staff/calendar-config') {
      if (!validAppointmentUrl(input.bookingUrl)) return error('Paste a Google Calendar appointment schedule URL from the Website embed option, or leave blank to disable online booking.');
      await records.change('settings', 'calendar', () => ({ value: { bookingUrl: input.bookingUrl, updatedBy: actor.email, updatedAt: Date.now() } }));
      return json({ saved: true });
    }
    if (method === 'GET' && path === '/api/staff/google-calendar') {
      return json(calendar ? await calendar.status(request.url) : { configured: false, connected: false, connectedEmail: null, workingDays: [] });
    }
    if (method === 'POST' && path === '/api/staff/google-calendar') {
      if (!calendar) return error('Google Calendar is not ready because the settings encryption key is missing.', 503);
      try { await calendar.saveCredentials(input, actor.email); }
      catch (reason) { return error(reason.message); }
      return json(await calendar.status(request.url));
    }
    if (method === 'POST' && path === '/api/staff/google-calendar/connect') {
      if (!calendar) return error('Google Calendar is not ready because the settings encryption key is missing.', 503);
      try {
        const connection = await calendar.startConnect(request.url, { email: actor.email, sessionId: auth.sessionId(request), confirmed: input.confirmed === true });
        return json({ url: connection.url }, 200, { 'Set-Cookie': connection.cookie });
      } catch (reason) { return error(reason.message); }
    }
    if (method === 'POST' && path === '/api/staff/google-calendar/disconnect') {
      if (!calendar) return error('Google Calendar is not ready.', 503);
      if (input.confirmed !== true) return error('Confirm the calendar handover first.', 409);
      await calendar.disconnect(actor.email);
      return json({ saved: true });
    }
    if (method === 'GET' && path === '/api/staff/photos') return json({ photos: await album(records, true) });
    if (method === 'POST' && path === '/api/staff/photos') return managePhoto(records, actor, input);
    if (method === 'POST' && path === '/api/staff/programs') return updateProgram(records, actor, input);
    if (method === 'GET' && path === '/api/staff/mail') {
      const current = await records.get('settings', 'mail');
      return json({ recipients: current?.recipients ?? (process.env.ENQUIRY_EMAIL_TO ?? ownerEmail).split(','),
        sender: current?.sender ?? process.env.SMTP_USER ?? '', hasCustomSender: Boolean(current?.password) });
    }
    if (method === 'POST' && path === '/api/staff/mail') return updateMail(records, key, actor, input);
    if (method === 'GET' && path === '/api/staff/accounts') {
      const accounts = await records.list('staff', { limit: 1000 });
      return json({ accounts: accounts.filter(row => row.status !== 'verifying' && (actor.power || row.status === 'pending'))
        .map(({ id, name, reason, requestedAt, verifiedAt, status, decidedBy, decidedAt, power, resetPending }) =>
          ({ email: id, name, reason, requestedAt, verifiedAt, status, decidedBy, decidedAt, resetPending: Boolean(resetPending), power: Boolean(power), owner: id === ownerEmail })) });
    }
    if (method === 'POST' && path === '/api/staff/accounts') {
      const email = emailOf(input.email);
      const { action } = input;
      if (!email || email === ownerEmail || !['approve', 'decline', 'reset', 'revoke', 'promote', 'demote', 'restore'].includes(action)) return error('Invalid account action.');
      if (!actor.owner && ['reset', 'promote', 'demote', 'restore'].includes(action)) return error('Only the owner can perform that action.', 403);
      if (action === 'revoke' && !actor.power) return error('Power Admin access is required to suspend accounts.', 403);
      const changed = await records.change('staff', email, prior => {
        const pending = ['approve', 'decline'].includes(action);
        const requiredState = pending ? 'pending' : action === 'restore' ? 'revoked' : 'active';
        if (!prior?.verifiedAt || prior.status !== requiredState || (!actor.owner && prior.power)) return {};
        const status = { decline: 'declined', revoke: 'revoked' }[action] ?? 'active';
        const power = action === 'promote' || (action !== 'demote' && Boolean(prior.power));
        const next = { ...prior, status, power, enabled: status === 'active' && !prior.resetPending,
          version: nextVersion(), decidedBy: actor.email, decidedAt: Date.now() };
        if (action === 'reset') return { value: auth.resetStaffRecord(email, next), result: true };
        if (action === 'revoke') {
          const { resetPending, mailType, mailAt, code, ...revoked } = next;
          return { value: revoked, result: true };
        }
        return { value: next, result: true };
      });
      return changed ? json({ saved: true }) : error('That request is no longer eligible for this action.', 409);
    }
    return error('Unknown staff endpoint.', 404);
  };
}
