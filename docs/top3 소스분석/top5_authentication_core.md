# 🔐 TOP 5 인증 핵심 파일 심화 가이드

> **대상 독자**: SAML 인증 로직을 깊이 이해하고 커스터마이징하려는 개발자

**학습 전제조건**:
- ✅ `docs/top3_core_files.md` 완독 및 이해
- ✅ 기본 SAML 플로우 이해
- ✅ 세션 관리 개념 숙지

**학습 목표**:
- ✅ SAML 속성 매핑 전략 완전 이해
- ✅ IdP별 속성 차이 대응 방법
- ✅ SAML 프로토콜 설정 파라미터 마스터
- ✅ 복잡한 역할 매핑 로직 구현 능력

---

## 📊 TOP 3 → TOP 5 확장 개요

### TOP 3 복습 (간략)

| 순위 | 파일 | 역할 | 핵심 포인트 |
|------|------|------|------------|
| 1 | `middleware.ts` | 🚪 게이트키퍼 | 세션 검증, RBAC, 리다이렉트 |
| 2 | `session.ts` | 🔐 세션 관리 | iron-session, 4개 헬퍼 함수 |
| 3 | `callback/route.ts` | 🎫 인증 처리 | Assertion 검증 → 세션 생성 |

### TOP 5 추가 파일

| 순위 | 파일 | 역할 | 왜 중요한가? |
|------|------|------|-------------|
| 4 | `attribute-mapping.ts` | 🔄 속성 어댑터 | IdP별 속성 차이 흡수 |
| 5 | `saml.ts` | ⚙️ SAML 설정 | 프로토콜 파라미터 중앙 관리 |

### 파일 간 관계도

```
┌────────────────────────────────────────────────────────────┐
│                  src/lib/auth/saml.ts                      │
│               (SAML 설정 중앙 집중화)                        │
│                                                            │
│  createSAMLStrategy() → SAML 객체 반환                      │
│  • entryPoint, issuer, callbackUrl                        │
│  • idpCert (검증용 인증서)                                  │
│  • 보안 설정 (서명, 알고리즘)                                │
└──────────────────────┬─────────────────────────────────────┘
                       │
                       │ 사용
                       ▼
┌────────────────────────────────────────────────────────────┐
│           src/app/api/auth/callback/route.ts               │
│                 (인증 콜백 처리)                             │
│                                                            │
│  ① saml = createSAMLStrategy() ◄────────────────┐          │
│  ② profile = saml.validatePostResponseAsync()   │          │
│  ③ attributes = mapSAMLAttributes(profile) ─────┼─────┐   │
│  ④ session 생성                                 │     │   │
└────────────────────────────────────────────────┼─────┼───┘
                                                 │     │
                                                 │     │
                   ┌─────────────────────────────┘     │
                   │                                   │
                   │                                   │ 호출
                   │                                   ▼
                   │            ┌───────────────────────────────────────┐
                   │            │ src/config/saml/attribute-mapping.ts  │
                   │            │        (속성 매핑 로직)                │
                   │            │                                       │
                   │            │  mapSAMLAttributes(profile)           │
                   │            │  • IdP 속성 → 표준 형식               │
                   │            │  • Fallback 체인                      │
                   └────────────│  • 배열 처리                          │
                                │  • 역할 변환                          │
                                └───────────────────────────────────────┘
```

---

## 📁 파일 4: src/config/saml/attribute-mapping.ts (속성 어댑터)

### 📌 파일 개요

**역할**: IdP별 속성 차이를 흡수하는 어댑터
**라인 수**: 43 lines
**실행 시점**: `callback/route.ts`에서 profile 파싱 후
**핵심 책임**:
- IdP 속성 이름 통일 (email, cn, mail 등 → email)
- 배열 vs 단일 값 처리
- Fallback 체인 (없으면 대체값)
- 역할 변환 로직

**💡 왜 이 파일이 필요한가?**

각 IdP는 속성 이름과 형식이 다릅니다:

```typescript
// Keycloak
profile = {
  email: 'user@example.com',
  cn: '홍길동',
  roles: ['admin', 'user']
}

// Azure AD
profile = {
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'user@example.com',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': '홍길동',
  'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': 'admin'
}

// Okta
profile = {
  mail: 'user@example.com',
  displayName: '홍길동',
  groups: ['Administrators']
}
```

→ 이 파일이 모두 통일된 형식으로 변환!

---

### 🔍 라인별 상세 설명

