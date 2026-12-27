import { get, put, del, BlobPreconditionFailedError } from '@vercel/blob';
import { createHandler } from '../server/community.mjs';

const prefix = process.env.VERCEL_ENV === 'production' ? 'live/' : 'preview/';
const manifest = prefix + 'library-v1.json';
const privateBlob = { access: 'private', addRandomSuffix: false };

export default createHandler({
  async index() {
    const result = await get(manifest, { access: 'private', useCache: false });
    if (!result) return {};
    return { data: await new Response(result.stream).json(), etag: result.blob.etag };
  },
  async commit(data, etag) {
    try {
      await put(manifest, JSON.stringify(data), {
        ...privateBlob,
        contentType: 'application/json',
        ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
      });
      return true;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(error.message)))
        return false;
      throw error;
    }
  },
  async write(path, bytes, contentType) {
    await put(prefix + path, bytes, { ...privateBlob, contentType });
  },
  async read(path) {
    const result = await get(prefix + path, { access: 'private' });
    return result ? Buffer.from(await new Response(result.stream).arrayBuffer()) : null;
  },
  async remove(paths) {
    await del(paths.map((path) => prefix + path));
  },
});
