# 📚 TOP 10 완전 레퍼런스 가이드

> **대상 독자**: 전체 시스템을 유지보수하고 프로덕션 배포를 담당하는 팀

**학습 전제조건**:
- ✅ `docs/top3_core_files.md` 완독
- ✅ `docs/top5_authentication_core.md` 완독
- ✅ 로그인 플로우 완전 이해

**이 문서의 목적**:
- ✅ 전체 10개 파일의 역할과 API 레퍼런스
- ✅ 로그아웃(SLO) 플로우 완전 이해
- ✅ 프로덕션 배포 가이드
- ✅ 고급 커스터마이징 및 확장

---

## 📊 TOP 10 파일 전체 개요

### 파일 우선순위 요약

| 순위 | 파일 | 역할 | 라인 | 중요도 | 학습 단계 |
|------|------|------|------|--------|----------|
| 1 | `middleware.ts` | 🚪 게이트키퍼 | 51 | ⭐⭐⭐ | Week 1 |
| 2 | `session.ts` | 🔐 세션 관리 | 62 | ⭐⭐⭐ | Week 1 |
| 3 | `callback/route.ts` | 🎫 인증 콜백 | 78 | ⭐⭐⭐ | Week 1 |
| 4 | `attribute-mapping.ts` | 🔄 속성 어댑터 | 43 | ⭐⭐ | Week 2 |
| 5 | `saml.ts` | ⚙️ SAML 설정 | 39 | ⭐⭐ | Week 2 |
| 6 | `env.ts` | ✅ 환경변수 검증 | 23 | ⭐⭐ | Week 2 |
| 7 | `logout/route.ts` | 🔓 SP-Initiated SLO | 45 | ⭐ | Week 3 |
| 8 | `slo/route.ts` | 🔄 SLO 콜백 | 68 | ⭐ | Week 3 |
| 9 | `session-cleanup.ts` | 🧹 세션 정리 | 64 | ⭐ | Week 3 |
| 10 | `session.d.ts` | 📝 세션 타입 | 18 | ⭐ | Week 3 |

---

## 📁 파일 6: src/lib/utils/env.ts (환경변수 검증)

### 📌 파일 개요

**역할**: Zod로 환경변수 타입 검증 및 중앙화
**라인 수**: 23 lines
**핵심 책임**:
- 환경변수 존재 확인
- 타입 변환 (문자열 → boolean, number)
- 유효성 검증 (URL 형식, 최소 길이)

### 코드 분석

```typescript
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32),
  SAML_ENTRY_POINT: z.string().url(),
  SAML_ISSUER: z.string(),
  SAML_CALLBACK_URL: z.string().url(),
  SAML_LOGOUT_URL: z.string().url(),
  SAML_LOGOUT_CALLBACK_URL: z.string().url(),
  SAML_CERT_PATH: z.string(),
  SAML_SP_SIGN_REQUESTS: z.string().transform(v => v === 'true'),
  SAML_SP_PRIVATE_KEY_PATH: z.string().optional(),
  SAML_SP_CERT_PATH: z.string().optional(),
  SAML_ATTR_EMAIL: z.string(),
  SAML_ATTR_NAME: z.string(),
  SAML_ATTR_ROLE: z.string(),
  SESSION_MAX_AGE: z.string().transform(Number),
});

export const env = envSchema.parse(process.env);
```

### 주요 기능

| 환경변수 | 타입 | 검증 | 설명 |
|----------|------|------|------|
| `NODE_ENV` | enum | development/production/test | 실행 환경 |
| `SESSION_SECRET` | string | 최소 32자 | AES-256 암호화 키 |
| `SAML_ENTRY_POINT` | string | URL 형식 | IdP SSO URL |
| `SAML_SP_SIGN_REQUESTS` | boolean | 문자열 → boolean | SP 서명 활성화 |
| `SESSION_MAX_AGE` | number | 문자열 → 숫자 | 세션 만료 시간(초) |

### 실무 적용

**추가 환경변수 (회사 속성)**:
```typescript
const envSchema = z.object({
  // ... (기존)

  // 추가 SAML 속성
  SAML_ATTR_DEPARTMENT: z.string().optional(),
  SAML_ATTR_EMPLOYEE_ID: z.string().optional(),
  SAML_ATTR_JOB_TITLE: z.string().optional(),

  // 로깅 설정
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Redis (고급)
  REDIS_URL: z.string().url().optional(),
});
```

### 에러 처리