```typescript
// ===== 1-2 lines: Import =====
import type { SAMLProfile, SAMLAttributes } from '@/types/saml';
import { env } from '@/lib/utils/env';
```

**설명**:
- `SAMLProfile`: node-saml이 반환하는 profile 타입
- `SAMLAttributes`: 우리가 정의한 표준 속성 타입
- `env`: 환경변수에서 속성 이름 읽기

**타입 구조**:
```typescript
// SAMLProfile (IdP마다 다름)
interface SAMLProfile {
  nameID?: string;
  sessionIndex?: string;
  [key: string]: any; // 동적 속성
}

// SAMLAttributes (우리 표준)
interface SAMLAttributes {
  email: string;
  name: string;
  role: string;
}
```

---

```typescript
// ===== 4-8 lines: 배열 처리 헬퍼 =====
export function mapSAMLAttributes(profile: SAMLProfile): SAMLAttributes {
  const getAttr = (attrName: string) => {
    const value = profile[attrName];
    return Array.isArray(value) ? value[0] : value;
  };
```

**설명**:
- **문제**: IdP에 따라 속성이 단일 값 또는 배열로 옴
  ```typescript
  // Keycloak: 단일 값
  profile.email = 'user@example.com'

  // Azure AD: 배열 (하나여도!)
  profile.email = ['user@example.com']
  ```
- **해결**: 배열이면 첫 요소 추출, 아니면 그대로

**사용 예시**:
```typescript
const email = getAttr('email');
// 'user@example.com' (배열이든 단일이든 항상 문자열)
```

---

```typescript
// ===== 10-17 lines: Email 추출 (Fallback 체인) =====
// Email 추출 (필수)
const email = getAttr(env.SAML_ATTR_EMAIL) || profile.nameID;

// Name 추출 (없으면 email에서 username 부분 사용)
const name = getAttr(env.SAML_ATTR_NAME) ||
             profile.nameID?.split('@')[0] ||
             email?.split('@')[0] ||
             'Unknown User';
```

**설명**:

**Email Fallback 체인** (2단계):
```
1. SAML_ATTR_EMAIL 속성 (예: 'email', 'mail')
   ↓ 없으면
2. nameID (SAML 표준 식별자, 보통 email 형식)
```

**Name Fallback 체인** (4단계):
```
1. SAML_ATTR_NAME 속성 (예: 'cn', 'displayName')
   ↓ 없으면
2. nameID에서 @ 앞부분 (예: 'user@example.com' → 'user')
   ↓ 없으면
3. email에서 @ 앞부분
   ↓ 없으면
4. 'Unknown User' (최후 방어)
```

**💡 Fallback 패턴의 장점**:
- IdP가 name 속성을 안 보내도 동작
- nameID가 email 형식이면 자동 파싱
- 절대 `undefined` 반환 안 함 (에러 방지)

**🎯 실무 수정: 다양한 IdP 지원**:

```typescript
// Azure AD는 긴 속성 이름 사용
const azureEmailAttr = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress';
const azureNameAttr = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name';

// Multi-IdP 지원
const email = getAttr(env.SAML_ATTR_EMAIL) ||
              getAttr(azureEmailAttr) ||
              getAttr('mail') ||
              profile.nameID ||
              '';

const name = getAttr(env.SAML_ATTR_NAME) ||
             getAttr(azureNameAttr) ||
             getAttr('displayName') ||
             getAttr('cn') ||
             profile.nameID?.split('@')[0] ||
             email?.split('@')[0] ||
             'Unknown User';
```

---

```typescript
// ===== 19-28 lines: Role 추출 (배열 처리) =====
// Role 추출 (배열이면 admin이 포함되어 있는지 확인)
const roleValue = profile[env.SAML_ATTR_ROLE];
let role = 'user';

if (Array.isArray(roleValue)) {
  // 배열에서 'admin' 역할이 있는지 확인
  role = roleValue.includes('admin') ? 'admin' : 'user';
} else if (roleValue) {
  role = roleValue;
}
```

**설명**:
- **배열 역할**: `['user', 'admin']` → 'admin' 우선
- **단일 역할**: `'admin'` → 그대로 사용
- **없음**: `'user'` 기본값

**💡 배열 역할이 오는 경우**:
```xml
<!-- Keycloak: 사용자가 여러 그룹에 속할 때 -->
<saml:Attribute Name="roles">
  <saml:AttributeValue>user</saml:AttributeValue>
  <saml:AttributeValue>admin</saml:AttributeValue>
  <saml:AttributeValue>manager</saml:AttributeValue>
</saml:Attribute>
```

