# 빠른 시작 가이드

15분 안에 SAML SSO 시스템을 실행하세요!

## 사전 요구사항 확인

시작하기 전에 다음을 확인하세요:

- [ ] Node.js 18+ 설치됨 (`node --version`)
- [ ] pnpm 설치됨 (`pnpm --version`)
- [ ] Keycloak이 http://localhost:8080에서 실행 중
- [ ] Keycloak 관리자 자격증명 보유

## 1단계: 프로젝트 설정 (2분)

```bash
# 프로젝트 디렉토리로 이동
cd nextjs-keycloak-saml

# 의존성 설치
pnpm install

# 세션 시크릿 생성
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# 출력 값을 복사하세요
```

## 2단계: 환경 설정 (1분)

`.env.local`에 세션 시크릿을 업데이트하세요:

```bash
SESSION_SECRET=<생성된-시크릿을-여기에-붙여넣기>
```

Keycloak 설정과 일치하는지 다른 설정들도 확인하세요:
- `SAML_ENTRY_POINT`가 realm을 가리키는지 확인
- `SAML_CALLBACK_URL`이 http://localhost:3000/api/auth/callback을 가리키는지 확인

## 3단계: Keycloak 설정 (10분)

### 3.1 SAML 클라이언트 생성

1. Keycloak 관리자 콘솔 열기: http://localhost:8080/admin
2. realm으로 이동 (또는 `myrealm`이라는 이름으로 생성)
3. **Clients** > **Create client** 이동
4. 설정:
   - Client type: **SAML**
   - Client ID: `nextjs-saml-sp`
   - Name: `Next.js SAML Application`
   - **Save** 클릭


----

  [중요] Sign Assertions: ON
  Sign Documents: OFF (또는 ON)
  5. Advanced 탭에서 확인:
  [중요] Logout Service POST Binding URL:
  http://localhost:3000/api/auth/slo

  [중요] Logout Service Redirect Binding URL:
  http://localhost:3000/api/auth/slo
---
### 3.2 클라이언트 설정 구성
**Keys** 텝 :
**Client signature required : off

**Settings** 탭에서:

**Access Settings**:
```
Root URL: http://localhost:3000
Valid redirect URIs: http://localhost:3000/*
Master SAML Processing URL: http://localhost:3000/api/auth/callback
```

**SAML Capabilities**:
```
Name ID format: email
Force POST binding: ON
Front channel logout: ON
Sign documents: ON
Sign assertions: ON
Signature algorithm: RSA_SHA256
Client signature required: OFF
```

**Logout Settings**:
```
Logout service POST binding URL: http://localhost:3000/api/auth/slo
```

**Save** 클릭

### 3.3 Attribute Mapper 설정

**Client scopes** > **nextjs-saml-sp-dedicated** > **Mappers**로 이동

**3개의 매퍼 생성:**

**Email Mapper**:
- Add mapper > By configuration > User Property
- Name: `email`
- Property: `email`
- SAML Attribute Name: `email`
- SAML Attribute NameFormat: **Basic**
- Save

**Name Mapper**:
- Add mapper > By configuration > User Property
- Name: `name`
- Property: `firstName`
- SAML Attribute Name: `name`
- SAML Attribute NameFormat: **Basic**
- Save

**Role Mapper**:
- Add mapper > By configuration > Role list
- Name: `role`
- Role attribute name: `role`
- SAML Attribute NameFormat: **Basic**
- Single Role Attribute: **ON**
- Save

### 3.4 역할 생성

**Realm roles** > **Create role**:
1. Role name: `admin` → Save
2. Role name: `user` → Save

### 3.5 테스트 사용자 생성

**일반 사용자**:
1. **Users** > **Add user**
   - Username: `testuser`
   - Email: `testuser@example.com`
   - Email verified: **ON**
   - First name: `Test`
   - Last name: `User`
   - Save
2. **Credentials** 탭:
   - Set password: `testpassword`
   - Temporary: **OFF**
   - Save
3. **Role mappings** 탭:
   - Assign role: `user`

**관리자 사용자**:
1. **Users** > **Add user**
   - Username: `admin`
   - Email: `admin@example.com`
   - Email verified: **ON**
   - First name: `Admin`
   - Last name: `User`
   - Save
