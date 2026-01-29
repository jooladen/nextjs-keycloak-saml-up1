# 📚 01단계: Next.js 기본 (프레임워크가 뭐야?)

> 🎯 이 단계 완료 후: "Next.js가 무엇인지, 폴더 구조 규칙" 이해
> 📖 답은 질문 바로 아래에 있음! 읽으면서 자연스럽게 학습!

---

## 💬 Next.js가 뭐야? (한 줄로)

> **Next.js = React로 웹사이트를 만드는 프레임워크**
>
> 쉬운 말: "웹사이트 만들기의 설명서와 도구가 한 패키지로 들어온 것"

---

### Q1. "폴더 = URL" 규칙

**질문**: Next.js에서 폴더 구조가 **URL과 직접 대응**됩니다. 다음 폴더가 어떤 URL이 되는가?

```
src/app/
├── page.tsx                    → URL: /___________
├── about/page.tsx              → URL: /___________
├── dashboard/page.tsx          → URL: /___________
└── api/test/route.ts           → URL: /___________
```

✅ **답**:
```
src/app/
├── page.tsx                    → URL: /  (홈페이지)
├── about/page.tsx              → URL: /about
├── dashboard/page.tsx          → URL: /dashboard
└── api/test/route.ts           → URL: /api/test
```

> 💡 핵심 규칙:
> - **page.tsx** = 페이지 (사람이 볼 수 있는 URL)
> - **route.ts** = API (백엔드 로직, 페이지 아님)
> - **폴더 이름** = URL의 경로

---

### Q2. "괄호 폴더" — URL에 안 들어가는 폴더

**질문**: `(auth)` 처럼 **괄호로 감싼 폴더**는 URL에 어떻게 되는가?

```
src/app/
├── (auth)/
│   └── login/page.tsx          → URL: /___________
├── (protected)/
│   └── dashboard/page.tsx      → URL: /___________
```

✅ **답**:
```
(auth)/login/page.tsx           → URL: /login   (auth가 안 들어감!)
(protected)/dashboard/page.tsx  → URL: /dashboard (protected가 안 들어감!)
```

> 💡 왜 쓰는가? → **코드 정리용!** 관련 페이지를 폴더로 묶으면 IDE에서 찾기 쉬운데, URL은 깔끔하게 유지!

---

### Q3. page.tsx vs route.ts — 둘의 차이

**질문**: `page.tsx`와 `route.ts`의 차이를 설명하세요.

| | page.tsx | route.ts |
|---|---|---|
| 역할 | _____________ | _____________ |
| 사용자가 볼 수 있는가? | _____ | _____ |
| 예시 | _____________ | _____________ |

✅ **답**:

| | page.tsx | route.ts |
|---|---|---|
| 역할 | **UI 페이지** (화면 표시) | **API** (백엔드 로직) |
| 사용자가 볼 수 있는가? | ✅ 예 (눈으로 볼 수 있는 화면) | ❌ 아니오 (데이터만 처리) |
| 예시 | login/page.tsx (로그인 화면) | api/auth/login/route.ts (SAML 처리) |

> 💡 비유:
> - page.tsx = 레스토랑의 **메뉴 카드** (눈으로 보는 것)
> - route.ts = 레스토랑의 **주문 처리 시스템** (백엔드에서 일어나는 것)

---

### Q4. Server Component — "서버에서만 실행"

**질문**: Next.js의 기본 컴포넌트는 **Server Component** 입니다. 이건 뭐야?

```typescript
// 이 파일은 Server Component (기본)
export default async function Page() {
  const data = await getSession();  // ← 이런 것 가능!
  return <div>{data.user.name}</div>;
}
```

✅ **답**: **서버에서만 실행되는 컴포넌트!**

> 💡 장점:
> - `async/await` 사용 가능 (데이터 로드)
> - 세션 읽기 가능 (서버 정보에 접근)
> - 더 빠름 (클라이언트에 불필요한 코드 안 보냄)
>
> ⚠️ 주의:
> - `useState`, `useEffect` 불가 (이건 클라이언트 것)
> - 클릭 이벤트 핸들러 불가

---

### Q5. "async" 키워드의 의미

**질문**: 다음 코드에서 `async`가 없으면 어떻게 되는가?

```typescript
// ✅ async 있음
export default async function HomePage() {
  const session = await getSession();  // 세션 읽기
}

// ❌ async 없으면
export default function HomePage() {
  const session = await getSession();  // 오류! await 사용 불가
}
```

✅ **답**: `await`를 사용하려면 반드시 함수가 `async`여야 함!