**🎯 실무 수정: 복잡한 역할 매핑**:

**예시 1: 우선순위 역할 선택**
```typescript
const roleValue = profile[env.SAML_ATTR_ROLE];
let role: 'admin' | 'manager' | 'analyst' | 'user' = 'user';

if (Array.isArray(roleValue)) {
  // 우선순위: admin > manager > analyst > user
  if (roleValue.includes('admin')) {
    role = 'admin';
  } else if (roleValue.includes('manager')) {
    role = 'manager';
  } else if (roleValue.includes('analyst')) {
    role = 'analyst';
  } else {
    role = 'user';
  }
} else if (roleValue) {
  // 단일 값은 매핑 테이블 사용
  const roleMap: Record<string, typeof role> = {
    'ROLE_ADMIN': 'admin',
    'ROLE_MANAGER': 'manager',
    'ROLE_ANALYST': 'analyst',
    'ROLE_USER': 'user',
  };
  role = roleMap[roleValue] || 'user';
}
```

**예시 2: 그룹 기반 역할 매핑**
```typescript
// Okta는 'groups' 속성으로 전송
const groups = profile.groups || [];
let role: 'admin' | 'manager' | 'user' = 'user';

if (Array.isArray(groups)) {
  if (groups.includes('Administrators')) {
    role = 'admin';
  } else if (groups.includes('Managers') || groups.includes('Team Leads')) {
    role = 'manager';
  }
}

// SAML 속성도 체크 (fallback)
const roleAttr = profile[env.SAML_ATTR_ROLE];
if (!role && roleAttr) {
  role = roleAttr === 'admin' ? 'admin' : 'user';
}
```

**예시 3: 비즈니스 로직 기반 역할**
```typescript
// 부서 + 직급으로 역할 결정
const department = getAttr(env.SAML_ATTR_DEPARTMENT);
const jobTitle = getAttr(env.SAML_ATTR_JOB_TITLE);

let role: 'admin' | 'manager' | 'user' = 'user';

// IT 부서는 모두 admin
if (department === 'IT' || department === 'Engineering') {
  role = 'admin';
}
// 매니저 직급은 manager
else if (jobTitle?.toLowerCase().includes('manager') ||
         jobTitle?.toLowerCase().includes('director')) {
  role = 'manager';
}
// 명시적 admin 역할
else if (profile[env.SAML_ATTR_ROLE] === 'admin') {
  role = 'admin';
}
```

---

```typescript
// ===== 30-35 lines: 반환 =====
return {
  email: email || '',
  name,
  role,
};
```

**설명**:
- 표준화된 `SAMLAttributes` 객체 반환
- Email은 빈 문자열 fallback (필수 체크는 callback에서)
- Name, Role은 항상 유효한 값 보장

---

```typescript
// ===== 37-42 lines: 인증서 로딩 유틸리티 =====
export function loadCertificate(certPath: string): string {
  const fs = require('fs');
  const path = require('path');
  const fullPath = path.resolve(process.cwd(), certPath);
  return fs.readFileSync(fullPath, 'utf-8');
}
```

**설명**:
- IdP/SP 인증서를 파일에서 읽기
- `process.cwd()` 기준 상대 경로
- `saml.ts`에서 사용

**사용 예시**:
```typescript
// .env
SAML_CERT_PATH=certs/idp-cert.pem

// saml.ts
idpCert: loadCertificate(env.SAML_CERT_PATH)
// → certs/idp-cert.pem 파일 읽기
```

**💡 인증서 형식**:
```
-----BEGIN CERTIFICATE-----
MIIDXTCCAkWgAwIBAgIJAKZ...
(Base64 인코딩된 인증서)
...
-----END CERTIFICATE-----
```

---

### 🔧 실무 적용 가이드

#### ✅ 그대로 사용 가능한 부분
- `getAttr()` 헬퍼 함수 (배열 처리)
- Fallback 패턴 구조
- `loadCertificate()` 유틸리티

#### ⚠️ 수정이 필요한 부분

| 시나리오 | 수정 위치 | 수정 내용 |
|----------|----------|----------|
| **다중 IdP 지원** | Email/Name Fallback | 여러 속성 이름 시도 |
| **복잡한 역할 매핑** | Role 로직 | 우선순위, 그룹, 비즈니스 로직 |
| **추가 속성** | `mapSAMLAttributes()` | department, employeeId 등 추가 |

