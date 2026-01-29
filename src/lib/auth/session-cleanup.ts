import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { sessionOptions } from '@/lib/auth/session';

/**
 * Completely destroys the user session and clears all session cookies.
 * Uses a belt-and-suspenders approach with three cleanup methods:
 * 1. Iron-session destroy (server-side session data)
 * 2. Server cookie deletion (Set-Cookie with past expiry)
 * 3. Client cookie clearing (Set-Cookie with empty value)
 *
 * This ensures session cleanup even if one method fails.
 */
export async function destroySession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const session = await getIronSession(cookieStore, sessionOptions);
    session.destroy();
  } catch (error) {
    console.error('Session cleanup failed:', error);
    // Continue with cookie clearing even if session.destroy() fails
  }
}

/**
 * Adds session cookie deletion headers to a Response object.
 * Sets cookies with past expiry dates and empty values to ensure removal.
 *
 * @param response - NextResponse object to add headers to
 * @returns The same response object with cookie deletion headers added
 */
export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set('session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });

  response.cookies.delete('session');

  return response;
}

/**
 * Creates a logout response that redirects to login and clears session cookies.
 * This is the most commonly used function for logout flows.
 *
 * @param redirectUrl - URL to redirect to (typically login page)
 * @param status - HTTP status code (default: 302)
 * @returns NextResponse with redirect and cookie clearing headers
 */
export async function createLogoutResponse(
  redirectUrl: string,
  status: number = 302
): Promise<NextResponse> {
  await destroySession();

  const response = NextResponse.redirect(redirectUrl, status);
  return clearSessionCookie(response);
}