```typescript
// 환경변수 없거나 잘못된 경우
try {
  export const env = envSchema.parse(process.env);
} catch (error) {
  console.error('Environment validation failed:');
  if (error instanceof z.ZodError) {
    error.errors.forEach(err => {
      console.error(`- ${err.path.join('.')}: ${err.message}`);
    });
  }
  process.exit(1);
}
```

---

## 📁 파일 7: src/app/api/auth/logout/route.ts (SP-Initiated SLO)

### 📌 파일 개요

**역할**: SP-Initiated Single Logout 시작점
**라인 수**: 45 lines
**실행 시점**: 사용자가 로그아웃 버튼 클릭
**핵심 책임**:
- SAML LogoutRequest 생성
- Keycloak으로 리다이렉트
- 에러 시 로컬 세션만 삭제

### 코드 분석

```typescript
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
```

### SP-Initiated SLO 플로우

```
사용자                   logout/route.ts        Keycloak IdP           slo/route.ts
  │                           │                      │                      │
  │─ GET /api/auth/logout ───>│                      │                      │
  │                           │                      │                      │
  │                           │ [세션 확인]           │                      │
  │                           │ nameID: user@...     │                      │
  │                           │ sessionIndex: _abc   │                      │
  │                           │                      │                      │
  │                           │─ getLogoutUrlAsync() │                      │
  │                           │                      │                      │
  │<─ redirect ───────────────│                      │                      │
  │  (Keycloak LogoutRequest) │                      │                      │
  │                                                  │                      │
  │────────────────────────────────────────────────>│                      │
  │                                                  │                      │
  │                                                  │ [Keycloak SLO 처리]  │
  │                                                  │ • IdP 세션 삭제       │
  │                                                  │ • 다른 SP 로그아웃    │
  │                                                  │                      │
  │                                                  │─ POST /api/auth/slo ─>│
  │                                                  │  (LogoutResponse)     │
  │                                                                         │
  │                                                                         │ [검증]
  │                                                                         │ [세션 삭제]
  │<─ redirect /login ──────────────────────────────────────────────────────│
```

### 주요 포인트

1. **세션 삭제 시점**: `/api/auth/slo` 콜백에서만!
   - `logout/route.ts`에서 삭제하면 → SLO 콜백에서 검증 불가
2. **RelayState**: 로그아웃 후 돌아갈 URL (현재 비어있음)
3. **에러 처리**: 무조건 로그인 페이지로 (사용자 경험)

---

## 📁 파일 8: src/app/api/auth/slo/route.ts (SLO 콜백)

### 📌 파일 개요

**역할**: Single Logout 콜백 처리 (SP/IdP-Initiated 모두)
**라인 수**: 68 lines
**실행 시점**:
- SP-Initiated: Keycloak이 LogoutResponse 전송
- IdP-Initiated: Keycloak이 LogoutRequest 전송
**핵심 책임**:
- LogoutResponse 검증 (SP-Initiated)
- LogoutRequest 검증 (IdP-Initiated)
- 세션 정리 및 리다이렉트

### 코드 분석

```typescript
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
```

### SP-Initiated vs IdP-Initiated SLO

```
┌─────────────────────────────────────────────────────────────┐
│                    SP-Initiated SLO                         │
│  (사용자가 우리 앱에서 로그아웃 버튼 클릭)                      │
└─────────────────────────────────────────────────────────────┘

우리 앱 ─[LogoutRequest]───> Keycloak
                              ↓
                        [IdP 세션 삭제]
                              ↓
우리 앱 <─[LogoutResponse]── Keycloak
  ↓
[세션 삭제]
  ↓
[/login 리다이렉트]


┌─────────────────────────────────────────────────────────────┐
│                   IdP-Initiated SLO                          │
│  (관리자가 Keycloak에서 사용자 세션 강제 종료)                  │
└─────────────────────────────────────────────────────────────┘

Keycloak ─[LogoutRequest]───> 우리 앱
                                ↓
                          [세션 삭제]
                                ↓
Keycloak <─[LogoutResponse]─── 우리 앱 (현재 미구현)
                              ↓
                        [SLO 완료]

주의: 현재 구현은 IdP-Initiated 시 응답 안 보냄
→ Keycloak은 타임아웃 후 완료 처리
→ 실무에서는 saml.getLogoutResponseUrl() 사용 권장
```

### HTTP 바인딩

