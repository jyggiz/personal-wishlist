import type { Config } from '@netlify/functions';
import { requireUser } from './_shared/auth';
import { imagesStore } from './_shared/blobs';

// Generous cap; the client already downscales/compresses before uploading.
const MAX_BYTES = 6_000_000;

export default async (req: Request): Promise<Response> => {
  const caller = requireUser(req);
  if (!caller) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

  const contentType = req.headers.get('content-type') || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    return Response.json({ error: 'Expected an image' }, { status: 400 });
  }

  const buffer = await req.arrayBuffer();
  if (buffer.byteLength === 0) return Response.json({ error: 'Empty upload' }, { status: 400 });
  if (buffer.byteLength > MAX_BYTES) {
    return Response.json({ error: 'Image too large' }, { status: 413 });
  }

  const imageId = crypto.randomUUID();
  await imagesStore().set(imageId, buffer, { metadata: { contentType } });
  return Response.json({ imageId }, { status: 201 });
};

export const config: Config = { path: '/api/upload' };
