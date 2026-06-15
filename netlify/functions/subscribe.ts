import type { Config } from '@netlify/functions';
import { requireUser } from './_shared/auth';
import { pushStore } from './_shared/blobs';

type StoredSub = { endpoint: string; expirationTime: number | null; keys: { p256dh: string; auth: string } };

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export default async (req: Request): Promise<Response> => {
  const caller = requireUser(req);
  if (!caller) return json({ error: 'Unauthorized' }, 401);

  const store = pushStore();

  if (req.method === 'POST') {
    const body = await req.json().catch(() => null);
    const sub = body as StoredSub | null;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return json({ error: 'Invalid subscription' }, 400);
    }
    const existing: StoredSub[] =
      ((await store.get(caller, { type: 'json' }).catch(() => null)) as StoredSub[] | null) ?? [];
    const updated = existing.filter((s) => s.endpoint !== sub.endpoint);
    updated.push(sub);
    await store.setJSON(caller, updated);
    return json({ ok: true }, 201);
  }

  if (req.method === 'DELETE') {
    const body = await req.json().catch(() => null);
    const endpoint = (body as { endpoint?: string } | null)?.endpoint;
    if (!endpoint) return json({ error: 'Missing endpoint' }, 400);
    const existing: StoredSub[] =
      ((await store.get(caller, { type: 'json' }).catch(() => null)) as StoredSub[] | null) ?? [];
    await store.setJSON(
      caller,
      existing.filter((s) => s.endpoint !== endpoint),
    );
    return json({ ok: true });
  }

  return json({ error: 'Method not allowed' }, 405);
};

export const config: Config = { path: '/api/subscribe' };