> 💡 기억법:
> - `async` = "나는 기다리는 일을 할 수 있어"
> - `await` = "이 결과 나올 때까지 기다리자"
> - 둘은 항상 **세트**로 사용!

---

### Q6. import 경로의 @ 기호

**질문**: 다음 import에서 `@/`가 뭔가?

```typescript
import { getSession } from '@/lib/auth/session';
//                        ^^^ 이건 뭐야?
```

✅ **답**: `@/` = `src/` 폴더의 **별칭(shortcut)**!

> 💡 실제 경로 변환:
> ```
> @/lib/auth/session
>  ↓
> src/lib/auth/session
> ```
> → tsconfig.json에서 설정: `"@/*": ["./src/*"]`
>
> 장점: `../../../../../../lib/auth/session` 대신 깔끔하게 `@/lib/auth/session`

---

### Q7. layout.tsx — "공통 틀"

**질문**: `layout.tsx`파일은 무엇을 하는가?

✅ **답**: **모든 페이지의 공통 틀(wrapper)**!

> 💡 예시:
> ```
> layout.tsx (공통 틀)
> ┌─────────────────────────┐
> │  <header> 상단 navbar   │
> │  ┌─────────────────┐    │
> │  │  page.tsx 내용  │    │  ← 각 페이지마다 다른 부분
> │  └─────────────────┘    │
> │  <footer> 하단          │
> └─────────────────────────┘
> ```
> → layout.tsx 한 번만 작성하면, 모든 페이지에 자동 적용!

---

### Q8. 환경변수 파일 종류

**질문**: 다음 파일들의 차이를 설명하세요:

| 파일명 | 쓰는 시점 | 비밀 포함? |
|--------|-----------|------------|
| `.env.example` | _____________ | _____ |
| `.env.local` | _____________ | _____ |

✅ **답**:

| 파일명 | 쓰는 시점 | 비밀 포함? |
|--------|-----------|------------|
| `.env.example` | **템플릿** (변수명만, 값은 빈 칸) | ❌ GitHub에 올라감 |
| `.env.local` | **개발 시** 실제 값 작성 | ✅ GitHub에 안 올라감 |

> 💡 워크플로:
> ```
> 1. .env.example (템플릿) → GitHub에 commit ✅
> 2. cp .env.example .env.local
> 3. .env.local에 실제 값 작성 (비밀!) → .gitignore에 있으니 안 올라감 ✅
> ```

---

### Q9. TypeScript의 타입 정의 파일

**질문**: `src/types/session.d.ts`에서 `.d.ts`는 무엇인가?

✅ **답**: **타입 정의 파일** (Type Declaration)

> 💡 쉬운 설명:
> ```
> session.d.ts = "세션 데이터는 이런 형태야!"
>
> interface SessionData {
>   user?: {
>     id: string;        ← 반드시 문자열
>     email: string;     ← 반드시 문자열
>     role: 'admin' | 'user';  ← admin 또는 user 둘 중 하나만
>   }
> }
> ```
> → 이 형태를 벗어나면 TypeScript가 **빨간 밑줄**로 오류 표시!

---

### Q10. package.json의 scripts

**질문**: 다음 명령어들을 언제 쓰는가?

```json
"scripts": {
  "dev": "next dev",     → _____________
  "build": "next build", → _____________
  "start": "next start"  → _____________
}
```

✅ **답**:
- `pnpm dev` → **개발 중** (실제 사이트 보면서 코드 수정)
- `pnpm build` → **배포 준비** (최적화된 버전 생성)
- `pnpm start` → **배포 후 실행** (build된 버전 실행)

> 💡 개발 순서:
> ```
> 1. pnpm dev        → 개발 중 (변경하면 자동 리로드)
> 2. pnpm build      → "완성했다!" 배포 준비
> 3. pnpm start      → 배포 서버에서 실행
> ```

---

## 🎯 01단계 완료 체크
- [ ] 폴더 = URL 규칙 ✓
- [ ] 괄호 폴더 = URL에 안 들어감 ✓
- [ ] page.tsx vs route.ts 차이 ✓
- [ ] Server Component = 서버에서만 실행 ✓
- [ ] async/await 세트 사용 ✓
- [ ] @/ = src/ 별칭 ✓
- [ ] layout.tsx = 공통 틀 ✓
- [ ] 환경변수 파일 종류 ✓
- [ ] .d.ts = 타입 정의 파일 ✓
- [ ] 스크립트 dev/build/start ✓

→ 다음: **02단계 프로젝트구조.md** 으로 진행! 🎉
