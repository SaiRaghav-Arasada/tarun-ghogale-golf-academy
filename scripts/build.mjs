import { build } from 'esbuild';
import { cp, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../dist/', import.meta.url);
await mkdir(output, { recursive: true });
await cp(new URL('../client/public/', import.meta.url), output, { recursive: true });
await copyFile(new URL('../client/index.html', import.meta.url), new URL('index.html', output));
await build({
  absWorkingDir: root,
  entryPoints: ['client/src/main.jsx'],
  outfile: 'dist/app.js',
  bundle: true,
  jsx: 'automatic',
  format: 'esm',
  target: 'es2022',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info'
});
