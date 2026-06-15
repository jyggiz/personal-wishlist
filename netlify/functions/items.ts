import type { Config } from '@netlify/functions';
import { requireUser } from './_shared/auth';
import {
  getItems,
  getReservations,
  imagesStore,
  setItems,
  setReservations,
} from './_shared/blobs';
import { isUser, partnerOf, type Item, type User } from './_shared/model';
import { sendPushToUser } from './_shared/push';

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function str(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

export default async (req: Request): Promise<Response> => {
  const caller = requireUser(req);
  if (!caller) return json({ error: 'Unauthorized' }, 401);

  const url = new URL(req.url);

  // ---- Single item (own, or partner's with secret reservation merged) ----
  if (req.method === 'GET' && url.searchParams.get('id')) {
    const id = url.searchParams.get('id')!;

    const own = await getItems(caller);
    const mine = own.find((it) => it.id === id);
    if (mine) return json({ ...mine, reservation: undefined });

    const partner = partnerOf(caller);
    const partnerItems = await getItems(partner);
    const theirs = partnerItems.find((it) => it.id === id);
    if (theirs) {
      const reservations = await getReservations(partner);
      return json({ ...theirs, reservation: reservations[id] ?? null });
    }
    return json({ error: 'Not found' }, 404);
  }

  // ---- List items (own list, or partner's with secret reservations merged) ----
  if (req.method === 'GET') {
    const param = url.searchParams.get('owner');
    const owner: User = isUser(param) ? param : caller;
    const items = await getItems(owner);

    if (owner === caller) {
      // Owner must never see reservations on their own items.
      return json(items.map((it) => ({ ...it, reservation: undefined })));
    }
    const reservations = await getReservations(owner);
    return json(items.map((it) => ({ ...it, reservation: reservations[it.id] ?? null })));
  }

  // ---- Create ----
  if (req.method === 'POST') {
    const input = await req.json().catch(() => null);
    const title = str(input?.title, 200);
    if (!title) return json({ error: 'Title is required' }, 400);

    const items = await getItems(caller);
    const item: Item = {
      id: crypto.randomUUID(),
      owner: caller,
      title,
      description: str(input?.description, 2000),
      price: typeof input?.price === 'number' && input.price >= 0 ? input.price : undefined,
      currency: str(input?.currency, 8),
      link: str(input?.link, 2000),
      imageId: str(input?.imageId, 200),
      desiredBy: str(input?.desiredBy, 40),
      createdAt: new Date().toISOString(),
    };
    items.unshift(item);
    await setItems(caller, items);
    const partner = partnerOf(caller);
    sendPushToUser(partner, {
      title: `${caller.charAt(0).toUpperCase() + caller.slice(1)} added a new wish`,
      body: title,
      url: '/partner',
    }).catch(() => undefined);
    return json(item, 201);
  }

  // ---- Update / fulfill (own items only) ----
  if (req.method === 'PUT') {
    const id = url.searchParams.get('id');
    if (!id) return json({ error: 'Missing id' }, 400);
    const input = await req.json().catch(() => null);
    if (!input) return json({ error: 'Invalid body' }, 400);

    const items = await getItems(caller);
    const idx = items.findIndex((it) => it.id === id);
    if (idx === -1) return json({ error: 'Not found' }, 404);

    const current = items[idx];
    const patch = (key: string, max: number) =>
      key in input ? str(input[key], max) : current[key as keyof Item];

    items[idx] = {
      ...current,
      title: str(input.title, 200) ?? current.title,
      description: patch('description', 2000) as string | undefined,
      currency: patch('currency', 8) as string | undefined,
      link: patch('link', 2000) as string | undefined,
      imageId: patch('imageId', 200) as string | undefined,
      desiredBy: patch('desiredBy', 40) as string | undefined,
      price:
        'price' in input
          ? typeof input.price === 'number' && input.price >= 0
            ? input.price
            : undefined
          : current.price,
      fulfilled: 'fulfilled' in input ? !!input.fulfilled : current.fulfilled,
    };
    await setItems(caller, items);

    // Drop the previous image blob when it was replaced or removed.
    if (current.imageId && current.imageId !== items[idx].imageId) {
      await imagesStore().delete(current.imageId).catch(() => undefined);
    }
    return json(items[idx]);
  }

  // ---- Delete (own items only) ----
  if (req.method === 'DELETE') {
    const id = url.searchParams.get('id');
    if (!id) return json({ error: 'Missing id' }, 400);

    const items = await getItems(caller);
    const target = items.find((it) => it.id === id);
    await setItems(
      caller,
      items.filter((it) => it.id !== id),
    );

    if (target?.imageId) {
      await imagesStore().delete(target.imageId).catch(() => undefined);
    }
    const reservations = await getReservations(caller);
    if (reservations[id]) {
      delete reservations[id];
      await setReservations(caller, reservations);
    }
    return new Response(null, { status: 204 });
  }

  return json({ error: 'Method not allowed' }, 405);
};

export const config: Config = { path: '/api/items' };