#### 📋 실무 적용 체크리스트

**Phase 1: IdP 속성 확인**
- [ ] SAML tracer로 실제 속성 이름 확인
- [ ] Email 속성: `______` (예: `email`, `mail`, `emailAddress`)
- [ ] Name 속성: `______` (예: `cn`, `displayName`, `name`)
- [ ] Role 속성: `______` (예: `roles`, `groups`, `memberOf`)
- [ ] 배열로 오는지 단일 값인지 확인

**Phase 2: 환경변수 설정**
- [ ] `.env`에 속성 이름 추가:
  ```
  SAML_ATTR_EMAIL=email
  SAML_ATTR_NAME=cn
  SAML_ATTR_ROLE=roles
  ```
- [ ] `src/lib/utils/env.ts`에 검증 스키마 있는지 확인

**Phase 3: 역할 매핑 구현**
- [ ] 회사 역할 목록 확인
- [ ] IdP 역할 → 우리 역할 매핑 테이블 작성
- [ ] 배열 역할 처리 로직 구현
- [ ] 기본 역할 결정 (`user`?)

**Phase 4: 추가 속성 매핑 (선택)**
- [ ] 필요한 추가 속성 목록 작성 (department, phone 등)
- [ ] `types/saml.d.ts`에 타입 추가:
  ```typescript
  export interface SAMLAttributes {
    email: string;
    name: string;
    role: string;
    department?: string;
    employeeId?: string;
  }
  ```
- [ ] `mapSAMLAttributes()`에 매핑 로직 추가
- [ ] 환경변수 추가 (`SAML_ATTR_DEPARTMENT`)

**Phase 5: 테스트**
- [ ] 다양한 사용자로 로그인 테스트
- [ ] 속성 로그 확인 (`console.log(attributes)`)
- [ ] 역할이 올바르게 매핑되는지 확인
- [ ] 속성 누락 시 Fallback 작동 확인

---

### 🐛 디버깅 가이드

#### 전체 Profile 로깅

```typescript
// attribute-mapping.ts의 4 line 뒤에 추가
export function mapSAMLAttributes(profile: SAMLProfile): SAMLAttributes {
  // 🔍 전체 profile 출력
  console.log('===== RAW SAML Profile =====');
  console.log(JSON.stringify(profile, null, 2));
  console.log('============================');

  const getAttr = (attrName: string) => {
    const value = profile[attrName];
    const result = Array.isArray(value) ? value[0] : value;

    // 🔍 속성별 추출 로그
    console.log(`[getAttr] ${attrName}:`, value, '→', result);

    return result;
  };

  // ... (나머지 코드)

  const attributes = {
    email: email || '',
    name,
    role,
  };

  // 🔍 최종 결과 출력
  console.log('===== Mapped Attributes =====');
  console.log(JSON.stringify(attributes, null, 2));
  console.log('=============================');

  return attributes;
}
```

#### 일반적인 문제 및 해결

| 문제 | 원인 | 해결 |
|------|------|------|
| **Email always empty** | 속성 이름 불일치 | SAML tracer로 실제 이름 확인, `.env` 수정 |
| **Name is 'Unknown User'** | Name 속성 없음 | Fallback 체인 확인, 다른 속성 시도 |
| **Role always 'user'** | 역할 속성 이름 다름 | `SAML_ATTR_ROLE` 확인, 로그로 실제 값 확인 |
| **Array role not working** | 배열 처리 오류 | `Array.isArray()` 체크 확인 |

---

## 📁 파일 5: src/lib/auth/saml.ts (SAML 설정)

### 📌 파일 개요

**역할**: SAML 프로토콜 설정의 중앙 집중화
**라인 수**: 39 lines
**실행 시점**: 인증/로그아웃 시 SAML 객체 생성
**핵심 책임**:
- SAML 전략 설정 (IdP, SP 정보)
- 보안 설정 (서명, 암호화)
- SP 메타데이터 생성

**💡 왜 이 파일이 중요한가?**
- SAML 설정을 한곳에서 관리
- 프로덕션 vs 개발 환경 분리
- IdP 등록용 메타데이터 생성

---

### 🔍 라인별 상세 설명

```typescript
// ===== 1-3 lines: Import =====
import { SAML } from '@node-saml/node-saml';
import { loadCertificate } from '@/config/saml/attribute-mapping';
import { env } from '@/lib/utils/env';
```

