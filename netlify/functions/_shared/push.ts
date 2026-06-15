import webpush from 'web-push';
import { pushStore } from './blobs';
import type { User } from './model';

type StoredSub = { endpoint: string; expirationTime: number | null; keys: { p256dh: string; auth: string } };

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'mailto:example@example.com',
  process.env.VAPID_PUBLIC_KEY || '',
  process.env.VAPID_PRIVATE_KEY || '',
);

export async function sendPushToUser(
  user: User,
  payload: { title: string; body: string; url?: string },
): Promise<void> {
  const raw = await pushStore().get(user, { type: 'json' }).catch(() => null);
  const subs: StoredSub[] = Array.isArray(raw) ? (raw as StoredSub[]) : [];
  if (subs.length === 0) return;

  const dead: string[] = [];
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          sub as webpush.PushSubscription,
          JSON.stringify(payload),
        );
      } catch (err: unknown) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 410 || status === 404) dead.push(sub.endpoint);
      }
    }),
  );

  if (dead.length > 0) {
    const pruned = subs.filter((s) => !dead.includes(s.endpoint));
    await pushStore().setJSON(user, pruned);
  }
}
