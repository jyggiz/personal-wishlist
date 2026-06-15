import { getStore } from '@netlify/blobs';
import type { Item, Reservation, User } from './model';

// One Netlify Blobs store per concern. Each key has a single writer:
//   items[owner]        — written only by the owner
//   reservations[owner] — written only by the partner (the secret gifter)
//   images[imageId]     — write-once per upload
//   push[user]          — written by the device owner
const itemsStore = () => getStore('items');
const reservationsStore = () => getStore('reservations');
export const imagesStore = () => getStore('images');
export const pushStore = () => getStore('push');

export async function getItems(owner: User): Promise<Item[]> {
  const data = await itemsStore().get(owner, { type: 'json' });
  return (data as Item[] | null) ?? [];
}

export async function setItems(owner: User, items: Item[]): Promise<void> {
  await itemsStore().setJSON(owner, items);
}

export async function getReservations(owner: User): Promise<Record<string, Reservation>> {
  const data = await reservationsStore().get(owner, { type: 'json' });
  return (data as Record<string, Reservation> | null) ?? {};
}

export async function setReservations(
  owner: User,
  reservations: Record<string, Reservation>,
): Promise<void> {
  await reservationsStore().setJSON(owner, reservations);
}