**설명**:
- `@node-saml/node-saml`: SAML 프로토콜 구현 라이브러리
- `loadCertificate`: 인증서 파일 로딩
- `env`: 환경변수

---

```typescript
// ===== 5-20 lines: SAML 전략 설정 =====
export function createSAMLStrategy(): SAML {
  const config: any = {
    entryPoint: env.SAML_ENTRY_POINT,
    issuer: env.SAML_ISSUER,
    callbackUrl: env.SAML_CALLBACK_URL,
    idpCert: loadCertificate(env.SAML_CERT_PATH),

    // SLO 설정
    logoutUrl: env.SAML_LOGOUT_URL,
    logoutCallbackUrl: env.SAML_LOGOUT_CALLBACK_URL,

    // 보안 설정
    wantAssertionsSigned: true,
    signatureAlgorithm: 'sha256',
    acceptedClockSkewMs: 5000, // 5초 허용
  };
```

**설명**:

| 파라미터 | 값 | 설명 | 예시 |
|----------|-----|------|------|
| **`entryPoint`** | IdP SSO URL | 로그인 시작점 | `https://keycloak.../auth` |
| **`issuer`** | SP Entity ID | 우리 앱 식별자 | `https://myapp.com` |
| **`callbackUrl`** | ACS URL | Assertion 수신 엔드포인트 | `https://myapp.com/api/auth/callback` |
| **`idpCert`** | IdP 공개 인증서 | Assertion 서명 검증용 | PEM 형식 인증서 |
| **`logoutUrl`** | IdP SLO URL | 로그아웃 요청 엔드포인트 | `https://keycloak.../logout` |
| **`logoutCallbackUrl`** | SLO 콜백 URL | 로그아웃 응답 수신 | `https://myapp.com/api/auth/slo` |
| **`wantAssertionsSigned`** | `true` | Assertion 서명 필수 | 보안 강화 |
| **`signatureAlgorithm`** | `sha256` | 서명 알고리즘 | RSA-SHA256 |
| **`acceptedClockSkewMs`** | `5000` | 시간 오차 허용 (5초) | 서버 시간 차이 보정 |

**💡 주요 파라미터 상세**:

**1. entryPoint (IdP SSO URL)**
```
Keycloak:
https://keycloak.example.com/realms/myrealm/protocol/saml

Azure AD:
https://login.microsoftonline.com/{tenant-id}/saml2

Okta:
https://{your-domain}.okta.com/app/{app-id}/sso/saml
```

**2. issuer (SP Entity ID)**
- IdP에 등록한 우리 앱의 고유 식별자
- 보통 앱 URL 사용: `https://myapp.com`
- **중요**: IdP 설정과 정확히 일치해야 함!

**3. idpCert (IdP 공개 인증서)**
- IdP의 공개키 (Assertion 서명 검증용)
- IdP 관리 콘솔에서 다운로드
- PEM 형식 (-----BEGIN CERTIFICATE-----)

**4. wantAssertionsSigned: true**
- Assertion에 디지털 서명 필수
- 중간자 공격(MITM) 방어
- **프로덕션 필수!**

**5. acceptedClockSkewMs: 5000**
- 서버 간 시간 차이 허용 (5초)
- Assertion 유효 기간 검증 시 사용
- 너무 크면 보안 약화, 너무 작으면 실패 가능

---

```typescript
// ===== 22-26 lines: SP 서명 (프로덕션) =====
// SP 서명 (프로덕션)
if (env.SAML_SP_SIGN_REQUESTS && env.SAML_SP_PRIVATE_KEY_PATH) {
  config.privateKey = loadCertificate(env.SAML_SP_PRIVATE_KEY_PATH);
  config.decryptionPvk = config.privateKey;
}

return new SAML(config);
```

**설명**:
- **SP 서명**: 우리가 보내는 요청에 서명 (선택적)
- 프로덕션에서 보안 강화용
- IdP가 요구하는 경우 필수

**💡 SP 서명 vs IdP 서명**:

```
┌─────────────────────────────────────────────────────────────┐
│                     인증 요청 (AuthnRequest)                  │
│                                                             │
│  우리 앱 ─[SP 개인키로 서명]──> Keycloak                      │
│           (SAML_SP_PRIVATE_KEY)                             │
│                                                             │
│  Keycloak: SP 공개키로 검증                                   │
│            (SAML_SP_CERT를 IdP에 등록)                       │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     인증 응답 (Assertion)                     │
│                                                             │
│  Keycloak ─[IdP 개인키로 서명]──> 우리 앱                     │
│                                                             │
│  우리 앱: IdP 공개키로 검증                                    │
│           (SAML_CERT_PATH)                                  │
└─────────────────────────────────────────────────────────────┘
```

