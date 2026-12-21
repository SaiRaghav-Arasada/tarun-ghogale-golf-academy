import { build } from 'esbuild';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { publicPages } from '../shared/public-pages.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('../client/index.html', import.meta.url), 'utf8');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all([
  cp(new URL('../client/public/', import.meta.url), output, { recursive: true }),
  copyFile(new URL('../client/staff.html', import.meta.url), new URL('staff.html', output)),
  ...Object.values(publicPages).map(page => {
    const metadata = `<title>${page.title}</title>
  <meta name="description" content="${page.description}">`;
    const preload = page.path === '/' ? '<link rel="preload" href="/assets/hero.webp" as="image" fetchpriority="high">' : '';
    const document = template.replace('<!-- page metadata -->', metadata).replace('<!-- page preload -->', preload);
    return writeFile(new URL(page.file, output), document);
  }),
  build({
    absWorkingDir: root,
    entryPoints: { app: 'client/src/main.jsx', staff: 'client/src/staff-main.jsx' },
    outdir: 'dist',
    bundle: true,
    external: ['/fonts/*', '/golf-cursor.svg'],
    jsx: 'automatic',
    format: 'esm',
    target: 'es2022',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'info'
  })
]);
