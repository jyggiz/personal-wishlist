import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import type { Item, ItemInput, Reservation, User } from '../types';

export function useItems(owner: User) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await apiFetch<Item[]>(`/items?owner=${owner}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load wishlist');
    } finally {
      setLoading(false);
    }
  }, [owner]);

  useEffect(() => {
    void load();
  }, [load]);

  return { items, loading, error, reload: load };
}

export function getItem(id: string): Promise<Item> {
  return apiFetch<Item>(`/items?id=${id}`);
}

export function createItem(input: ItemInput): Promise<Item> {
  return apiFetch<Item>('/items', { method: 'POST', body: JSON.stringify(input) });
}

export function updateItem(
  id: string,
  input: Partial<ItemInput> & { fulfilled?: boolean },
): Promise<Item> {
  return apiFetch<Item>(`/items?id=${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export function deleteItem(id: string): Promise<void> {
  return apiFetch<void>(`/items?id=${id}`, { method: 'DELETE' });
}

export function setReservation(
  itemId: string,
  ownerId: User,
  status: 'reserved' | 'bought',
): Promise<Reservation> {
  return apiFetch<Reservation>('/reserve', {
    method: 'POST',
    body: JSON.stringify({ itemId, ownerId, status }),
  });
}

export function removeReservation(itemId: string, ownerId: User): Promise<void> {
  return apiFetch<void>(`/reserve?itemId=${itemId}&ownerId=${ownerId}`, { method: 'DELETE' });
}
