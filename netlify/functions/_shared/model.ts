// Server-side data model. Kept separate from src/types.ts so each function
// bundles independently (Netlify transpiles functions with esbuild).

export type User = 'timur' | 'dinara';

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
  reservation?: Reservation | null;
}

export function partnerOf(user: User): User {
  return user === 'timur' ? 'dinara' : 'timur';
}

export function isUser(value: unknown): value is User {
  return value === 'timur' || value === 'dinara';
}
