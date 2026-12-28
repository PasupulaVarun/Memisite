import { createHash, createHmac, randomUUID } from 'node:crypto';
import { normalize, identify, maxUpload, videoAvailable } from './media.mjs';

const cues = new Set([
  'smile',
  'surprise',
  'brow',
  'wink',
  'tilt',
  'turn',
  'pout',
  'like',
  'wave',
  'peace',
  'fist',
  'point',
  'down',
  'love',
]);
const validId = /^shared-[a-f0-9]{32}$/;
const limit = 180;
const digest = (value) => createHash('sha256').update(value).digest('hex');
class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function reject(status, message) {
  throw new RequestError(status, message);
}
function visible(item) {
  return item.reports.length < 2;
}
function summary({ id, name, cue, type, created }) {
  return { id, name, cue, type, created };
}
function assetName(id, part) {
  return id + (part === 'loop' ? '.mp4' : '.jpg');
}

function validateName(raw) {
  let name;
  try {
    name = decodeURIComponent(raw || '')
      .trim()
      .normalize('NFC');
  } catch {
    reject(400, 'Invalid title.');
  }
  if (!name || name.length > 60 || /[\p{Cc}\p{Cf}<>]/u.test(name))
    reject(400, 'Use a title of 1 to 60 characters.');
  return name;
}
async function readUpload(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/octet-stream')
    reject(415, 'Select a supported media file.');
  if (Number(req.headers['content-length']) > maxUpload)
    reject(413, 'Upload must fit in 4 MB after compression.');
  if (Buffer.isBuffer(req.body)) return req.body;
  const parts = [];
  let length = 0;
  for await (const part of req) {
    length += part.length;
    if (length > maxUpload) reject(413, 'Upload must fit in 4 MB after compression.');
    parts.push(part);
  }
  return Buffer.concat(parts);
}

function outputMedia(res, body, mime, range) {
  let start = 0,
    end = body.length - 1;
  res.setHeader('Accept-Ranges', 'bytes');
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m && (m[1] || m[2])) {
      start = m[1] ? Number(m[1]) : Math.max(0, body.length - Number(m[2]));
      end = m[1] && m[2] ? Math.min(Number(m[2]), end) : end;
    } else start = body.length;
    if (start > end || start >= body.length) {
      res.setHeader('Content-Range', 'bytes */' + body.length);
      res.statusCode = 416;
      res.end();
      return;
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + body.length);
  }
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Length', end - start + 1);
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.end(body.subarray(start, end + 1));
}

