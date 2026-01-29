# Keycloak SAML 설정 가이드

Keycloak을 SAML Identity Provider로 설정하는 완전한 가이드입니다.

## 사전 요구사항

- Keycloak이 http://localhost:8080에서 실행 중
- Keycloak 관리자 접근 권한
- Next.js 앱이 http://localhost:3000에서 실행 중

## 1단계: Realm 생성 (선택사항)

아직 realm이 없다면:

1. Keycloak 관리자 콘솔 열기: http://localhost:8080/admin
2. 왼쪽 상단 드롭다운 클릭 ("master"라고 표시됨)
3. **Create Realm** 클릭
4. Realm name: `myrealm`
5. **Create** 클릭

## 2단계: SAML 클라이언트 생성

1. realm에서 **Clients** > **Create client** 이동
2. **General Settings**:
   - Client type: **SAML**
   - Client ID: `nextjs-saml-sp` (.env의 `SAML_ISSUER`와 일치해야 함)
   - Name: `Next.js SAML Application`
   - **Next** 클릭
3. **Login Settings**: **Save** 클릭 (다음에 설정할 예정)

## 3단계: 클라이언트 설정 구성

클라이언트의 **Settings** 탭으로 이동:

### Access Settings
- Root URL: `http://localhost:3000`
- Home URL: `http://localhost:3000`
- Valid redirect URIs: `http://localhost:3000/*`
- Valid post logout redirect URIs: `http://localhost:3000/*`
- Master SAML Processing URL: `http://localhost:3000/api/auth/callback`

### SAML Capabilities
- Name ID format: **email**
- Force POST binding: **ON**
- Front channel logout: **ON**
- Force name ID format: **OFF**
- Include AuthnStatement: **ON**
- Sign documents: **ON**
- Sign assertions: **ON**
- Signature algorithm: **RSA_SHA256**
- SAML signature key name: **KEY_ID**
- Canonicalization method: **EXCLUSIVE**
- Client signature required: **OFF** (개발) / **ON** (프로덕션)
- Force artifact binding: **OFF**
- Encrypt assertions: **OFF** (선택사항: 프로덕션에서는 ON)

### Logout Settings
- Logout service POST binding URL: `http://localhost:3000/api/auth/slo`

**Save 클릭**

## 4단계: Attribute Mapper 설정

**Client scopes** 탭 > **[your-client]-dedicated** > **Mappers** 탭으로 이동

### 4.1 Email Mapper
**Add mapper** > **By configuration** > **User Property** 클릭

- Name: `email`
- Property: `email`
- Friendly Name: `email`
- SAML Attribute Name: `email`
- SAML Attribute NameFormat: **Basic**

**Save**

### 4.2 Name Mapper
**Add mapper** > **By configuration** > **User Property** 클릭

- Name: `name`
- Property: `firstName`
- Friendly Name: `name`
- SAML Attribute Name: `name`
- SAML Attribute NameFormat: **Basic**

**Save**

### 4.3 Role Mapper (RBAC)
**Add mapper** > **By configuration** > **Role list** 클릭

- Name: `role`
- Role attribute name: `role`
- Friendly Name: `role`
- SAML Attribute NameFormat: **Basic**
- Single Role Attribute: **ON**

**Save**

## 5단계: Realm 역할 생성

1. **Realm roles** (왼쪽 사이드바)로 이동
2. **Create role** 클릭
   - Role name: `admin`
   - **Save** 클릭
3. 다시 **Create role** 클릭
   - Role name: `user`
   - **Save** 클릭

## 6단계: 테스트 사용자 생성

### 6.1 일반 사용자

1. **Users** > **Add user** 이동
2. 입력:
   - Username: `testuser`
   - Email: `testuser@example.com`
   - Email verified: **ON**
   - First name: `Test`
   - Last name: `User`
3. **Create** 클릭
4. **Credentials** 탭으로 이동
   - **Set password** 클릭
   - Password: `testpassword`
   - Temporary: **OFF**
   - **Save** 클릭
5. **Role mappings** 탭으로 이동
   - **Assign role** 클릭
   - **Filter by realm roles** 선택
   - `user` 체크
   - **Assign** 클릭

### 6.2 관리자 사용자

1. **Users** > **Add user** 이동
2. 입력:
   - Username: `admin`
   - Email: `admin@example.com`
   - Email verified: **ON**
   - First name: `Admin`
   - Last name: `User`
