import { getIronSession, IronSession, SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';
import type { SessionData } from '@/types/session';
import { env } from '@/lib/utils/env';

export const sessionOptions: SessionOptions = {
  password: env.SESSION_SECRET,
  cookieName: 'nextjs_saml_session',
  cookieOptions: {
    secure: env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: env.SESSION_MAX_AGE,
    path: '/',
  },
};

export async function getSession(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getSession();

  if (!session.user || !session.metadata) {
    return false;
  }

  // 세션 만료 체크
  if (session.metadata.expiresAt < Date.now()) {
    session.destroy();
    return false;
  }

  return true;
}

export async function requireAuth() {
  const session = await getSession();

  if (!session.user) {
    throw new Error('Unauthorized');
  }

  if (session.metadata && session.metadata.expiresAt < Date.now()) {
    session.destroy();
    throw new Error('Session expired');
  }

  return session.user;
}

export async function requireAdmin() {
  const user = await requireAuth();

  if (user.role !== 'admin') {
    throw new Error('Forbidden: Admin access required');
  }

  return user;
}
