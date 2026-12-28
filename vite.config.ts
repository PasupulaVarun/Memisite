import { defineConfig, type ViteDevServer, type PreviewServer, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { developmentLibrary } from './server/dev.mjs';

// Mirror the exact production CDN allowlist in local dev and preview.
// No arbitrary host, cookies, request headers or user data go upstream.
function mediaRoutes(): Plugin {
  const { rewrites }: { rewrites: { source: string; destination: string }[] } = JSON.parse(
    readFileSync('vercel.json', 'utf8'),
  );
  const urls = new Map(rewrites.map((route) => [route.source, route.destination]));
  const handler = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use(developmentLibrary());
    server.middlewares.use(async (req, res, next) => {
      const url = urls.get(req.url ?? '');
      if (!url || req.method !== 'GET') return next();
      try {
        const result = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!result.ok) throw new Error('Unavailable');
        const data = new Uint8Array(await result.arrayBuffer());
        res.setHeader('Content-Type', result.headers.get('content-type')!);
        res.setHeader('Content-Length', data.length);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.end(data);
      } catch {
        res.statusCode = 502;
        res.end();
      }
    });
  };
  return { name: 'memisite-media', configureServer: handler, configurePreviewServer: handler };
}

export default defineConfig({ plugins: [react(), mediaRoutes()] });
