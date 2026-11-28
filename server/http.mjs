import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { bodyLimit, createApi } from './api.mjs';

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const publicFile = /^\/(?:index\.html|emblem\.svg|app\.(?:js|css)|assets\/[a-z0-9-]+\.jpg)$/;

export function createHandler(db, publicRoot = new URL('../dist/', import.meta.url)) {
  const api = createApi(db);
  return async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > bodyLimit) {
            res.writeHead(413, { 'Content-Type': 'application/json', 'Connection': 'close' });
            res.end(JSON.stringify({ error: 'The enquiry is too long.' }));
            return;
          }
          chunks.push(chunk);
        }
        const body = ['GET','HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
        const response = await api(new Request(url, { method: req.method, headers: req.headers, body }));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
        return;
      }
      if (!['GET','HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      if (!publicFile.test(path)) { res.writeHead(404).end(); return; }
      const buffer = await readFile(new URL(path.slice(1), publicRoot));
      res.writeHead(200, { 'Content-Type': mime[extname(path)], 'Content-Length': buffer.length,
        'Content-Security-Policy': "default-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" });
      res.end(req.method === 'HEAD' ? undefined : buffer);
    } catch (error) {
      if (error.code === 'ENOENT') { res.writeHead(404).end(); return; }
      console.error('Request failed:', error.message);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unable to complete the request. Please try again.' }));
    }
  };
}