export function createHandler(storage) {
  // A small versioned manifest publishes files only after the whole conversion succeeds.
  // Compare-and-swap protects concurrent uploads on different function instances.
  async function change(apply) {
    for (let tries = 0; tries < 5; tries++) {
      const { data, etag } = await storage.index();
      const state = data ?? { salt: randomUUID(), items: [], buckets: {} };
      const result = apply(state);
      if (await storage.commit(state, etag)) return result;
    }
    reject(409, 'The library just changed. Try again.');
  }

  return async function community(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const json = (status, payload) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(payload));
    };
    try {
      const params = new URL(req.url, 'https://memisite.invalid').searchParams;
      const id = params.get('id');
      if (id !== null && !validId.test(id)) reject(400, 'Invalid meme.');
      if (req.method === 'GET') {
        const state = (await storage.index()).data;
        const items = state?.items.filter(visible) ?? [];
        if (id === null) return json(200, { items: items.map(summary), video: videoAvailable });
        const item = items.find((i) => i.id === id);
        const part = params.get('asset');
        if (!item || (part !== 'poster' && !(part === 'loop' && item.type !== 'Image')))
          reject(404, 'Meme unavailable.');
        const media = await storage.read(assetName(id, part));
        if (!media) reject(404, 'Meme unavailable.');
        return outputMedia(res, media, part === 'loop' ? 'video/mp4' : 'image/jpeg', req.headers.range);
      }

      if (req.method !== 'POST') reject(405, 'Method unavailable.');
      const headers = req.headers;
      if (headers['sec-fetch-site'] && headers['sec-fetch-site'] !== 'same-origin')
        reject(403, 'Open Memisite to continue.');
      if (headers.origin && !['https://' + headers.host, 'http://' + headers.host].includes(headers.origin))
        reject(403, 'Open Memisite to continue.');
      const action = headers['x-memisite-action'];
      const key = headers['x-memisite-key'];
      // The hosting edge supplies the client IP. Persist only keyed, non-public counters.
      const ip = (
        headers['x-vercel-forwarded-for'] ||
        headers['x-forwarded-for'] ||
        req.socket?.remoteAddress ||
        'local'
      )
        .split(',')[0]
        .trim();
      const source = (state) => createHmac('sha256', state.salt).update(ip).digest('hex').slice(0, 24);
      if (action === 'report' && id) {
        await change((state) => {
          const item = state.items.find((i) => i.id === id && visible(i));
          if (!item) reject(404, 'Meme unavailable.');
          const reporter = source(state);
          if (!item.reports.includes(reporter)) item.reports.push(reporter);
        });
        return json(200, { ok: true });
      }
      if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) reject(403, 'Missing removal key.');
      const owner = digest(key);
      if (action === 'delete' && id) {
        const item = await change((state) => {
          const i = state.items.findIndex((e) => e.id === id && e.owner === owner);
          if (i < 0) reject(403, 'Only the publishing device can remove this meme.');
          return state.items.splice(i, 1)[0];
        });
        await storage.remove(
          item.type === 'Image'
            ? [assetName(id, 'poster')]
            : [assetName(id, 'poster'), assetName(id, 'loop')],
        );
        return json(200, { ok: true });
      }
      if (action !== 'publish' || id || headers['x-memisite-consent'] !== 'public')
        reject(400, 'Confirm public sharing first.');
      const name = validateName(headers['x-memisite-name']);
      const cue = headers['x-memisite-cue'];
      if (!cues.has(cue)) reject(400, 'Select a reaction.');
      const bytes = await readUpload(req);
      if (!identify(bytes)) reject(415, 'Use a JPG, PNG, WebP, AVIF, GIF, MP4, MOV or WebM file.');
      const created = Date.now();
      const fingerprint = digest(bytes);
      const checkCapacity = (state) => {
        if (state.items.some((i) => i.fingerprint === fingerprint))
          reject(409, 'This file has already been shared.');
        if (state.items.length >= limit)
          reject(429, 'The community library is full. Remove a previous upload to make room.');
      };
      await change((state) => {
        checkCapacity(state);
        const hour = Math.floor(created / 3600000);
        if (state.hour !== hour) {
          state.hour = hour;
          state.buckets = {};
          state.count = 0;
        }
        const hash = source(state);
        const count = state.buckets[hash] ?? 0;
        if (count >= 8 || state.count >= 50) reject(429, 'Upload limit reached. Please try again next hour.');
        state.buckets[hash] = count + 1;
        state.count++;
      });
      let media;
      try {
        media = await normalize(bytes);
      } catch (error) {
        console.warn('Community media conversion failed', error.code ?? 'invalid media');
        reject(422, 'Could not process this file. Try a smaller image or a short MP4, GIF or WebM clip.');
      }
      const newId = 'shared-' + randomUUID().replaceAll('-', '');
      const paths = [];
      const type = media.loop && headers['x-memisite-format'] === 'GIF' ? 'GIF' : media.type;
      const item = { id: newId, name, cue, created, type, owner, fingerprint, reports: [] };
      try {
        await storage.write(assetName(newId, 'poster'), media.poster, 'image/jpeg');
        paths.push(assetName(newId, 'poster'));
        if (media.loop) {
          await storage.write(assetName(newId, 'loop'), media.loop, 'video/mp4');
          paths.push(assetName(newId, 'loop'));
        }
        await change((state) => {
          checkCapacity(state);
          state.items.unshift(item);
        });
      } catch (error) {
        // A network timeout may follow a successful commit. Never remove a published file.
        const latest = await storage.index();
        if (!latest.data?.items.some((i) => i.id === newId)) {
          if (paths.length) await storage.remove(paths);
          throw error;
        }
      }
      return json(201, { item: summary(item) });
    } catch (error) {
      if (error instanceof RequestError) return json(error.status, { error: error.message });
      console.error('Community store error', error.name, error.code || '');
      return json(503, { error: 'Community storage is temporarily unavailable. Try again shortly.' });
    }
  };
}