2. **Credentials** 탭:
   - Set password: `adminpassword`
   - Temporary: **OFF**
   - Save
3. **Role mappings** 탭:
   - Assign role: `admin`

### 3.6 IdP 인증서 추출

1. **Realm Settings** > **Keys** 탭으로 이동
2. **RS256** 행 찾기
3. **Certificate** 버튼 클릭
4. 전체 인증서 복사 (BEGIN/END 라인 포함)
5. 저장 위치: `src/config/saml/certs/idp-cert.pem`

예시 내용:
```
-----BEGIN CERTIFICATE-----
MIICmzCCAYMCBgGT...
(여러 줄)
-----END CERTIFICATE-----
```

## 4단계: 애플리케이션 시작 (1분)

```bash
pnpm dev
```

서버가 시작될 때까지 기다리세요. 다음과 같이 표시됩니다:
```
  ▲ Next.js 15.x.x
  - Local:        http://localhost:3000
  - Ready in Xs
```

## 5단계: 시스템 테스트 (1분)

### 일반 사용자 로그인 테스트

1. http://localhost:3000 열기
2. "로그인" 클릭
3. Keycloak으로 리다이렉트되어야 함
4. 로그인:
   - Username: `testuser`
   - Password: `testpassword`
5. `/dashboard`로 이동해야 함
6. 다음이 표시되어야 함:
   - Name: "Test User"
   - Email: "testuser@example.com"
   - Role: "user" (녹색 배지)

### 관리자 접근 테스트

1. "로그아웃" 클릭
2. 다시 "로그인" 클릭
3. 로그인:
   - Username: `admin`
   - Password: `adminpassword`
4. 다음이 표시되어야 함:
   - Role: "admin" (보라색 배지)
   - Button: "관리자 페이지로 이동"
5. 관리자 버튼 클릭
6. 관리자 페이지가 표시되어야 함

### RBAC 테스트

1. 로그아웃하고 `testuser`로 로그인
2. 접근 시도: http://localhost:3000/admin
3. `/dashboard`로 리다이렉트되어야 함 (접근 금지)

## 성공! 🎉

SAML SSO 시스템이 실행 중입니다.

## 다음 단계

### 개발용

- `src/app/(auth)`와 `src/app/(protected)`의 UI 페이지 커스터마이징
- 더 많은 역할과 권한 추가
- 기존 애플리케이션과 통합

### 프로덕션용

1. [프로덕션 배포](../README.md#프로덕션-배포) 가이드 참조
2. SP 인증서 생성
3. 회사 IdP 설정
4. `.env.production` 업데이트
5. HTTPS 활성화

## 문제 해결

### Keycloak 관리자에 접근할 수 없음
- Keycloak 실행 중인지 확인: `docker ps` 또는 Keycloak 설치 확인
- 기본 관리자 자격증명: `admin` / `admin` (Docker 사용 시)

### "No SAML Response" 오류
- Keycloak의 ACS URL이 일치하는지 확인: `http://localhost:3000/api/auth/callback`
- Client ID가 정확한지 확인: `nextjs-saml-sp`

### "Authentication failed" 오류
- IdP 인증서가 `src/config/saml/certs/idp-cert.pem`에 올바르게 복사되었는지 확인
- 인증서에 추가 공백이나 줄바꿈이 없는지 확인
- Keycloak에서 "Sign assertions"가 ON인지 확인

### "Missing required attributes" 오류
- 3개의 attribute mapper가 모두 생성되었는지 확인 (email, name, role)
- 사용자에게 email과 firstName이 설정되어 있는지 확인
- 사용자에게 역할이 할당되어 있는지 확인 (admin 또는 user)

### 세션이 작동하지 않음
- `.env.local`에 SESSION_SECRET이 설정되어 있는지 확인
- `.env.local` 변경 후 개발 서버 재시작
- 브라우저 쿠키를 지우고 다시 시도

## 도움 받기

- 전체 [Keycloak 설정 가이드](KEYCLOAK_SETUP.md) 검토
- 메인 [README](../README.md) 확인
- [프로젝트 구조](../README.md#프로젝트-구조) 참조

---

**예상 총 소요 시간: 15분**
