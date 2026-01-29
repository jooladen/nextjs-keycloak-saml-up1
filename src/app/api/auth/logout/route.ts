import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { createSAMLStrategy } from '@/lib/auth/saml';
import { createLogoutResponse } from '@/lib/auth/session-cleanup';
import { LOGOUT_REDIRECT_URL } from '@/config/auth/constants';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();

    // 세션 정보 확인
    const nameID = session.saml?.nameID;
    const sessionIndex = session.saml?.sessionIndex;
    const nameIDFormat = session.saml?.nameIDFormat;

    // SAML 세션 정보가 있으면 Keycloak에 SLO 요청
    if (nameID && sessionIndex) {
      const saml = createSAMLStrategy();

      // SAML LogoutRequest URL 생성
      const logoutUrl = await saml.getLogoutUrlAsync(
        {
          nameID: nameID,
          nameIDFormat: nameIDFormat ?? '',
          sessionIndex: sessionIndex,
        } as any,
        '', // RelayState
        {}  // AuthOptions
      );

      // 중요: 세션은 여기서 삭제하지 않고 /api/auth/slo 콜백에서 삭제
      // Keycloak으로 리다이렉트 (Keycloak이 SLO 처리 후 /api/auth/slo로 콜백)
      return NextResponse.redirect(logoutUrl);
    }

    // SAML 세션 정보가 없으면 로컬 세션만 삭제하고 로그인 페이지로 이동
    return await createLogoutResponse(new URL(LOGOUT_REDIRECT_URL, request.url).toString());
  } catch (error) {
    console.error('Logout error:', error);

    // 에러 시에도 세션 정리하고 로그인 페이지로 리다이렉트
    return await createLogoutResponse(new URL(LOGOUT_REDIRECT_URL, request.url).toString());
  }
}
