import type { Config } from '@netlify/functions';
import { requireUser } from './_shared/auth';
import { getItems, getReservations, setReservations } from './_shared/blobs';
import { isUser } from './_shared/model';

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export default async (req: Request): Promise<Response> => {
  const caller = requireUser(req);
  if (!caller) return json({ error: 'Unauthorized' }, 401);

  const url = new URL(req.url);

  // POST — create or update a reservation on another user's item
  if (req.method === 'POST') {
    const input = await req.json().catch(() => null);
    const { itemId, ownerId, status } = input ?? {};

    if (!itemId || typeof itemId !== 'string') return json({ error: 'Missing itemId' }, 400);
    if (!isUser(ownerId)) return json({ error: 'Invalid ownerId' }, 400);
    if (status !== 'reserved' && status !== 'bought') return json({ error: 'Invalid status' }, 400);
    if (ownerId === caller) return json({ error: 'Cannot reserve your own item' }, 403);

    const items = await getItems(ownerId);
    if (!items.find((it) => it.id === itemId)) return json({ error: 'Item not found' }, 404);

    const reservations = await getReservations(ownerId);
    reservations[itemId] = { by: caller, status, updatedAt: new Date().toISOString() };
    await setReservations(ownerId, reservations);
    return json(reservations[itemId]);
  }

  // DELETE — remove a reservation
  if (req.method === 'DELETE') {
    const itemId = url.searchParams.get('itemId');
    const ownerId = url.searchParams.get('ownerId');

    if (!itemId) return json({ error: 'Missing itemId' }, 400);
    if (!isUser(ownerId)) return json({ error: 'Invalid ownerId' }, 400);
    if (ownerId === caller) return json({ error: 'Cannot modify reservations on your own items' }, 403);

    const reservations = await getReservations(ownerId);
    if (reservations[itemId]?.by !== caller) return json({ error: 'Not your reservation' }, 403);

    delete reservations[itemId];
    await setReservations(ownerId, reservations);
    return new Response(null, { status: 204 });
  }

  return json({ error: 'Method not allowed' }, 405);
};

export const config: Config = { path: '/api/reserve' };
