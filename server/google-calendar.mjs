import { createHash, randomBytes } from 'node:crypto';
import { seal, unseal } from './staff-auth.mjs';

export const calendarScopes = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned'
];

const timeZone = 'Asia/Kolkata';
const defaultWorkingDays = [1, 2, 3, 4, 5, 6];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' });
const dateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'
});
const utc = (date, time) => Date.parse(`${date}T${time}:00+05:30`);
const dateHash = value => createHash('sha256').update(value).digest('hex');
const bookingEventId = requestId => 'g' + dateHash(requestId);
const jsonHeaders = { 'Content-Type': 'application/json' };

function localDate(value) {
  const parts = Object.fromEntries(dateParts.formatToParts(value).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dateStep(value, days) {
  return new Date(utc(value, '12:00') + days * 86_400_000);
}

function validRange(from, through) {
  return datePattern.test(from ?? '') && datePattern.test(through ?? '') &&
    Number.isFinite(utc(from, '12:00')) && Number.isFinite(utc(through, '12:00')) &&
    from <= through && utc(through, '12:00') - utc(from, '12:00') <= 91 * 86_400_000;
}

async function responseJson(response) {
  let body;
  try { body = await response.json(); } catch { body = {}; }
  return { response, body };
}

export function createGoogleCalendar(records, key, {
  fetchImpl = fetch, clock = () => Date.now(),
  clientId = process.env.ACADEMY_GOOGLE_CLIENT_ID ?? '',
  clientSecret = process.env.ACADEMY_GOOGLE_CLIENT_SECRET ?? ''
} = {}) {
  let busyCache = { key: '', until: 0, intervals: [] };

  const withRuntime = stored => {
    if (stored?.useSavedClient || !clientId || !clientSecret) return stored;
    return { ...stored, clientId, clientSecret: seal(key, clientSecret, 'gcal-client-secret') };
  };
  const get = async () => withRuntime(await records.get('settings', 'google-calendar'));
  const update = fn => records.change('settings', 'google-calendar', fn);
  const connectionId = settings => settings?.connectionId ?? 'legacy';
  const revision = settings => settings?.revision ?? null;
  const retire = (stored, active) => {
    const retired = stored?.retired ?? {};
    if (!active?.tokens) return retired;
    return { ...retired, [connectionId(active)]: {
      clientId: active.clientId ?? '', clientSecret: active.clientSecret ?? null,
      tokens: active.tokens, email: active.email ?? null
    } };
  };
  const notify = (stored, email, action) => {
    const notice = { email, action, at: clock() };
    return { notice, noticesToSend: [...(stored?.noticesToSend ?? []), { ...notice, id: randomBytes(16).toString('hex') }] };
  };
  const eventCalendar = (settings, id) => {
    const previous = settings?.retired?.[id];
    if (settings?.tokens && (connectionId(settings) === id || previous?.email === settings.email)) return settings;
    return previous;
  };

  const decryptSecret = settings => settings?.clientSecret ? unseal(key, settings.clientSecret, 'gcal-client-secret') : '';
  const decryptTokens = settings => settings?.tokens ? JSON.parse(unseal(key, settings.tokens, 'gcal-tokens')) : null;

  const refreshedTokens = new Map();
  async function tokenSet(settings, force = false) {
    const tokens = refreshedTokens.get(settings?.tokens) ?? decryptTokens(settings);
    if (!tokens?.refreshToken) return null;
    if (!force && tokens.accessToken && tokens.expiresAt > clock() + 60_000) return tokens;
    const refresh = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: settings.clientId, client_secret: decryptSecret(settings),
        refresh_token: tokens.refreshToken, grant_type: 'refresh_token' }), signal: AbortSignal.timeout(10_000)
    });
    const { response, body } = await responseJson(refresh);
    if (!response.ok || !body.access_token) {
      throw new Error('Google Calendar authorization has expired. Reconnect it from the staff Calendar panel.');
    }
    const next = { ...tokens, accessToken: body.access_token, expiresAt: clock() + body.expires_in * 1000 };
    if (refreshedTokens.size >= 16) refreshedTokens.clear();
    refreshedTokens.set(settings.tokens, next);
    return next;
  }

  async function googleFetch(path, options, settings, force = false) {
    if (!settings?.tokens) throw new Error('Google Calendar is not connected.');
    const tokens = await tokenSet(settings, force);
    const response = await fetchImpl('https://www.googleapis.com/calendar/v3/' + path, {
      ...options,
      headers: { Authorization: 'Bearer ' + tokens.accessToken, ...options.headers },
      signal: AbortSignal.timeout(12_000)
    });
    if (response.status === 401 && !force) return googleFetch(path, options, settings, true);
    const { response: result, body } = await responseJson(response);
    if (!result.ok) throw new Error(result.status === 401
      ? 'Google Calendar authorization has expired. Reconnect it from the staff Calendar panel.'
      : 'Google Calendar could not complete that request. Try again in a moment.');
    return body;
  }

  async function freeBusy(from, through, settings) {
    if (!validRange(from, through)) throw new Error('Choose a date range of up to 91 days.');
    const cacheKey = (settings.connectionId ?? settings.email ?? 'legacy') + ':' + from + ':' + through;
    if (busyCache.key === cacheKey && busyCache.until > clock()) return busyCache.intervals;
    const end = localDate(dateStep(through, 1));
    const body = await googleFetch('freeBusy', {
      method: 'POST', headers: jsonHeaders,
      body: JSON.stringify({ timeMin: new Date(utc(from, '00:00')).toISOString(),
        timeMax: new Date(utc(end, '00:00')).toISOString(), timeZone,
        items: [{ id: 'primary' }] })
    }, settings);
    const calendar = body.calendars?.primary;
    if (!calendar || calendar.errors?.length) throw new Error('Google Calendar could not check the primary calendar.');
    const intervals = (calendar.busy ?? []).map(interval => ({ start: Date.parse(interval.start), end: Date.parse(interval.end) }))
      .filter(interval => Number.isFinite(interval.start) && Number.isFinite(interval.end));
    busyCache = { key: cacheKey, until: clock() + 20_000, intervals };
    return intervals;
  }

  async function publicSlots(from, through, settings) {
    settings ??= await get();
    if (!settings?.tokens) return null;
    const busy = await freeBusy(from, through, settings);
    const workDays = new Set(settings.workingDays ?? defaultWorkingDays);
    const recordsByDate = new Map((await records.list('calendar', { from, through, limit: 92 })).map(row => [row.id, row.slots ?? []]));
    const now = clock();
    const slots = [];
    for (let cursor = utc(from, '12:00'); cursor <= utc(through, '12:00'); cursor += 86_400_000) {
      const date = dayFormat.format(cursor);
      const weekday = new Date(utc(date, '12:00')).getUTCDay();
      if (!workDays.has(weekday)) continue;
      const existing = recordsByDate.get(date) ?? [];
      for (let minute = 9 * 60; minute + 30 <= 17 * 60; minute += 30) {
        const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
        const start = utc(date, time);
        const end = start + 30 * 60_000;
        const reserved = existing.some(item =>
          (item.state === 'booked' || item.state === 'blocked' || item.state === 'pending' && item.pendingUntil > now) &&
          start < item.end && end > item.start);
        if (start <= now || busy.some(interval => interval.start < end && interval.end > start) || reserved) continue;
        const id = `gc-${date.replaceAll('-', '')}-${time.replace(':', '')}`;
        slots.push({ id, date, start, end, state: 'available' });
      }
    }
    return slots;
  }

  async function startConnect(requestUrl, actor) {
    const active = await get();
    if (actor && active?.tokens && !actor.confirmed) throw new Error('Confirm the calendar handover first.');
    const settings = active?.pendingClient ?? active;
    if (!settings?.clientId || !settings?.clientSecret) throw new Error('Add the Google OAuth web client credentials first.');
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(32).toString('base64url');
    const hash = createHash('sha256').update(verifier).digest('base64url');
    const redirectUri = new URL('/oauth/google/calendar/callback', requestUrl).toString();
    await records.change('calendar-oauth-state', dateHash(state), () => ({ value: {
      stateHash: dateHash(state), verifier, redirectUri, revision: revision(active),
      actor: actor?.email ?? null, sessionId: actor?.sessionId ?? null, expiresAt: clock() + 10 * 60_000
    } }));
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.search = new URLSearchParams({ client_id: settings.clientId, redirect_uri: redirectUri,
      response_type: 'code', scope: calendarScopes.join(' '), access_type: 'offline', prompt: 'select_account consent',
      include_granted_scopes: 'true', state, code_challenge: hash, code_challenge_method: 'S256' }).toString();
    return { url: authUrl.toString(), cookie: `gcal_oauth_state=${state}; Path=/oauth/google/calendar/callback; Max-Age=600; HttpOnly; SameSite=Lax${new URL(requestUrl).protocol === 'https:' ? '; Secure' : ''}` };
  }

  async function finishConnect(requestUrl, request, authorize) {
    const url = new URL(requestUrl);
    const state = url.searchParams.get('state');
    const cookie = request.headers.get('cookie')?.match(/(?:^|;\s*)gcal_oauth_state=([A-Za-z0-9_-]{40,60})(?:;|$)/)?.[1];
    const clearCookie = 'gcal_oauth_state=; Path=/oauth/google/calendar/callback; Max-Age=0; HttpOnly; SameSite=Lax' +
      (url.protocol === 'https:' ? '; Secure' : '');
    if (!state || state !== cookie) return { redirect: '/admin?calendar=failed', cookie: clearCookie };
    const stateId = dateHash(state);
    const savedState = await records.change('calendar-oauth-state', stateId, current =>
      current?.stateHash === stateId && current.expiresAt > clock() ? { value: null, result: current } : { value: null });
    if (!savedState || url.searchParams.has('error') || !url.searchParams.get('code')) {
      return { redirect: '/admin?calendar=failed', cookie: clearCookie };
    }
    if (authorize && !(await authorize(savedState.sessionId))) return { redirect: '/admin?calendar=failed', cookie: clearCookie };
    const active = await get();
    const settings = active?.pendingClient ?? active;
    if (savedState.revision !== revision(active) || !settings?.clientId || !settings?.clientSecret) return { redirect: '/admin?calendar=failed', cookie: clearCookie };
    try {
      const exchanged = await fetchImpl('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: settings.clientId, client_secret: decryptSecret(settings),
          code: url.searchParams.get('code'), code_verifier: savedState.verifier,
          grant_type: 'authorization_code', redirect_uri: savedState.redirectUri }), signal: AbortSignal.timeout(10_000)
      });
      const { response, body } = await responseJson(exchanged);
      if (!response.ok || !body.access_token || !body.refresh_token) throw new Error('Token exchange failed.');
      const profileResponse = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + body.access_token }, signal: AbortSignal.timeout(10_000)
      });
      const profile = await profileResponse.json();
      if (!profileResponse.ok || !profile.email || profile.email_verified !== true) throw new Error('Google identity verification failed.');
      const required = calendarScopes.filter(scope => !['openid', 'email'].includes(scope));
      const granted = (body.scope ?? '').split(' ');
      if (required.some(scope => !granted.includes(scope))) throw new Error('Calendar permissions were not granted.');
      const tokens = { accessToken: body.access_token, refreshToken: body.refresh_token,
        expiresAt: clock() + body.expires_in * 1000 };
      if (authorize && !(await authorize(savedState.sessionId))) throw new Error('Staff access changed.');
      const nextId = randomBytes(16).toString('hex');
      const changed = await update(stored => {
        if (revision(stored) !== savedState.revision) return {};
        const { pendingClient, ...prior } = stored ?? {};
        return { value: { ...prior, ...(pendingClient ? { ...pendingClient, useSavedClient: true } : {}), retired: retire(stored, active),
          tokens: seal(key, JSON.stringify(tokens), 'gcal-tokens'), email: profile.email,
          connectionId: nextId, revision: nextId, connectedAt: new Date(clock()).toISOString(),
          ...notify(stored, savedState.actor, active?.tokens ? 'changed the booking calendar' : 'connected the booking calendar')
        }, result: true };
      });
      if (!changed) throw new Error('Calendar settings changed.');
      busyCache = { key: '', until: 0, intervals: [] };
      return { redirect: '/admin?calendar=connected', cookie: clearCookie };
    } catch {
      return { redirect: '/admin?calendar=failed', cookie: clearCookie };
    }
  }

  async function insertBooking(slot, booking, settings) {
    const eventId = bookingEventId(booking.requestId);
    const payload = {
      id: eventId, summary: 'Golf discussion · ' + booking.name,
      description: 'Discussion booking reference: ' + booking.reference,
      visibility: 'private', start: { dateTime: new Date(slot.start).toISOString(), timeZone },
      end: { dateTime: new Date(slot.end).toISOString(), timeZone },
      attendees: [{ email: booking.email, displayName: booking.name }],
      extendedProperties: { private: { academyBookingReference: booking.reference, academyRequestId: booking.requestId } }
    };
    const response = await fetchImpl('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all', {
      method: 'POST', headers: { Authorization: 'Bearer ' + (await tokenSet(settings)).accessToken,
        'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(12_000)
    });
    if (response.status === 409) {
      const existing = await googleFetch('calendars/primary/events/' + eventId, {}, settings);
      if (existing.extendedProperties?.private?.academyRequestId === booking.requestId) return eventId;
    } else if (response.ok) return eventId;
    throw new Error('Google Calendar could not add this appointment. Please choose another time or try again.');
  }

  async function bookSlot(recordsApi, input) {
    const { date, id, requestId } = input;
    if (!datePattern.test(date ?? '') || !uuidPattern.test(requestId ?? '') ||
        !new RegExp(`^gc-${date.replaceAll('-', '')}-\\d{4}$`).test(id ?? '')) return null;
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const phone = typeof input.phone === 'string' ? input.phone.trim().replace(/[ ().-]/g, '') : '';
    const existingDay = await recordsApi.get('calendar', date);
    const retry = existingDay?.slots?.find(row => row.id === id && row.booking?.requestId === requestId &&
      (row.state === 'booked' || row.state === 'pending' && row.pendingUntil > clock()));
    if (retry && (retry.booking.name !== name || retry.booking.email !== email || retry.booking.phone !== phone)) return null;
    if (retry?.state === 'booked') return { reference: retry.booking.reference, start: retry.start, end: retry.end, replay: true };
    const active = await get();
    busyCache.until = 0;
    const selected = retry ?? (await publicSlots(date, date, active))?.find(row => row.id === id) ?? null;
    if (!selected) return null;
    if (!name || name.length > 80 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) ||
        !/^\+?\d{7,15}$/.test(phone)) return null;
    const reference = 'DISC-' + randomBytes(8).toString('hex').toUpperCase();
    const reservation = await recordsApi.change('calendar', date, day => {
      const prior = day?.slots ?? [];
      const existing = prior.find(row => row.id === id);
      if (existing?.booking?.requestId === requestId &&
          (existing.state === 'booked' || existing.state === 'pending' && existing.pendingUntil > clock())) {
        const b = existing.booking;
        return b.name === name && b.email === email && b.phone === phone
          ? { result: { slot: existing, replay: existing.state === 'booked' } } : {};
      }
      if (prior.some(row => (row.state === 'booked' || row.state === 'blocked' || row.state === 'pending' && row.pendingUntil > clock()) &&
          row.start < selected.end && row.end > selected.start)) return {};
      const booking = { name, email, phone, reference, requestId, at: clock() };
      const pending = { ...selected, googleConnectionId: connectionId(active), state: 'pending', pendingUntil: clock() + 10 * 60_000, booking };
      return { value: { slots: [...prior.filter(row => row.id !== id), pending].sort((a, b) => a.start - b.start) },
        result: { slot: pending, replay: false } };
    });
    if (!reservation?.slot) return null;
    if (reservation.slot.state === 'booked') return { reference: reservation.slot.booking.reference,
      start: reservation.slot.start, end: reservation.slot.end, replay: true };
    const original = eventCalendar(await get(), reservation.slot.googleConnectionId ?? 'legacy');
    if (!original) throw new Error('The booking calendar changed. Please choose a time again.');
    const eventId = await insertBooking(reservation.slot, reservation.slot.booking, original);
    await recordsApi.change('calendar', date, day => {
      const prior = day?.slots ?? [];
      const current = prior.find(row => row.id === id);
      if (!current || current.booking?.requestId !== requestId || current.state !== 'pending') return {};
      return { value: { slots: prior.map(row => row.id === id ? { ...row, state: 'booked', pendingUntil: null,
        googleEventId: eventId, confirmedAt: clock() } : row) }, result: true };
    });
    return { reference: reservation.slot.booking.reference, start: reservation.slot.start, end: reservation.slot.end };
  }

  async function deleteEvent(eventId, id = 'legacy') {
    const settings = eventCalendar(await get(), id);
    const tokens = await tokenSet(settings);
    if (!tokens?.accessToken) throw new Error('Reconnect Google Calendar before cancelling this appointment.');
    const response = await fetchImpl('https://www.googleapis.com/calendar/v3/calendars/primary/events/' + encodeURIComponent(eventId) + '?sendUpdates=all', {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + tokens.accessToken }, signal: AbortSignal.timeout(12_000)
    });
    if (!response.ok && response.status !== 404 && response.status !== 410) throw new Error('Google Calendar could not cancel the appointment. Check access to the original calendar.');
    busyCache = { key: '', until: 0, intervals: [] };
  }

  return {
    defaultWorkingDays,
    status: async requestUrl => {
      const current = await get();
      const next = current?.pendingClient ?? current;
      return { configured: Boolean(next?.clientId && next?.clientSecret), pendingClient: Boolean(current?.pendingClient),
        notice: current?.notice ?? null, connectedEmail: current?.email ?? null,
        connected: Boolean(current?.tokens && current?.email), workingDays: current?.workingDays ?? defaultWorkingDays,
        redirectUri: new URL('/oauth/google/calendar/callback', requestUrl).toString() };
    },
    async saveCredentials(input, actor = null) {
      const { workingDays } = input;
      if (workingDays !== undefined && (!Array.isArray(workingDays) || !workingDays.length ||
          workingDays.some(day => !Number.isInteger(day) || day < 0 || day > 6))) {
        throw new Error('Choose at least one working day.');
      }
      const id = typeof input.clientId === 'string' ? input.clientId.trim() : '';
      const secret = typeof input.clientSecret === 'string' ? input.clientSecret.trim() : '';
      if (id || secret) {
        if (!/^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) || secret.length < 8 || secret.length > 256) {
          throw new Error('Enter a valid Google OAuth web client ID and client secret together.');
        }
      } else if (!workingDays && input.discardPending !== true) throw new Error('No settings to save.');
      const pending = id ? { clientId: id, clientSecret: seal(key, secret, 'gcal-client-secret') } : null;
      await update(stored => {
        const next = { ...stored, revision: randomBytes(16).toString('hex') };
        if (workingDays) next.workingDays = [...new Set(workingDays)].sort((a, b) => a - b);
        if (pending || input.discardPending === true) {
          next.pendingClient = pending;
          Object.assign(next, notify(stored, actor, pending ? 'prepared new Google app settings' : 'discarded the pending Google app settings'));
        }
        return { value: next };
      });
    },
    startConnect,
    finishConnect,
    publicSlots,
    bookSlot,
    deleteEvent,
    disconnect: async actor => {
      await update(stored => {
        const active = withRuntime(stored);
        if (!active?.tokens) return {};
        return { value: { ...stored, retired: retire(stored, active),
          tokens: null, email: null, connectedAt: null, connectionId: null,
          revision: randomBytes(16).toString('hex'), ...notify(stored, actor, 'disconnected the booking calendar') } };
      });
      busyCache = { key: '', until: 0, intervals: [] };
    }
  };
}