| 바인딩 | 메서드 | 데이터 위치 | 사용처 |
|--------|--------|-------------|--------|
| **POST** | POST | FormData | 대부분의 IdP (Keycloak, Azure AD) |
| **Redirect** | GET | Query String | 일부 IdP (Okta) |

### 303 See Other 리다이렉트

```typescript
// 303 See Other: POST → GET 변환
// 사용자가 새로고침해도 POST 재전송 안 됨

// 302 (기본값): POST → POST (문제!)
// 사용자 새로고침 → FormData 재전송 → 에러

return await createLogoutResponse(url, 303);
```

---

## 📁 파일 9: src/lib/auth/session-cleanup.ts (세션 정리)

### 📌 파일 개요

**역할**: 세션 정리 유틸리티 (3중 삭제)
**라인 수**: 64 lines
**핵심 책임**:
- iron-session destroy
- 서버 쿠키 삭제
- 클라이언트 쿠키 삭제

### 코드 분석

```typescript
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
```

### 3중 삭제 전략 (Belt-and-Suspenders)

```
1️⃣ Iron-Session Destroy
   session.destroy()
   → 서버 메모리/디스크에서 세션 데이터 삭제
   → 쿠키 암호화 키 무효화

2️⃣ Server Cookie Deletion
   response.cookies.delete('session')
   → Set-Cookie: session=; Max-Age=0
   → 브라우저에 쿠키 삭제 지시

3️⃣ Client Cookie Clearing
   response.cookies.set('session', '', { maxAge: 0 })
   → Set-Cookie: session=''; Max-Age=0
   → 명시적 빈 값 설정

결과: 3개 중 하나만 성공해도 세션 무효화!
```

### 사용 시나리오

```typescript
// 1. 간단한 로그아웃 (가장 일반적)
return await createLogoutResponse('/login');

// 2. SLO 콜백 (303 리다이렉트)
return await createLogoutResponse('/login', 303);

// 3. 세션만 삭제 (리다이렉트 없이)
await destroySession();

// 4. 커스텀 응답
const response = NextResponse.json({ success: true });
clearSessionCookie(response);
return response;
```

---

## 📁 파일 10: src/types/session.d.ts (세션 타입)

### 📌 파일 개요

**역할**: 세션 데이터 구조 타입 정의
**라인 수**: 18 lines
**핵심 책임**:
- iron-session 타입 확장
- TypeScript 자동완성 지원
- 타입 안전성 보장

### 코드 분석

```typescript
export interface SessionData {
  user?: {
    id: string;
    email: string;
    name: string;
    role: 'admin' | 'user';
  };
  saml?: {
    sessionIndex: string;
    nameID: string;
    nameIDFormat: string;
  };
  metadata?: {
    loginAt: number;
    expiresAt: number;
  };
}
```

### 타입 확장 (회사 요구사항)

```typescript
export interface SessionData {
  user?: {
    id: string;
    email: string;
    name: string;
    role: 'admin' | 'manager' | 'analyst' | 'user'; // 역할 확장

    // 추가 사용자 정보
    department?: string;
    employeeId?: string;
    jobTitle?: string;
    phone?: string;
    avatar?: string;
  };
  saml?: {
    sessionIndex: string;
    nameID: string;
    nameIDFormat: string;

    // 추가 SAML 정보
    issuer?: string;
    authnContext?: string;
  };
  metadata?: {
    loginAt: number;
    expiresAt: number;

    // 추가 메타데이터
    lastActivityAt?: number;
    ipAddress?: string;
    userAgent?: string;
  };

  // 추가 섹션
  preferences?: {
    language?: string;
    theme?: 'light' | 'dark';
    timezone?: string;
  };

  // 권한 (RBAC 확장)
  permissions?: string[];
}
```

### TypeScript 자동완성 효과

```typescript
// ❌ 타입 정의 없으면
const session = await getSession();
console.log(session.user.email); // 타입 오류 없음, 런타임 에러 가능

// ✅ 타입 정의 있으면
const session = await getSession();
console.log(session.user?.email); // IDE 자동완성, 옵셔널 체이닝 강제
//             ^^^^
// VS Code: user: { id: string; email: string; ... } | undefined
```

---

## 🔄 전체 아키텍처 다이어그램

### 파일 간 의존성 그래프

