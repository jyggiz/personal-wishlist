export type User = 'timur' | 'dinara';

export const USERS: Record<User, { name: string }> = {
  timur: { name: 'Timur' },
  dinara: { name: 'Dinara' },
};

export function partnerOf(user: User): User {
  return user === 'timur' ? 'dinara' : 'timur';
}

export interface Reservation {
  by: User;
  status: 'reserved' | 'bought';
  updatedAt: string;
}

export interface Item {
  id: string;
  owner: User;
  title: string;
  description?: string;
  price?: number;
  currency?: string;
  link?: string;
  imageId?: string;
  desiredBy?: string;
  createdAt: string;
  fulfilled?: boolean;
  /** Only present when viewing the partner's list (secret, hidden from the owner). */
  reservation?: Reservation | null;
}

export interface ItemInput {
  title: string;
  description?: string;
  price?: number;
  currency?: string;
  link?: string;
  imageId?: string;
  desiredBy?: string;
}
