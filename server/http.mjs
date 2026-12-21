import { bodyLimit, createApi } from './api.mjs';
import { sqliteRecords } from './records.mjs';
import { createStaffApi } from './staff.mjs';
import { createStaffAuth, readSettingsKey } from './staff-auth.mjs';
import { createGoogleCalendar } from './google-calendar.mjs';
import { createCaddie } from './caddie.mjs';

import { serveStatic } from './static.mjs';

export function createHandler(db, publicRoot = new URL('../dist/', import.meta.url), store, settings = {}) {
  const records = store?.records ?? sqliteRecords(db);
  const key = settings.key ?? readSettingsKey(process.env.ACADEMY_SETTINGS_KEY);
  const calendar = settings.calendar ?? (key ? createGoogleCalendar(records, key) : null);
  const secure = settings.secure ?? Boolean(process.env.K_SERVICE);
  const auth = key ? createStaffAuth(records, key, secure) : null;
  const staff = createStaffApi(records, key, { secure, calendar });
  const api = createApi(db, store, records);
  const caddie = createCaddie(records, settings.caddie);
  const verificationFile = process.env.ACADEMY_GOOGLE_VERIFICATION_FILE ?? '';
  const verificationPath = /^google[a-f0-9]{16}\.html$/.test(verificationFile) ? '/' + verificationFile : null;
  const canonicalOrigin = process.env.ACADEMY_PUBLIC_ORIGIN;
  const publicAlias = process.env.ACADEMY_PUBLIC_ALIAS?.toLowerCase();
  const requestHost = req => String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost:4000')
    .split(',')[0].trim().toLowerCase();
  const publicUrl = (req, url) => {
    if (canonicalOrigin) return new URL(url.pathname + url.search, canonicalOrigin);
    const host = requestHost(req);
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
    const protocol = process.env.K_SERVICE || forwardedProto === 'https' ? 'https:' : 'http:';
    if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) throw new Error('Invalid public host.');
    if (process.env.K_SERVICE && !host.endsWith('.run.app')) throw new Error('Unrecognized Cloud Run host.');
    return new URL(url.pathname + url.search, `${protocol}//${host}`);
  };
  return async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    try {
      const url = new URL(req.url, 'http://localhost');
      const onPublicAlias = canonicalOrigin && publicAlias && requestHost(req) === publicAlias;
      if (onPublicAlias && ['GET', 'HEAD'].includes(req.method) &&
          ['/admin', '/admin/'].includes(url.pathname)) {
        const location = new URL(url.pathname + url.search, canonicalOrigin).href;
        res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' }).end();
        return;
      }
      const externalUrl = publicUrl(req, url);
      if (url.pathname === '/oauth/google/calendar/callback' && req.method === 'GET') {
        if (!calendar) { res.writeHead(302, { Location: '/admin?calendar=failed', 'Cache-Control': 'no-store' }).end(); return; }
        const request = new Request(externalUrl, { headers: req.headers });
        const result = await calendar.finishConnect(externalUrl, request, async id => Boolean((await auth?.currentSession(id))?.power));
        res.writeHead(302, { Location: result.redirect, 'Set-Cookie': result.cookie, 'Cache-Control': 'no-store' }).end();
        return;
      }
      if (url.pathname.startsWith('/api/')) {
        const staffRoute = /^\/api\/(?:staff(?:\/|$)|slots$|bookings$|album$|calendar-config$|photos\/)/.test(url.pathname);
        const limit = url.pathname === '/api/staff/photos' ? 820_000 : bodyLimit;
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit) {
            res.writeHead(413, { 'Content-Type': 'application/json', 'Connection': 'close' });
            res.end(JSON.stringify({ error: 'The request is too large.' }));
            return;
          }
          chunks.push(chunk);
        }
        const body = ['GET','HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
        const request = new Request(staffRoute ? externalUrl : url, { method: req.method, headers: req.headers, body });
        const response = url.pathname === '/api/caddie' ? await caddie(request)
          : staffRoute ? await staff(request, externalUrl) : await api(request);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
        return;
      }
      if (!['GET','HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      if (url.pathname === verificationPath) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" });
        res.end(req.method === 'HEAD' ? undefined : 'google-site-verification: ' + verificationFile);
        return;
      }
      await serveStatic(req, res, url.pathname, publicRoot);
    } catch (error) {
      if (res.destroyed) return;
      if (res.headersSent) { res.destroy(); return; }
      if (error.code === 'ENOENT') { res.writeHead(404).end(); return; }
      console.error('Unable to complete HTTP request.');
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unable to complete the request. Please try again.' }));
    }
  };
}
