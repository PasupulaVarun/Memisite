// In the test archive this file sits next to site/. Serve only that directory on loopback.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./site/', import.meta.url));
const host = '127.0.0.1:4173';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.png': 'image/png',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8',
};

await stat(join(root, 'index.html')).catch(() => {
  console.error('Extract the whole ZIP first. Keep start.mjs next to the site folder.');
  process.exit(1);
});
const app = createServer(async (request, response) => {
  const name = request.url.split('?')[0];
  if (request.headers.host !== host || !['GET','HEAD'].includes(request.method) ||
      !/^\/[a-zA-Z0-9_./-]*$/.test(name) || name.includes('..')) {
    response.writeHead(403).end();
    return;
  }
  const path = join(root, name === '/' ? 'index.html' : name);
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) { response.writeHead(404).end(); return; }
  const headers = {
    'Content-Type': types[extname(path)] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Permissions-Policy': 'camera=(self), microphone=()',
  };
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
  const start = range ? Number(range[1]) : 0;
  const end = Math.min(info.size - 1, range?.[2] ? Number(range[2]) : info.size - 1);
  if (start > end) { response.writeHead(416, { 'Content-Range': 'bytes */' + info.size }).end(); return; }
  if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size;
  headers['Content-Length'] = end - start + 1;
  response.writeHead(range ? 206 : 200, headers);
  if (request.method === 'HEAD') { response.end(); return; }
  const stream = createReadStream(path, { start, end });
  stream.on('error', () => response.destroy());
  response.on('close', () => stream.destroy());
  stream.pipe(response);
});
app.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port 4173 is in use. Close the other preview and try again.' : error.message);
  process.exitCode = 1;
});
app.listen(4173, '127.0.0.1', () => {
  console.log('Open http://' + host + '/ in your browser. Press Ctrl+C here to stop Memisite.');
});