```
                     ┌─────────────────┐
                     │   session.d.ts  │ (타입 정의)
                     └────────┬────────┘
                              │ extends
                              ▼
┌──────────────┐      ┌─────────────────┐
│   env.ts     │─────>│   session.ts    │
└──────────────┘      └────────┬────────┘
      │                        │
      │ import                 │ import
      ▼                        ▼
┌──────────────────────────────────────────────────────┐
│                     saml.ts                          │
│  createSAMLStrategy() → SAML 객체                     │
└──────────────┬───────────────────────────────────────┘
               │
               │ import
               ▼
┌──────────────────────────────────────────────────────┐
│             attribute-mapping.ts                      │
│  mapSAMLAttributes(), loadCertificate()              │
└──────────────┬───────────────────────────────────────┘
               │
               │ import
               ▼
┌──────────────────────────────────────────────────────┐
│             callback/route.ts                         │
│  SAML 인증 → 세션 생성                                 │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│               session-cleanup.ts                      │
│  destroySession(), createLogoutResponse()            │
└──────────────┬───────────────────────────────────────┘
               │
               │ import
               ▼
┌──────────────────────────────────────────────────────┐
│          logout/route.ts, slo/route.ts               │
│  SLO 시작 및 콜백                                      │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│                  middleware.ts                        │
│  모든 파일 위에서 게이트키퍼 역할                        │
│  session.ts import                                   │
└──────────────────────────────────────────────────────┘
```

### 데이터 흐름 다이어그램 (로그인 + 로그아웃)

```
[로그인 플로우]
사용자 → middleware.ts → login/route.ts → Keycloak
  ↓                                         ↓
  ← callback/route.ts ←─────────────────────┘
    ├─ saml.ts (validatePostResponseAsync)
    ├─ attribute-mapping.ts (mapSAMLAttributes)
    └─ session.ts (session.save)
  ↓
대시보드 → middleware.ts (세션 검증 통과)

[로그아웃 플로우]
사용자 → logout/route.ts → Keycloak SLO
  ↓                           ↓
  ← slo/route.ts ←────────────┘
    └─ session-cleanup.ts (destroySession)
  ↓
로그인 페이지
```

---

## 🚀 프로덕션 배포 가이드

### Phase 1: 환경 준비

#### 1.1. 환경변수 설정 (.env.production)

```bash
# Node 환경
NODE_ENV=production

# 앱 URL (HTTPS 필수!)
NEXT_PUBLIC_APP_URL=https://myapp.example.com

# 세션 설정
SESSION_SECRET=<openssl rand -base64 32 결과>
SESSION_MAX_AGE=86400  # 1일 (보안 정책에 따라)

# SAML IdP 설정
SAML_ENTRY_POINT=https://keycloak.example.com/realms/production/protocol/saml
SAML_ISSUER=https://myapp.example.com
SAML_CALLBACK_URL=https://myapp.example.com/api/auth/callback
SAML_LOGOUT_URL=https://keycloak.example.com/realms/production/protocol/saml/logout
SAML_LOGOUT_CALLBACK_URL=https://myapp.example.com/api/auth/slo

# IdP 인증서 (프로덕션 인증서로!)
SAML_CERT_PATH=certs/production-idp-cert.pem

# SP 서명 (프로덕션 필수!)
SAML_SP_SIGN_REQUESTS=true
SAML_SP_PRIVATE_KEY_PATH=certs/sp-private-key.pem
SAML_SP_CERT_PATH=certs/sp-cert.pem

# SAML 속성 매핑
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=cn
SAML_ATTR_ROLE=roles
```

#### 1.2. 인증서 생성

```bash
# SP 인증서 생성 (10년 유효)
openssl req -newkey rsa:2048 -new -nodes -x509 -days 3650 \
  -keyout certs/sp-private-key.pem \
  -out certs/sp-cert.pem \
  -subj "/C=KR/ST=Seoul/L=Seoul/O=MyCompany/CN=myapp.example.com"

# 권한 설정 (중요!)
chmod 600 certs/sp-private-key.pem
chmod 644 certs/sp-cert.pem

# IdP 인증서 다운로드
# Keycloak: Realm Settings → Keys → RS256 → Certificate 다운로드
# → certs/production-idp-cert.pem 저장
```

#### 1.3. SESSION_SECRET 생성

```bash
# 32자 이상 랜덤 문자열 생성
openssl rand -base64 32
# 출력 예: abc123...xyz789

# .env.production에 복사
SESSION_SECRET=abc123...xyz789
```

---

### Phase 2: IdP 설정 (Keycloak 예시)

#### 2.1. 프로덕션 Realm 생성

