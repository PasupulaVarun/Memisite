import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { createHandler } from '../server/community.mjs';

const key = () => randomBytes(32).toString('hex');
export function memoryStore() {
  let data: any,
    etag = 0;
  const files = new Map<string, Buffer>();
  return {
    files,
    async index() {
      return { data: structuredClone(data), etag };
    },
    async commit(value: unknown, version: number) {
      if (version !== etag) return false;
      data = structuredClone(value);
      etag++;
      return true;
    },
    async read(path: string) {
      return files.get(path);
    },
    async write(path: string, b: Buffer) {
      files.set(path, b);
    },
    async remove(paths: string[]) {
      for (const path of paths) files.delete(path);
    },
  };
}
async function withApi(run: (url: string, store: ReturnType<typeof memoryStore>) => Promise<void>) {
  const store = memoryStore();
  const server = createServer(createHandler(store));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Server did not start');
  try {
    await run('http://127.0.0.1:' + address.port + '/api/community', store);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
const post = (url: string, file: Buffer, owner = key(), extra = {}) =>
  fetch(url, {
    method: 'POST',
    body: file,
    headers: {
      'content-type': 'application/octet-stream',
      'x-memisite-action': 'publish',
      'x-memisite-consent': 'public',
      'x-memisite-cue': 'like',
      'x-memisite-name': encodeURIComponent('College day'),
      'x-memisite-key': owner,
      ...extra,
    },
  });
const original = readFileSync('public/media/campus/01.webp');
const video = readFileSync('public/media/loops/friday.mp4');

test('a second visitor sees a normalized image without upload secrets, and only the owner can delete', () =>
  withApi(async (url, store) => {
    const owner = key();
    const res = await post(url, original, owner);
    assert.equal(res.status, 201);
    const { item } = await res.json();
    const feed = await (await fetch(url)).json();
    assert.deepEqual(feed.items, [item]);
    assert.deepEqual(Object.keys(item).sort(), ['created', 'cue', 'id', 'name', 'type']);
    assert.equal(item.type, 'Image');
    assert.ok(!JSON.stringify(feed).includes(owner));
    const endpoint = url + '?id=' + item.id;
    const image = await fetch(endpoint + '&asset=poster');
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).exif, undefined);
    assert.equal((await post(url, original)).status, 409);
    assert.equal((await post(endpoint, original, key(), { 'x-memisite-action': 'delete' })).status, 403);
    assert.equal((await post(endpoint, original, owner, { 'x-memisite-action': 'delete' })).status, 200);
    assert.equal((await fetch(endpoint + '&asset=poster')).status, 404);
    assert.equal(store.files.size, 0);
  }));

test('parallel GIF and video uploads retain both items, poster, silent MP4 and range requests', () =>
  withApi(async (url) => {
    const gif = await sharp({
      create: { width: 60, height: 100, channels: 3, background: 'red', pageHeight: 50 },
    })
      .gif({ delay: [220, 220] })
      .toBuffer();
    const responses = await Promise.all([post(url, gif), post(url, video)]);
    for (const r of responses) assert.equal(r.status, 201, await r.clone().text());
    const { items } = await (await fetch(url)).json();
    assert.deepEqual(items.map((i: any) => i.type).sort(), ['GIF', 'Video']);
    for (const { id } of items) {
      const path = url + '?id=' + id + '&asset=loop';
      const r = await fetch(path, { headers: { range: 'bytes=4-7' } });
      assert.equal(r.status, 206);
      assert.equal(await r.text(), 'ftyp');
      assert.equal((await fetch(path, { headers: { range: 'bytes=99999999-' } })).status, 416);
      assert.equal((await fetch(path + 'x')).status, 404);
      const bytes = Buffer.from(await (await fetch(path)).arrayBuffer());
      assert.ok(bytes.includes(Buffer.from('vide')) && !bytes.includes(Buffer.from('soun')));
    }
  }));

test('files are unpublished until conversion completes and moderation counts distinct reports', () =>
  withApi(async (url, store) => {
    assert.equal((await post(url, Buffer.from('<svg onload="test"/>'))).status, 415);
    assert.equal((await post(url, original, key(), { 'x-memisite-consent': 'no' })).status, 400);
    assert.equal((await post(url, original, key(), { 'x-memisite-cue': 'fake' })).status, 400);
    assert.equal((await post(url, original, key(), { 'x-memisite-name': '%3Cscript%3E' })).status, 400);
    assert.equal((await post(url, original, key(), { origin: 'https://invalid.example' })).status, 403);
    assert.equal((await post(url, Buffer.alloc(4_000_001))).status, 413);
    assert.equal((await post(url, original.subarray(0, 20))).status, 422);
    assert.equal(store.files.size, 0);
    const { item } = await (await post(url, original)).json();
    const path = url + '?id=' + item.id;
    const report = (ip: string) =>
      post(path, Buffer.alloc(0), key(), { 'x-memisite-action': 'report', 'x-vercel-forwarded-for': ip });
    await report('192.0.2.1');
    await report('192.0.2.1');
    assert.equal((await fetch(path + '&asset=poster')).status, 200);
    await report('192.0.2.2');
    assert.equal((await fetch(path + '&asset=poster')).status, 404);
    assert.deepEqual((await (await fetch(url)).json()).items, []);
  }));

test('an incomplete loop is cleaned up, and repeated uploads are rate limited', () =>
  withApi(async (url, store) => {
    const write = store.write;
    store.write = async (path: string, b: Buffer) => {
      if (path.endsWith('mp4')) throw Error('disk');
      await write(path, b);
    };
    assert.equal((await post(url, video)).status, 503);
    assert.equal(store.files.size, 0);
    for (let i = 2; i <= 8; i++)
      assert.equal((await post(url, readFileSync('public/media/clay/0' + i + '.webp'))).status, 201);
    assert.equal((await post(url, original)).status, 429);
  }));
