import { NextRequest } from 'next/server';
import { createSAMLStrategy } from '@/lib/auth/saml';
import { createLogoutResponse } from '@/lib/auth/session-cleanup';
import { LOGOUT_REDIRECT_URL } from '@/config/auth/constants';

async function handleSLO(request: NextRequest, samlResponse: string | null, samlRequest: string | null) {
  try {
    const saml = createSAMLStrategy();

    // SP-Initiated SLO: Keycloak에서 LogoutResponse 수신
    if (samlResponse) {
      try {
        // LogoutResponse 검증 (node-saml이 자동으로 상태 확인)
        await saml.validatePostResponseAsync({ SAMLResponse: samlResponse });
      } catch (validationError) {
        console.error('SAML LogoutResponse validation failed:', validationError);
        // 검증 실패해도 로컬 세션은 정리
      }
    }

    // IdP-Initiated SLO: Keycloak에서 LogoutRequest 수신
    if (samlRequest) {
      try {
        await saml.validatePostRequestAsync({ SAMLRequest: samlRequest });

        // NOTE: IdP-Initiated SLO Limitation
        // Currently, when Keycloak initiates logout, we validate
        // the LogoutRequest but do not send LogoutResponse back.
        //
        // This is acceptable because:
        // 1. Local session is properly destroyed
        // 2. Keycloak will timeout and complete SLO anyway
        // 3. Most logout flows are SP-initiated
        //
        // Future: To implement, use saml.getLogoutResponseUrl(...)
      } catch (validationError) {
        console.error('SAML LogoutRequest validation failed:', validationError);
      }
    }

    // 303 See Other: POST를 GET으로 변환하여 리다이렉트
    return await createLogoutResponse(new URL(LOGOUT_REDIRECT_URL, request.url).toString(), 303);
  } catch (error) {
    console.error('SLO error:', error);

    // 에러 시에도 세션 정리하고 로그인 페이지로 리다이렉트
    return await createLogoutResponse(new URL(LOGOUT_REDIRECT_URL, request.url).toString(), 303);
  }
}

// HTTP-POST 바인딩: formData에서 SAML 메시지 읽기
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const samlResponse = formData.get('SAMLResponse') as string | null;
  const samlRequest = formData.get('SAMLRequest') as string | null;

  return handleSLO(request, samlResponse, samlRequest);
}

// HTTP-Redirect 바인딩: 쿼리 파라미터에서 SAML 메시지 읽기
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const samlResponse = searchParams.get('SAMLResponse');
  const samlRequest = searchParams.get('SAMLRequest');

  return handleSLO(request, samlResponse, samlRequest);
}