```
Keycloak Admin Console
→ Create Realm
→ Name: production
→ Enabled: ON
```

#### 2.2. SAML Client 생성

```
Clients → Create client
→ Client type: SAML
→ Client ID: https://myapp.example.com
→ Save

Settings 탭:
- Valid Redirect URIs: https://myapp.example.com/*
- Master SAML Processing URL: https://myapp.example.com/api/auth/callback
- IDP-Initiated SSO URL name: (비워둠)
- Force POST Binding: ON
- Front Channel Logout: ON
- Force Name ID Format: ON
- Name ID Format: email
- Sign Assertions: ON
- Sign Documents: ON
- Signature Algorithm: RSA_SHA256

Advanced 탭:
- Assertion Consumer Service POST Binding URL:
  https://myapp.example.com/api/auth/callback
- Logout Service POST Binding URL:
  https://myapp.example.com/api/auth/slo
```

#### 2.3. SP 인증서 등록

```
Keys 탭
→ Import
→ Upload: certs/sp-cert.pem
→ Save
```

#### 2.4. 속성 매핑 (Mappers)

```
Mappers 탭 → Add mapper → By configuration → User Property

1. Email:
   - Name: email
   - Property: email
   - SAML Attribute Name: email
   - SAML Attribute NameFormat: Basic

2. Name:
   - Name: name
   - Property: firstName
   - SAML Attribute Name: cn
   - SAML Attribute NameFormat: Basic

3. Role (Realm Roles):
   - Mapper Type: Role list
   - Name: roles
   - Role attribute name: roles
   - SAML Attribute NameFormat: Basic
```

---

### Phase 3: Next.js 빌드 및 배포

#### 3.1. 빌드

```bash
# 의존성 설치
npm install --production

# 프로덕션 빌드
npm run build

# 빌드 확인
ls .next/

# 환경변수 확인
node -e "console.log(require('dotenv').config({ path: '.env.production' }))"
```

#### 3.2. Docker 배포 (권장)

**Dockerfile**:
```dockerfile
FROM node:18-alpine

WORKDIR /app

# 의존성 설치
COPY package*.json ./
RUN npm install --production

# 소스 복사
COPY . .

# 빌드
RUN npm run build

# 인증서 복사
COPY certs/ ./certs/

# 포트 노출
EXPOSE 3000

# 실행
CMD ["npm", "start"]
```

**docker-compose.yml**:
```yaml
version: '3.8'

services:
  nextjs-saml:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env.production
    volumes:
      - ./certs:/app/certs:ro
    restart: unless-stopped
```

#### 3.3. Vercel 배포

```bash
# Vercel CLI 설치
npm i -g vercel

# 배포
vercel --prod

# 환경변수 설정 (Vercel Dashboard)
# Settings → Environment Variables → Production
# .env.production의 모든 변수 추가

# 주의: 인증서 파일은 환경변수로 변환
# SAML_CERT_CONTENT=$(cat certs/production-idp-cert.pem)
# attribute-mapping.ts 수정:
# return env.SAML_CERT_CONTENT || loadCertificate(env.SAML_CERT_PATH);
```

---

### Phase 4: 보안 체크리스트

- [ ] **HTTPS 필수**: HTTP는 절대 안 됨 (쿠키 탈취 가능)
- [ ] **SESSION_SECRET 보안**:
  - [ ] 32자 이상
  - [ ] Git에 커밋 안 됨 (.gitignore)
  - [ ] 환경변수로만 관리
- [ ] **SP 개인키 보안**:
  - [ ] 파일 권한 600 (`chmod 600`)
  - [ ] Git에 커밋 안 됨
  - [ ] 서버에만 존재
- [ ] **SAML 서명 검증**:
  - [ ] `wantAssertionsSigned: true`
  - [ ] IdP 인증서 최신 버전
- [ ] **세션 만료 시간**: 보안 정책 준수 (1일~7일)
- [ ] **CORS 설정**: 필요 시 특정 도메인만 허용
- [ ] **Rate Limiting**: 로그인 API에 적용 (DDoS 방어)
- [ ] **로그 모니터링**:
  - [ ] 인증 실패 로그
  - [ ] 세션 생성/삭제 로그
  - [ ] SAML 에러 로그

---

### Phase 5: 테스트 체크리스트

#### 기능 테스트

- [ ] **로그인 플로우**:
  - [ ] 일반 사용자 로그인 → role 확인
  - [ ] 관리자 로그인 → role 확인
  - [ ] 로그인 후 `/dashboard` 접근 성공
