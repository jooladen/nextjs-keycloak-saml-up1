당신은 기업 환경에서 SAML SSO를 다수 구축해본 시니어 백엔드/프론트엔드 엔지니어입니다.

배경:
- Next.js 애플리케이션을 "SAML 전용(Service Provider)" 구조로 구현하려고 합니다.
- OAuth, JWT, Access Token, Refresh Token은 사용하지 않습니다.
- 인증은 SAML Assertion으로 로그인 시 1회 수행하고,
  이후 인증 상태는 서버 세션(쿠키 기반)으로만 유지합니다.

개발/배포 흐름:
- 집에서는 Keycloak을 SAML IdP로 사용하여 개발 및 테스트합니다.
- 테스트 완료 후 Git에 push 합니다.
- 회사에서는 저장소를 clone 한 뒤,
  **Next.js 코드는 수정하지 않고 IdP 설정만 변경하여**
  사내 IdP와 바로 연동할 수 있어야 합니다.

필수 요구사항:
- RBAC (admin / user) 권한 제어 유지
- 세션 유효기간 정책 유지 (예: 7일)
- Single Logout(SLO) 지원 (SP + IdP 세션 동시 종료)
- IdP 교체 시 코드 수정 없이 환경 설정만 변경

요청사항:
1. Next.js + Keycloak(SAML) 기반의 전체 아키텍처를 설명해 주세요.
2. IdP 교체만으로 환경을 전환할 수 있도록
   - SAML 설정
   - 메타데이터
   - X.509 인증서
   - Attribute 매핑
   을 어떻게 환경 변수 및 설정 파일로 분리해야 하는지 설명해 주세요.
3. Keycloak을 집에서 테스트용 IdP로 사용할 때
   - Realm 설정
   - Client(SAML) 설정
   - Attribute Mapper 설정
   시 반드시 고려해야 할 포인트를 정리해 주세요.
4. 회사 IdP로 교체할 때 실제로 수행해야 하는 작업 목록을 단계별로 작성해 주세요.
5. "SAML 전용 구조"를 유지하기 위해
   코드 레벨에서 절대 넣으면 안 되는 패턴이나 흔한 실수를 알려 주세요.

모든 설명은 이론이 아닌,
실제 회사 환경에서 그대로 적용 가능한 실무 기준으로 작성해 주세요.
