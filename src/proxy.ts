import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getSession } from '@/lib/auth/session';

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // 공개 경로
  const publicPaths = [
    '/',
    '/login',
  ];

  const isPublicPath = publicPaths.some(p => path === p);
  const isAuthAPI = path.startsWith('/api/auth');
  const isStaticFile = path.match(/\.(ico|png|jpg|jpeg|svg|css|js)$/);

  if (isPublicPath || isAuthAPI || isStaticFile) {
    return NextResponse.next();
  }

  // 세션 확인
  const session = await getSession();

  // 세션이 없거나 유효하지 않은 경우
  if (!session.user || !session.metadata) {
    return NextResponse.redirect(new URL('/api/auth/login', request.url));
  }

  // 세션 만료 체크
  if (session.metadata.expiresAt < Date.now()) {
    session.destroy();
    return NextResponse.redirect(new URL('/api/auth/login', request.url));
  }

  // RBAC: admin 페이지 접근 제어
  if (path.startsWith('/admin')) {
    if (session.user.role !== 'admin') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