- [ ] **세션 검증**:
  - [ ] 브라우저 쿠키 확인 (HttpOnly, Secure)
  - [ ] 세션 만료 후 자동 리다이렉트
- [ ] **RBAC**:
  - [ ] 일반 사용자 → `/admin` 접근 차단
  - [ ] 관리자 → `/admin` 접근 성공
- [ ] **로그아웃**:
  - [ ] SP-Initiated SLO → Keycloak 세션 삭제 확인
  - [ ] 로컬 세션 삭제 확인
  - [ ] 로그아웃 후 보호 페이지 접근 → 리다이렉트

#### 보안 테스트

- [ ] **SAML Assertion 변조 테스트**:
  - [ ] Burp Suite로 SAMLResponse 수정 → 거부 확인
- [ ] **세션 탈취 테스트**:
  - [ ] JavaScript로 `document.cookie` 읽기 → 실패 확인 (HttpOnly)
- [ ] **CSRF 테스트**:
  - [ ] 외부 사이트에서 POST 요청 → 쿠키 미전송 확인 (SameSite)
- [ ] **중복 Assertion 테스트**:
  - [ ] 같은 SAMLResponse 재전송 → 거부 확인

#### 성능 테스트

- [ ] **부하 테스트**:
  - [ ] 동시 로그인 100명 → 응답 시간 확인
  - [ ] 세션 검증 지연 측정 (middleware)

---

## 🔧 고급 커스터마이징

### 1. 다중 IdP 지원

```typescript
// src/lib/auth/saml-multi-idp.ts
import { SAML } from '@node-saml/node-saml';
import { env } from '@/lib/utils/env';

type IdPProvider = 'keycloak' | 'azure' | 'okta';

const idpConfigs: Record<IdPProvider, any> = {
  keycloak: {
    entryPoint: env.KEYCLOAK_ENTRY_POINT,
    idpCert: env.KEYCLOAK_CERT,
  },
  azure: {
    entryPoint: env.AZURE_ENTRY_POINT,
    idpCert: env.AZURE_CERT,
    // Azure는 긴 속성 이름 사용
  },
  okta: {
    entryPoint: env.OKTA_ENTRY_POINT,
    idpCert: env.OKTA_CERT,
  },
};

export function createSAMLStrategy(provider: IdPProvider): SAML {
  const baseConfig = {
    issuer: env.SAML_ISSUER,
    callbackUrl: env.SAML_CALLBACK_URL,
    // ... (공통 설정)
  };

  return new SAML({
    ...baseConfig,
    ...idpConfigs[provider],
  });
}

// callback/route.ts에서 사용
const provider = searchParams.get('provider') as IdPProvider || 'keycloak';
const saml = createSAMLStrategy(provider);
```

---

### 2. Redis 세션 스토어 (확장성)

```typescript
// src/lib/auth/session-redis.ts
import { createClient } from 'redis';
import { getIronSession } from 'iron-session';
import type { SessionData } from '@/types/session';

const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();

export async function getSessionWithRedis(sessionId: string): Promise<SessionData | null> {
  const data = await redis.get(`session:${sessionId}`);
  return data ? JSON.parse(data) : null;
}

export async function saveSessionToRedis(sessionId: string, data: SessionData): Promise<void> {
  await redis.setEx(
    `session:${sessionId}`,
    env.SESSION_MAX_AGE,
    JSON.stringify(data)
  );
}

// callback/route.ts 수정
const sessionId = crypto.randomUUID();
await saveSessionToRedis(sessionId, sessionData);

// 쿠키에는 sessionId만 저장
session.sessionId = sessionId;
await session.save();
```

**장점**:
- 수평 확장 (여러 서버)
- 세션 공유 (로드밸런서)
- 빠른 조회

---

### 3. 권한 기반 접근 제어 (PBAC)

```typescript
// src/types/session.d.ts 확장
export interface SessionData {
  user?: {
    // ... (기존)
    permissions?: string[]; // ['users:read', 'users:write', 'reports:read']
  };
}

// src/lib/auth/permissions.ts
export async function requirePermission(permission: string) {
  const user = await requireAuth();

  if (!user.permissions?.includes(permission)) {
    throw new Error(`Forbidden: ${permission} permission required`);
  }

  return user;
}

// API Route에서 사용
export async function DELETE(request: NextRequest) {
  await requirePermission('users:delete');

  // 사용자 삭제 로직
}
```