**SP 인증서 생성**:
```bash
# 1. 개인키 생성
openssl req -newkey rsa:2048 -new -nodes -x509 -days 3650 \
  -keyout sp-private-key.pem \
  -out sp-cert.pem

# 2. .env 설정
SAML_SP_SIGN_REQUESTS=true
SAML_SP_PRIVATE_KEY_PATH=certs/sp-private-key.pem
SAML_SP_CERT_PATH=certs/sp-cert.pem

# 3. IdP에 sp-cert.pem 등록
```

---

```typescript
// ===== 31-38 lines: SP 메타데이터 생성 =====
export async function generateSPMetadata(): Promise<string> {
  const saml = createSAMLStrategy();
  const cert = env.SAML_SP_CERT_PATH
    ? loadCertificate(env.SAML_SP_CERT_PATH).replace(/-----[^-]+-----/g, '').replace(/\n/g, '')
    : null;

  return saml.generateServiceProviderMetadata(cert);
}
```

**설명**:
- IdP에 등록할 SP 메타데이터 XML 생성
- Entity ID, ACS URL, SLO URL 포함
- SP 인증서 포함 (있으면)

**사용 예시**:
```typescript
// src/app/api/auth/metadata/route.ts
export async function GET() {
  const metadata = await generateSPMetadata();
  return new Response(metadata, {
    headers: { 'Content-Type': 'application/xml' },
  });
}

// 접속: https://myapp.com/api/auth/metadata
// → IdP에 이 URL 등록 또는 XML 복사하여 등록
```

**생성되는 XML 예시**:
```xml
<EntityDescriptor entityID="https://myapp.com">
  <SPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <!-- 서명 인증서 (있으면) -->
    <KeyDescriptor use="signing">
      <ds:KeyInfo>
        <ds:X509Data>
          <ds:X509Certificate>MIIDXTCCAkWgAwIBAgIJ...</ds:X509Certificate>
        </ds:X509Data>
      </ds:KeyInfo>
    </KeyDescriptor>

    <!-- ACS (Assertion Consumer Service) -->
    <AssertionConsumerService
      Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
      Location="https://myapp.com/api/auth/callback"
      index="0" />

    <!-- SLO (Single Logout Service) -->
    <SingleLogoutService
      Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
      Location="https://myapp.com/api/auth/slo" />
  </SPSSODescriptor>
</EntityDescriptor>
```

---

### 🔧 실무 적용 가이드

#### ✅ 그대로 사용 가능한 부분
- 전체 구조
- 보안 설정 (`wantAssertionsSigned`, `signatureAlgorithm`)
- 메타데이터 생성 함수

#### ⚠️ 선택적 수정 부분

| 파라미터 | 기본값 | 수정 시나리오 |
|----------|--------|---------------|
| `acceptedClockSkewMs` | 5000 (5초) | 서버 시간 동기화 문제 시 증가 (최대 60000) |
| SP 서명 | 조건부 | IdP가 필수로 요구하면 활성화 |
| 추가 파라미터 | - | 암호화, 추가 바인딩 등 |

#### 📋 실무 적용 체크리스트

**Phase 1: IdP 정보 수집**
- [ ] IdP SSO URL 확인 (entryPoint)
- [ ] IdP SLO URL 확인 (logoutUrl)
- [ ] IdP 공개 인증서 다운로드
- [ ] SP Entity ID 결정 (보통 앱 URL)

**Phase 2: 환경변수 설정**
- [ ] `.env` 파일 생성:
  ```
  SAML_ENTRY_POINT=https://keycloak.example.com/realms/myrealm/protocol/saml
  SAML_ISSUER=https://myapp.com
  SAML_CALLBACK_URL=https://myapp.com/api/auth/callback
  SAML_LOGOUT_URL=https://keycloak.example.com/realms/myrealm/protocol/saml
  SAML_LOGOUT_CALLBACK_URL=https://myapp.com/api/auth/slo
  SAML_CERT_PATH=certs/idp-cert.pem
  ```
- [ ] IdP 인증서 파일 저장 (`certs/idp-cert.pem`)

