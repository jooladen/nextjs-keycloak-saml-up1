# Next.js + SAML SSO

**모든 SAML IdP와 호환되는** Next.js 15 기반 SSO 인증 시스템입니다.

> 💡 **환경 변수만 변경하면 즉시 사용 가능!** 코드 수정 없이 Azure AD, Okta, Google, Keycloak 등 모든 SAML 2.0 IdP와 연동할 수 있습니다.

## 주요 기능

- ✅ **순수 SAML 인증** - OAuth/JWT 없이 직접 SAML Assertion 검증
- ✅ **세션 관리** - iron-session을 통한 암호화 쿠키 (7일 만료)
- ✅ **역할 기반 접근 제어 (RBAC)** - SAML 속성을 통한 관리자/사용자 역할
- ✅ **Single Logout (SLO)** - IdP 세션 종료를 포함한 완전한 로그아웃
- ✅ **IdP 이식성** - 환경 변수만 변경하여 IdP 교체 가능
- ✅ **프로덕션 준비** - 보안 모범 사례, 인증서 관리
- ✅ **TypeScript** - Zod 검증을 통한 완전한 타입 지원

## 아키텍처

### 인증 플로우

```
1. 로그인:   사용자 → /api/auth/login → IdP 로그인 페이지
2. 콜백:     IdP → /api/auth/callback → SAML 검증 → 세션 생성 → /dashboard
3. 접근:     사용자 → 보호된 페이지 → 미들웨어 체크 → 허용/거부
4. 로그아웃: 사용자 → /api/auth/logout → 세션 삭제 → IdP SLO → /logout
```

### 기술 스택

- **프레임워크**: Next.js 15 (App Router)
- **SAML 라이브러리**: @node-saml/node-saml
- **세션**: iron-session (AES-256-GCM 암호화 쿠키)
- **검증**: Zod
- **언어**: TypeScript
- **스타일링**: Tailwind CSS

## 빠른 시작

### 사전 요구사항

- Node.js 18+
- pnpm (또는 npm/yarn)
- Keycloak이 http://localhost:8080에서 실행 중

### 설치

1. 저장소 복제:
```bash
git clone <your-repo-url>
cd nextjs-keycloak-saml
```

2. 의존성 설치:
```bash
pnpm install
```

3. 환경 변수 복사:
```bash
cp .env.example .env.local
```

4. [KEYCLOAK_SETUP.md](docs/KEYCLOAK_SETUP.md)를 참조하여 Keycloak 설정

5. IdP 인증서 추출:
   - Keycloak에서 인증서 가져오기 (Realm Settings > Keys > RS256 > Certificate)
   - `src/config/saml/certs/idp-cert.pem`에 저장

6. 안전한 세션 시크릿 생성:
```bash
# 32자 랜덤 시크릿 생성
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

7. `.env.local`에 세션 시크릿 업데이트 및 기타 설정 확인

8. 개발 서버 시작:
```bash
pnpm dev
```

9. http://localhost:3000 접속

## 설정

### 환경 변수

`.env.local`의 주요 변수:

```bash
# 세션 암호화 (반드시 변경)
SESSION_SECRET=your-random-32-character-secret-key

# SAML IdP 엔드포인트
SAML_ENTRY_POINT=http://localhost:8080/realms/myrealm/protocol/saml
SAML_LOGOUT_URL=http://localhost:8080/realms/myrealm/protocol/saml

# SAML 속성 매핑 (IdP별 다름)
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=name
SAML_ATTR_ROLE=role