---

### 4. 로그 및 모니터링

```typescript
// src/lib/utils/logger.ts
import winston from 'winston';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

// callback/route.ts에 추가
logger.info('SAML authentication success', {
  userId: session.user.id,
  email: session.user.email,
  role: session.user.role,
  timestamp: new Date().toISOString(),
});

// middleware.ts에 추가
logger.warn('Unauthorized access attempt', {
  path: request.nextUrl.pathname,
  ip: request.ip,
});
```

---

### 5. 세션 활동 추적

```typescript
// src/types/session.d.ts 확장
export interface SessionData {
  metadata?: {
    loginAt: number;
    expiresAt: number;
    lastActivityAt: number; // 추가
    activityCount: number;   // 추가
  };
}

// middleware.ts 수정
if (session.user && session.metadata) {
  // 세션 만료 체크
  if (session.metadata.expiresAt < Date.now()) {
    // ... (기존)
  }

  // 활동 추적 업데이트
  session.metadata.lastActivityAt = Date.now();
  session.metadata.activityCount = (session.metadata.activityCount || 0) + 1;
  await session.save();
}

// 30분 비활동 시 자동 로그아웃
const inactiveTimeout = 30 * 60 * 1000; // 30분
if (Date.now() - session.metadata.lastActivityAt > inactiveTimeout) {
  session.destroy();
  return NextResponse.redirect(new URL('/api/auth/login', request.url));
}
```

---

## 📊 프로젝트 파일 구조 (전체)

```
nextjs-keycloak-saml/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   ├── (protected)/
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx
│   │   │   └── admin/
│   │   │       └── page.tsx
│   │   ├── api/
│   │   │   └── auth/
│   │   │       ├── login/route.ts
│   │   │       ├── callback/route.ts        ⭐ TOP 3
│   │   │       ├── logout/route.ts          ⭐ TOP 7
│   │   │       ├── slo/route.ts             ⭐ TOP 8
│   │   │       └── metadata/route.ts
│   │   └── page.tsx
│   ├── config/
│   │   ├── saml/
│   │   │   └── attribute-mapping.ts         ⭐ TOP 4
│   │   └── auth/
│   │       └── constants.ts
│   ├── lib/
│   │   ├── auth/
│   │   │   ├── saml.ts                      ⭐ TOP 5
│   │   │   ├── session.ts                   ⭐ TOP 2
│   │   │   └── session-cleanup.ts           ⭐ TOP 9
│   │   └── utils/
│   │       └── env.ts                       ⭐ TOP 6
│   ├── types/
│   │   ├── session.d.ts                     ⭐ TOP 10
│   │   └── saml.d.ts
│   └── middleware.ts                        ⭐ TOP 1
├── certs/
│   ├── idp-cert.pem
│   ├── sp-private-key.pem
│   └── sp-cert.pem
├── docs/
│   ├── top3_core_files.md                   📚 이 문서들
│   ├── top5_authentication_core.md
│   └── top10_complete_reference.md
├── .env
├── .env.production
├── .gitignore
├── package.json
└── README.md
```

---

## 🎓 학습 완료 체크리스트

### Week 1: TOP 3 마스터
- [ ] `middleware.ts` 완전 이해
  - [ ] 경로 분류 전략 설명 가능
  - [ ] 세션 검증 로직 설명 가능
  - [ ] RBAC 구현 가능
- [ ] `session.ts` 완전 이해
  - [ ] iron-session 작동 원리 설명 가능
  - [ ] 쿠키 보안 설정 설명 가능
  - [ ] 4개 헬퍼 함수 사용 가능
- [ ] `callback/route.ts` 완전 이해
  - [ ] SAML Assertion 검증 과정 설명 가능
  - [ ] 세션 생성 3단계 설명 가능
  - [ ] 역할 매핑 커스터마이징 가능

### Week 2: TOP 5 확장
- [ ] `attribute-mapping.ts` 마스터
  - [ ] Fallback 체인 설명 가능
  - [ ] 복잡한 역할 매핑 구현 가능
- [ ] `saml.ts` 마스터
  - [ ] SAML 파라미터 의미 설명 가능
  - [ ] SP 서명 설정 가능
- [ ] `env.ts` 이해
  - [ ] 환경변수 추가 가능

### Week 3: 전체 시스템
- [ ] SLO 플로우 완전 이해
  - [ ] SP-Initiated vs IdP-Initiated 차이 설명
  - [ ] 세션 정리 전략 설명