**Phase 3: SP 서명 설정 (프로덕션)**
- [ ] SP 인증서 생성 (openssl)
- [ ] `.env`에 추가:
  ```
  SAML_SP_SIGN_REQUESTS=true
  SAML_SP_PRIVATE_KEY_PATH=certs/sp-private-key.pem
  SAML_SP_CERT_PATH=certs/sp-cert.pem
  ```
- [ ] `sp-cert.pem`을 IdP에 등록

**Phase 4: IdP에 SP 등록**
- [ ] `/api/auth/metadata` 엔드포인트 생성
- [ ] IdP 관리 콘솔에서 SP 추가:
  - Entity ID: `https://myapp.com`
  - ACS URL: `https://myapp.com/api/auth/callback`
  - SLO URL: `https://myapp.com/api/auth/slo`
  - 메타데이터 URL: `https://myapp.com/api/auth/metadata`
- [ ] 속성 매핑 설정 (email, name, role)

**Phase 5: 테스트**
- [ ] 로그인 플로우 테스트
- [ ] Assertion 서명 검증 확인
- [ ] 로그아웃 테스트
- [ ] Clock skew 문제 없는지 확인

---

### 🐛 디버깅 가이드

#### SAML 설정 확인

```typescript
// saml.ts의 5 line 뒤에 추가
export function createSAMLStrategy(): SAML {
  const config: any = {
    // ... (설정)
  };

  // 🔍 설정 로깅 (민감 정보 제외)
  console.log('===== SAML Configuration =====');
  console.log('entryPoint:', config.entryPoint);
  console.log('issuer:', config.issuer);
  console.log('callbackUrl:', config.callbackUrl);
  console.log('logoutUrl:', config.logoutUrl);
  console.log('wantAssertionsSigned:', config.wantAssertionsSigned);
  console.log('signatureAlgorithm:', config.signatureAlgorithm);
  console.log('acceptedClockSkewMs:', config.acceptedClockSkewMs);
  console.log('SP signing enabled:', !!config.privateKey);
  console.log('==============================');

  return new SAML(config);
}
```

#### 일반적인 SAML 설정 에러

| 에러 | 원인 | 해결 |
|------|------|------|
| **Invalid signature** | `idpCert` 불일치 | IdP에서 최신 인증서 다운로드 |
| **Invalid issuer** | `issuer`가 IdP 설정과 다름 | IdP의 SP Entity ID 확인 |
| **Invalid destination** | `callbackUrl` 불일치 | IdP의 ACS URL 확인 |
| **Assertion expired** | 시간 차이 | NTP 동기화, `acceptedClockSkewMs` 증가 |
| **SAML Request signature validation failed** | SP 서명 오류 | SP 인증서가 IdP에 등록되었는지 확인 |

---

## 🔐 SAML 프로토콜 심화

### SAML 메시지 흐름

```
1️⃣ AuthnRequest (로그인 요청)
   우리 앱 → IdP
   ┌──────────────────────────────────────┐
   │ <samlp:AuthnRequest                  │
   │   ID="_abc123"                       │
   │   IssueInstant="2024-01-01T00:00:00Z"│
   │   Destination="https://idp/auth">    │
   │   <saml:Issuer>https://myapp.com     │
   │   </saml:Issuer>                     │
   │ </samlp:AuthnRequest>                │
   └──────────────────────────────────────┘

2️⃣ SAML Response (인증 응답)
   IdP → 우리 앱
   ┌──────────────────────────────────────┐
   │ <samlp:Response>                     │
   │   <saml:Assertion>                   │
   │     <ds:Signature>                   │  ← IdP 서명
   │       <ds:SignatureValue>...         │
   │     </ds:Signature>                  │
   │     <saml:Subject>                   │
   │       <saml:NameID>user@example.com  │
   │     </saml:Subject>                  │
   │     <saml:Conditions>                │  ← 시간 제약
   │       <saml:NotBefore>...            │
   │       <saml:NotOnOrAfter>...         │
   │     </saml:Conditions>               │
   │     <saml:AttributeStatement>        │  ← 사용자 정보
   │       <saml:Attribute Name="email">  │
   │     </saml:AttributeStatement>       │
   │   </saml:Assertion>                  │
   │ </samlp:Response>                    │
   └──────────────────────────────────────┘
```

### 서명 검증 원리

