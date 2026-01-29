import { NextRequest, NextResponse } from 'next/server';
import { createSAMLStrategy } from '@/lib/auth/saml';

export async function GET(request: NextRequest) {
  try {
    // URL에서 forceAuthn 파라미터 확인
    const searchParams = request.nextUrl.searchParams;
    const forceAuthn = searchParams.get('forceAuthn') === 'true';

    // SAML 로그인 URL 생성
    const saml = createSAMLStrategy();
    const loginUrl = await saml.getAuthorizeUrlAsync('', '', {
      // forceAuthn: true면 Keycloak SSO 세션이 있어도 로그인 화면 표시
      forceAuthn: forceAuthn,
    } as any);

    return NextResponse.redirect(loginUrl);
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Login initiation failed' },
      { status: 500 }
    );
  }
}