3. **Create** 클릭
4. **Credentials** 탭으로 이동
   - **Set password** 클릭
   - Password: `adminpassword`
   - Temporary: **OFF**
   - **Save** 클릭
5. **Role mappings** 탭으로 이동
   - **Assign role** 클릭
   - **Filter by realm roles** 선택
   - `admin` 체크
   - **Assign** 클릭

## 7단계: IdP 인증서 추출

1. **Realm Settings** > **Keys** 탭으로 이동
2. **RS256** 행 찾기
3. **Certificate** 버튼 클릭
4. 인증서 내용 복사 (BEGIN/END 라인 포함)
5. 저장 위치: `src/config/saml/certs/idp-cert.pem`

예시:
```
-----BEGIN CERTIFICATE-----
MIICmzCCAYMCBgGT...
(여러 줄)
-----END CERTIFICATE-----
```

## 8단계: 설정 확인

1. Next.js 앱 재시작 (실행 중인 경우)
2. http://localhost:3000 열기
3. "로그인" 클릭
4. Keycloak 로그인 페이지로 리다이렉트되어야 함
5. 로그인:
   - Username: `testuser`
   - Password: `testpassword`
6. `/dashboard`로 다시 리다이렉트되어야 함

## RBAC 테스트

### 사용자 접근 테스트
1. `testuser` / `testpassword`로 로그인
2. 대시보드가 표시되어야 함
3. http://localhost:3000/admin 접근 시도
4. `/dashboard`로 다시 리다이렉트되어야 함 (접근 금지)

### 관리자 접근 테스트
1. 로그아웃 후 `admin` / `adminpassword`로 로그인
2. 관리자 배지가 있는 대시보드가 표시되어야 함
3. "관리자 페이지로 이동" 버튼 클릭
4. 관리자 페이지가 표시되어야 함

## 문제 해결

### 문제: "No SAML Response"
- Keycloak 클라이언트 설정에서 ACS URL이 올바른지 확인
- Master SAML Processing URL 확인: `http://localhost:3000/api/auth/callback`

### 문제: "Authentication failed"
- 브라우저 콘솔과 Next.js 로그 확인
- `src/config/saml/certs/idp-cert.pem`에 IdP 인증서가 올바른지 확인
- 인증서에 추가 공백이나 문자가 없는지 확인

### 문제: "Missing required attributes"
- Attribute mapper가 올바르게 설정되었는지 확인
- 사용자에게 email과 firstName이 설정되어 있는지 확인
- Keycloak의 "Evaluate" 기능을 사용하여 attribute 매핑 테스트

### 문제: Certificate validation error
- Keycloak에서 Sign assertions가 ON인지 확인
- IdP 인증서가 Keycloak의 것과 일치하는지 확인
- 시간 차이가 없는지 확인 (시스템 시간 불일치)

## 고급 설정

### 클라이언트 서명 활성화 (프로덕션)

1. SP 인증서 생성:
```bash
cd src/config/saml/certs
openssl req -x509 -newkey rsa:2048 \
  -keyout sp-private-key.pem \
  -out sp-cert.pem \
  -days 3650 -nodes \
  -subj "/CN=nextjs-saml-sp"
```

2. `.env.local` 업데이트:
```bash
SAML_SP_SIGN_REQUESTS=true
SAML_SP_PRIVATE_KEY_PATH=./src/config/saml/certs/sp-private-key.pem
SAML_SP_CERT_PATH=./src/config/saml/certs/sp-cert.pem
```

3. Keycloak 클라이언트 설정에서:
   - **Client signature required**를 **ON**으로 설정
   - **Keys** 탭으로 이동
   - **Import key** 클릭
   - `sp-cert.pem`의 내용 붙여넣기
   - **Import** 클릭

## 프로덕션 체크리스트

- [ ] 모든 비밀번호를 기본값에서 변경
- [ ] SAML_SP_SIGN_REQUESTS 활성화
- [ ] SSL/TLS 활성화 (HTTPS URL 사용)
- [ ] Client signature required를 ON으로 설정
- [ ] 적절한 세션 타임아웃 설정
- [ ] 모니터링과 로깅 설정
- [ ] IdP 인증서 백업
- [ ] 인증서 교체 절차 문서화
- [ ] 로그아웃 플로우 테스트 (SLO)
- [ ] RBAC 권한 검증
