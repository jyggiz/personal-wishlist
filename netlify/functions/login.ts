import type { Config } from '@netlify/functions';
import { createToken } from './_shared/auth';
import type { User } from './_shared/model';

function checkCredentials(username: string, password: string): User | null {
  const accounts: { user: User; u?: string; p?: string }[] = [
    { user: 'timur', u: process.env.TIMUR_USERNAME, p: process.env.TIMUR_PASSWORD },
    { user: 'dinara', u: process.env.DINARA_USERNAME, p: process.env.DINARA_PASSWORD },
  ];
  for (const acc of accounts) {
    if (acc.u && acc.p && username === acc.u && password === acc.p) return acc.user;
  }
  return null;
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const user = checkCredentials(body.username ?? '', body.password ?? '');
  if (!user) {
    return Response.json({ error: 'Invalid username or password' }, { status: 401 });
  }

  return Response.json({ token: createToken(user), user });
};

export const config: Config = { path: '/api/login' };
