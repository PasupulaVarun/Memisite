// Vite development only. Every instance has an isolated, short-lived test library.
import { createHandler } from './community.mjs';
export function developmentLibrary() {
  let data,
    version = 0;
  const files = new Map();
  const handler = createHandler({
    async index() {
      return { data: structuredClone(data), etag: version };
    },
    async commit(next, etag) {
      if (etag !== version) return false;
      data = structuredClone(next);
      version++;
      return true;
    },
    async read(path) {
      return files.get(path);
    },
    async write(path, bytes) {
      files.set(path, bytes);
    },
    async remove(paths) {
      for (const path of paths) files.delete(path);
    },
  });
  return (req, res, next) => {
    if (req.url.split('?')[0] !== '/api/community') return next();
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) {
      res.statusCode = 403;
      res.end('Local development only');
      return;
    }
    return handler(req, res);
  };
}