# 세션 만료 (7일 = 604800초)
SESSION_MAX_AGE=604800
```

모든 옵션은 `.env.example`을 참조하세요.

### IdP 인증서

IdP의 공개 인증서를 다음 위치에 저장:
```
src/config/saml/certs/idp-cert.pem
```

형식:
```
-----BEGIN CERTIFICATE-----
MIICmzCCAYMCBgGT...
-----END CERTIFICATE-----
```

## 프로젝트 구조

```
nextjs-keycloak-saml/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx         # 로그인 페이지
│   │   │   └── logout/page.tsx        # 로그아웃 확인
│   │   ├── (protected)/
│   │   │   ├── dashboard/page.tsx     # 사용자 대시보드
│   │   │   └── admin/page.tsx         # 관리자 전용 페이지
│   │   ├── api/auth/
│   │   │   ├── login/route.ts         # SAML 로그인 시작
│   │   │   ├── callback/route.ts      # SAML Assertion 처리
│   │   │   ├── logout/route.ts        # 로그아웃 시작
│   │   │   ├── slo/route.ts          # Single Logout 콜백
│   │   │   └── metadata/route.ts      # SP 메타데이터 XML
│   │   └── page.tsx                   # 홈페이지
│   ├── lib/
│   │   ├── auth/
│   │   │   ├── saml.ts               # SAML 전략
│   │   │   └── session.ts            # 세션 관리
│   │   └── utils/
│   │       └── env.ts                # 환경 변수 검증
│   ├── config/
│   │   └── saml/
│   │       ├── attribute-mapping.ts   # IdP 속성 매핑
│   │       └── certs/
│   │           ├── idp-cert.pem      # IdP 인증서 (필수)
│   │           ├── sp-cert.pem       # SP 인증서 (프로덕션)
│   │           └── sp-private-key.pem # SP 개인키 (프로덕션)
│   ├── types/
│   │   ├── session.d.ts              # 세션 타입
│   │   └── saml.d.ts                 # SAML 타입
│   └── middleware.ts                  # 인증 미들웨어 + RBAC
├── docs/
│   ├── QUICK_START.md                 # 빠른 시작 가이드
│   ├── KEYCLOAK_SETUP.md             # Keycloak 설정 가이드
│   ├── PRODUCTION_CHECKLIST.md       # 프로덕션 체크리스트
│   └── IMPLEMENTATION_SUMMARY.md     # 구현 요약
├── .env.local                         # 로컬 개발 설정
├── .env.example                       # 설정 템플릿
└── .env.production                    # 프로덕션 설정
```

## API 라우트

| 엔드포인트 | 메서드 | 설명 |
|----------|--------|-------------|
| `/api/auth/login` | GET | SAML 인증 플로우 시작 |
| `/api/auth/callback` | POST | SAML Assertion 처리 및 세션 생성 |
| `/api/auth/logout` | GET | 세션 삭제 및 IdP 로그아웃 시작 |
| `/api/auth/slo` | POST/GET | IdP에서의 Single Logout 콜백 |
| `/api/auth/metadata` | GET | IdP용 SP 메타데이터 XML 생성 |

## 세션 관리

### 세션 구조

```typescript
{
  user: {
    id: string;              // SAML NameID
    email: string;           // SAML 속성에서
    name: string;            // SAML 속성에서
    role: 'admin' | 'user';  // SAML 속성에서 (RBAC)
  },
  saml: {
    sessionIndex: string;    // Single Logout용
    nameID: string;          // Single Logout용
    nameIDFormat: string;    // SAML 형식
  },
  metadata: {
    loginAt: number;         // 타임스탬프
    expiresAt: number;       // 타임스탬프 (7일)
  }
}
```

### 보안 기능

- **암호화 쿠키**: iron-session을 통한 AES-256-GCM 암호화
- **HttpOnly**: XSS 공격 방지
- **SameSite**: CSRF 보호
- **Secure**: 프로덕션에서 HTTPS 전용
- **만료**: 자동 7일 타임아웃

## RBAC (역할 기반 접근 제어)

### 역할

- **user**: 표준 사용자 접근
- **admin**: 전체 관리자 접근

### 미들웨어 보호

미들웨어 (`src/middleware.ts`)가 자동으로:
- 미인증 사용자를 로그인으로 리다이렉트
- 세션 만료 체크
- `/admin/*` 라우트에 역할 기반 접근 강제

### 페이지에서 사용법

```typescript
import { requireAuth, requireAdmin } from '@/lib/auth/session';

// 모든 인증된 사용자
export default async function DashboardPage() {
  const user = await requireAuth();
  // ...
}

// 관리자만
export default async function AdminPage() {
  const user = await requireAdmin();
  // ...
}
```

## 테스트

### 테스트 사용자 (Keycloak)

[KEYCLOAK_SETUP.md](docs/KEYCLOAK_SETUP.md) 설정 후:

**일반 사용자**
- 사용자명: `testuser`
- 비밀번호: `testpassword`
- 역할: `user`

**관리자 사용자**
- 사용자명: `admin`
- 비밀번호: `adminpassword`
- 역할: `admin`

### 테스트 플로우

1. **로그인 플로우**:
   - http://localhost:3000 접속
   - "로그인" 클릭
   - 테스트 계정으로 로그인
   - 대시보드로 리다이렉트 확인

2. **RBAC**:
   - `testuser`로 로그인
   - `/admin` 접근 시도 → `/dashboard`로 리다이렉트되어야 함
   - 로그아웃 후 `admin`으로 로그인
   - `/admin` 접근 → 성공해야 함

3. **로그아웃 플로우**:
   - "로그아웃" 클릭
   - 로그아웃 페이지로 리다이렉트 확인
   - IdP 세션 종료 확인

## 🏢 회사 IdP로 교체하기

**코드 변경 없이 환경 변수만 수정하면 됩니다!**

### 빠른 가이드

1. **IT팀에게 요청할 정보:**
   - SSO URL (Entry Point)
   - IdP 인증서 (X.509)
   - 로그아웃 URL
   - 속성 이름 (email, name, role)

2. **`.env` 파일 수정:**
   ```bash
   SAML_ENTRY_POINT=https://company-idp.com/saml/sso
   SAML_ATTR_EMAIL=email  # IdP에 맞게 변경
   SAML_ATTR_NAME=displayName
   SAML_ATTR_ROLE=groups
   ```

3. **인증서 저장:**
   ```bash
   cp company-idp-cert.pem src/config/saml/certs/idp-cert.pem
   ```

4. **완료!** 배포하세요.

**자세한 가이드:** [DEPLOYMENT.md](./DEPLOYMENT.md) 참고

## 프로덕션 배포

### 1. SP 인증서 생성

```bash
cd src/config/saml/certs
openssl req -x509 -newkey rsa:2048 \
  -keyout sp-private-key.pem \
  -out sp-cert.pem \
  -days 3650 -nodes \
  -subj "/CN=myapp-production"
```

### 2. .env.production 업데이트

```bash
NODE_ENV=production
NEXT_PUBLIC_APP_URL=https://myapp.company.com

# SP 서명 활성화
SAML_SP_SIGN_REQUESTS=true
SAML_SP_PRIVATE_KEY_PATH=./src/config/saml/certs/sp-private-key.pem
SAML_SP_CERT_PATH=./src/config/saml/certs/sp-cert.pem

# 강력한 세션 시크릿 사용
SESSION_SECRET=<64자-랜덤-hex>
```

### 3. 보안 체크리스트

- [ ] HTTPS만 사용
- [ ] SP 요청 서명 활성화
- [ ] 세션 시크릿 교체
- [ ] 인증서 보안 저장
- [ ] IdP 인증서 검증 활성화
- [ ] CORS 적절히 설정
- [ ] 모니터링/로깅 설정
- [ ] 로그아웃 플로우 테스트
- [ ] RBAC 규칙 검증
- [ ] 환경 변수 검토

## 문제 해결

### "Authentication failed"

- IdP 인증서가 올바른지 확인
- 시스템 시간 동기화 확인 (NTP)
- SAML Assertion 서명 확인

### "Missing required attributes"

- IdP의 속성 매퍼 확인
- `.env`의 속성 이름 확인
- IdP의 SAML tracer로 응답 검사

### 세션이 유지되지 않음

- SESSION_SECRET이 설정되었고 ≥32자인지 확인
- 쿠키 설정 확인 (프로덕션에서 secure)
- 미들웨어 충돌 확인

### 관리자 라우트에서 403

- SAML Assertion의 사용자 역할 확인
- 역할 속성 매핑 확인
- 알려진 관리자 사용자로 테스트

## 문서

- [Keycloak 설정 가이드](docs/KEYCLOAK_SETUP.md) - 완전한 Keycloak 설정
- [인증서 관리](src/config/saml/certs/README.md) - 인증서 처리

## 보안 고려사항

### 하지 말아야 할 것

❌ 세션에 SAML Assertion 저장
❌ SAML과 함께 JWT/OAuth 사용 (아키텍처 파괴)
❌ 인증서 검증 생략
❌ 버전 관리에 인증서 커밋
❌ 약한 세션 시크릿 사용

### 해야 할 것

✅ 모든 SAML Assertion 검증
✅ httpOnly, secure 쿠키 사용
✅ 세션 만료 구현
✅ 정기적으로 인증서 교체
✅ 인증 이벤트 로깅

## 라이선스

MIT

## 기여

기여를 환영합니다! 이슈나 PR을 열어주세요.
