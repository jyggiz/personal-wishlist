import { createHmac, timingSafeEqual } from 'node:crypto';
import { isUser, type User } from './model';

const SECRET = process.env.SESSION_SECRET || 'dev-insecure-secret-change-me';

function sign(payload: string): string {
  return createHmac('sha256', SECRET).update(payload).digest('base64url');
}

/** Create a never-expiring, HMAC-signed session token. */
export function createToken(user: User): string {
  const payload = Buffer.from(JSON.stringify({ user, iat: Date.now() })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string | null | undefined): User | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return isUser(data?.user) ? data.user : null;
  } catch {
    return null;
  }
}

/** Returns the authenticated user from the Authorization header, or null. */
export function requireUser(req: Request): User | null {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  return verifyToken(token);
}