- [ ] 프로덕션 배포 가능
  - [ ] 인증서 생성 및 관리
  - [ ] IdP 설정 완료
  - [ ] 보안 체크리스트 통과

### 최종 테스트
- [ ] 화이트보드에 전체 로그인 플로우 그리기 (파일명 포함)
- [ ] 새로운 역할 추가 시 수정할 파일 3개 나열
- [ ] SAML 에러 발생 시 디버깅 방법 설명
- [ ] 회사 요구사항에 맞게 커스터마이징 계획 수립

---

## 🚨 일반적인 프로덕션 이슈 및 해결

### 1. "Invalid signature" 에러

**원인**: IdP 인증서 불일치 또는 만료

**해결**:
```bash
# 1. IdP에서 최신 인증서 다운로드
# Keycloak: Realm Settings → Keys → RS256 → Certificate

# 2. 인증서 파일 교체
cp new-idp-cert.pem certs/production-idp-cert.pem

# 3. 앱 재시작
pm2 restart nextjs-saml
```

---

### 2. "Session not found" 무한 루프

**원인**: `SESSION_SECRET` 변경 또는 불일치

**해결**:
```bash
# 1. SESSION_SECRET 확인
echo $SESSION_SECRET

# 2. .env.production과 일치하는지 확인
cat .env.production | grep SESSION_SECRET

# 3. 다르면 수정 및 재시작
# 주의: 모든 기존 세션 무효화됨!
```

---

### 3. "Clock skew too large" 에러

**원인**: 서버 시간 차이

**해결**:
```bash
# 1. NTP 동기화
sudo systemctl start systemd-timesyncd
sudo timedatectl set-ntp true

# 2. 시간 확인
date

# 3. acceptedClockSkewMs 증가 (임시)
# saml.ts:
acceptedClockSkewMs: 60000, // 60초
```

---

### 4. HTTPS에서만 작동하는 문제

**원인**: `secure: true` 쿠키는 HTTP에서 전송 안 됨

**해결**:
```typescript
// session.ts (개발 환경만)
cookieOptions: {
  secure: process.env.NODE_ENV === 'production', // ✅ 조건부
  // secure: true, // ❌ 항상 true면 localhost 안 됨
}
```

---

### 5. 로그아웃 후 뒤로가기 시 페이지 보임

**원인**: 브라우저 캐시

**해결**:
```typescript
// middleware.ts에 추가
const response = NextResponse.next();
response.headers.set('Cache-Control', 'no-store, must-revalidate');
response.headers.set('Pragma', 'no-cache');
response.headers.set('Expires', '0');
return response;
```

---

## 📚 추가 학습 자료

### 공식 문서
- [SAML 2.0 Technical Overview](http://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html)
- [Next.js Middleware](https://nextjs.org/docs/app/building-your-application/routing/middleware)
- [iron-session GitHub](https://github.com/vvo/iron-session)
- [node-saml GitHub](https://github.com/node-saml/node-saml)

### 도구
- [SAML-tracer](https://addons.mozilla.org/en-US/firefox/addon/saml-tracer/)
- [SAML Developer Tools](https://www.samltool.com/)
- [Burp Suite](https://portswigger.net/burp) (보안 테스트)

### 커뮤니티
- [Stack Overflow - SAML](https://stackoverflow.com/questions/tagged/saml)
- [Next.js Discord](https://discord.gg/nextjs)
- [Keycloak Discourse](https://keycloak.discourse.group/)

---

## 🎉 축하합니다!

**이 3개 문서를 모두 마스터했다면**:
- ✅ Next.js + Keycloak SAML 프로젝트 완전 이해
- ✅ "자다 일어나도 머리에 떠오를 정도"의 숙련도 달성
- ✅ 회사 실무 프로젝트에 자신있게 적용 가능
- ✅ 프로덕션 배포 및 유지보수 가능
- ✅ 복잡한 커스터마이징 구현 가능

**다음 단계**:
1. 회사 요구사항에 맞게 커스터마이징
2. 팀원에게 지식 공유
3. 프로덕션 배포 및 모니터링
4. 고급 기능 추가 (Redis, PBAC, 로깅)

---

**작성일**: 2024-01-29
**대상 버전**: Next.js 15+, Keycloak 23+, node-saml 5+
**문서 버전**: 1.0

**문서 작성자**: Claude Sonnet 4.5
**최종 업데이트**: 2024-01-29
