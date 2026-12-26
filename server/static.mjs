import { open } from 'node:fs/promises';
import { extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { publicPageKey, publicPages } from '../shared/public-pages.js';

const pageRoutes = {
  '/admin': '/staff.html',
  '/admin/': '/staff.html',
  '/privacy': '/privacy.html',
  '/privacy/': '/privacy.html'
};
const publicFile = /^\/(?:(?:index|privacy|offline)\.html|(?:emblem|golf-cursor)\.svg|(?:app|staff)\.(?:js|css)|manifest\.webmanifest|service-worker\.js|app-icon-(?:180|192|512)\.png|assets\/[a-z0-9-]+\.(?:jpg|webp)|assets\/first-tee\.mp4|fonts\/[a-z0-9-]+\.woff2)$/;
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mp4': 'video/mp4',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png'
};
const revalidate = new Set(['.html', '.js', '.css', '.webmanifest']);
const videoPath = '/assets/first-tee.mp4';
const contentPolicy = "default-src 'self'; img-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

function videoRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return undefined;
  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return Number.isSafeInteger(start) && start <= end ? { start, end } : null;
}

export async function serveStatic(req, res, pathname, publicRoot) {
  if (pathname === '/about' || pathname === '/about/') {
    const query = new URL(req.url, 'http://localhost').search;
    res.writeHead(302, { Location: '/' + query + '#coach', 'Cache-Control': 'no-cache' }).end();
    return;
  }
  const page = publicPages[publicPageKey(pathname)];
  const alias = pageRoutes[pathname];
  if (!page && !alias && !publicFile.test(pathname)) {
    res.writeHead(404).end();
    return;
  }

  const path = page ? '/' + page.file : alias ?? pathname;
  const file = await open(new URL(path.slice(1), publicRoot), 'r');
  try {
    const { size } = await file.stat();
    const extension = extname(path);
    const headers = {
      'Content-Type': mime[extension],
      'Content-Length': size,
      'Content-Security-Policy': contentPolicy
    };
    if (revalidate.has(extension)) headers['Cache-Control'] = 'no-cache';
    if (path === '/staff.html') headers['X-Robots-Tag'] = 'noindex';

    let range;
    if (path === videoPath) {
      headers['Accept-Ranges'] = 'bytes';
      if (req.method === 'GET') range = videoRange(req.headers.range, size);
    }
    if (range === null) {
      res.writeHead(416, { ...headers, 'Content-Length': 0, 'Content-Range': 'bytes */' + size }).end();
      return;
    }
    if (range) {
      headers['Content-Length'] = range.end - range.start + 1;
      headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`;
    }
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === 'HEAD') res.end();
    else await pipeline(file.createReadStream({ autoClose: false, ...range }), res);
  } finally {
    await file.close();
  }
}
