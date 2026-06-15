import type { Config } from '@netlify/functions';
import { imagesStore } from './_shared/blobs';

// Served without the bearer token: <img src> can't send Authorization headers.
// Image ids are unguessable random UUIDs, which is adequate for a private 2-user app.
export default async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  if (!id) return new Response('Missing id', { status: 400 });

  const result = await imagesStore().getWithMetadata(id, { type: 'arrayBuffer' });
  if (!result) return new Response('Not found', { status: 404 });

  const contentType = (result.metadata?.contentType as string) || 'image/jpeg';
  return new Response(result.data, {
    headers: {
      'Content-Type': contentType,
      // Each upload gets a fresh id, so the bytes for a given id never change.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};

export const config: Config = { path: '/api/image' };