```
[IdP]
  ↓
[Assertion 생성]
  ↓
[SHA-256 해시]
  hash = SHA256(Assertion)
  ↓
[IdP 개인키로 암호화]
  signature = RSA_ENCRYPT(hash, idp_private_key)
  ↓
[Assertion + Signature 전송]
  ↓
[우리 앱]
  ↓
[Signature 추출]
  signature_from_assertion
  ↓
[IdP 공개키로 복호화]
  decrypted_hash = RSA_DECRYPT(signature, idp_public_key)
  ↓
[Assertion 해시 계산]
  calculated_hash = SHA256(Assertion)
  ↓
[해시 비교]
  if (decrypted_hash === calculated_hash) {
    ✅ 서명 유효 (Assertion 변조 안 됨)
  } else {
    ❌ 서명 무효 (변조 또는 잘못된 인증서)
  }
```

### Clock Skew 문제

```
[IdP 서버 시간: 10:00:05]
  ↓
  Assertion 생성:
  NotBefore: 10:00:00
  NotOnOrAfter: 10:05:00 (5분 유효)
  ↓
[네트워크 전송: 2초]
  ↓
[우리 서버 시간: 10:00:10] (3초 빠름)
  ↓
  검증:
  현재 시간 (10:00:10) >= NotBefore (10:00:00) ✅
  현재 시간 (10:00:10) < NotOnOrAfter (10:05:00) ✅
  → 통과

[Clock Skew 큰 경우]
  IdP: 10:00:00
  우리: 10:06:00 (6분 빠름)
  ↓
  현재 시간 (10:06:00) >= NotOnOrAfter (10:05:00) ❌
  → 실패!

[해결: acceptedClockSkewMs]
  실제 검증:
  (현재 - 5초) <= NotBefore <= (현재 + 5초)
  (현재 - 5초) <= NotOnOrAfter
```

---

## 🏢 IdP별 연동 가이드

### Keycloak

**설정 위치**: Clients → Create client → SAML

**필수 설정**:
```
Client ID: https://myapp.com
Valid Redirect URIs: https://myapp.com/api/auth/callback
Master SAML Processing URL: https://myapp.com/api/auth/callback
```

**속성 매핑** (Mappers):
```
email:
  - Name: email
  - SAML Attribute Name: email
  - SAML Attribute NameFormat: Basic

name:
  - Name: name
  - SAML Attribute Name: cn
  - SAML Attribute NameFormat: Basic

roles:
  - Name: roles
  - SAML Attribute Name: roles
  - SAML Attribute NameFormat: Basic
```

**인증서 다운로드**: Keys 탭 → Export → SAML Signing Certificate

---

### Azure AD

**설정 위치**: Enterprise Applications → New application → Non-gallery

**필수 설정**:
```
Identifier (Entity ID): https://myapp.com
Reply URL (ACS): https://myapp.com/api/auth/callback
Sign on URL: https://myapp.com
Logout URL: https://myapp.com/api/auth/slo
```

**속성 매핑** (Claims):
```
email:
  http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress

name:
  http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name

role:
  http://schemas.microsoft.com/ws/2008/06/identity/claims/role
```

**환경변수 조정**:
```
SAML_ATTR_EMAIL=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress
SAML_ATTR_NAME=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name
SAML_ATTR_ROLE=http://schemas.microsoft.com/ws/2008/06/identity/claims/role
```

---

### Okta

**설정 위치**: Applications → Create App Integration → SAML 2.0

**필수 설정**:
```
Single sign on URL: https://myapp.com/api/auth/callback
Audience URI (SP Entity ID): https://myapp.com
Default RelayState: (비워둠)
```

**속성 매핑**:
```
email: user.email
name: user.displayName
groups: user.groups (Group Attribute Statements)
```

**환경변수**:
```
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=name
SAML_ATTR_ROLE=groups
```

---

## 📚 다음 단계

**이 문서를 마스터했다면**:
- ✅ SAML 속성 매핑 전략 완전 이해
- ✅ IdP별 속성 차이 대응 가능
- ✅ SAML 설정 파라미터 의미 이해
- ✅ 복잡한 역할 매핑 구현 가능

**다음 학습**:
- **`docs/top10_complete_reference.md`**:
  - 로그아웃 플로우 (SLO) 상세
  - 세션 정리 전략
  - 프로덕션 배포 완전 가이드
  - 고급 커스터마이징

---

**작성일**: 2024-01-29
**대상 버전**: Next.js 15+, node-saml 5+
**문서 버전**: 1.0
