# 📚 17단계: Next.js 깊이 분석 (프레임워크의 내부)

> 🎯 목표: "Next.js가 왜 그런 규칙을 가지는가" 깊이 이해
> 📖 이 프로그램의 모든 파일이 Next.js 규칙에 의존!

---

### Q1. 서버 컴포넌트 vs 클라이언트 컴포넌트

**질문**: page.tsx 파일은 기본적으로 어떤 컴포넌트인가? 왜 세션을 읽을 수 있는가?

✅ **답**: **서버 컴포넌트!** 서버에서만 실행되므로 세션 읽기 가능!

> 💡:
> ```
> 서버 컴포넌트 (기본):
>   → Node.js에서 실행 (서버)
>   → getSession() 가능! (쿠키 접근)
>   → 클라이언트에서 코드 실행 안 됨
>
> 클라이언트 컴포넌트 ("use client"):
>   → 브라우저에서 실행
>   → useState, useEffect 사용 가능
>   → 서버 API (getSession) 불가!
> ```
> → 세션 읽기 = 반드시 서버 컴포넌트에서!

---

### Q2. "use client" — 언제 쓰는가?

**질문**: 이 프로그램에서 "use client" 가 필요한 경우는?

✅ **답**: 클릭 핸들러, useState 등 **인터랙티브 기능**이 있을 때!

> 💡 판단 기준:
> ```
> "use client" 필요:
>   → onClick, onChange 등 이벤트 핸들러
>   → useState, useEffect 사용
>   → 브라우저 API (window, document)
>
> "use client" 불필요:
>   → 순수 HTML 렌더링
>   → 데이터 조회 후 표시
>   → 세션 읽기 (서버만!)
> ```
> → 이 프로그램: 대부분 서버 컴포넌트! (세션 중심)

---

### Q3. route.ts — API만 위한 파일

**질문**: page.tsx와 route.ts를 같은 폴더에 둸을 수 있는가?

✅ **답**: **둸을 수 없음!** 같은 경로에서 page와 route는 충돌!

> 💡:
> ```
> ❌ app/api/auth/login/
>      ├── page.tsx    (UI 페이지)
>      └── route.ts    (API 핸들러) → 충돌!
>
> ✅ app/(auth)/login/
>      └── page.tsx    (로그인 UI)
>    app/api/auth/login/
>      └── route.ts    (API 핸들러)
> ```
> → page.tsx = 사용자가 "보는" 페이지
> → route.ts = 백엔드 "처리" (API)
> → 둘은 같은 폴더에 공존 불가!

---

### Q4. 동적 라우트 — "[id]"

**질문**: Next.js에서 `/users/123`, `/users/456` 같은 URL을 하나의 파일로 처리하는 방법?

✅ **답**: **동적 라우트** `[id]` 폴더!

> 💡:
> ```
> app/users/[id]/page.tsx
>
> export default async function UserPage({ params }) {
>   const userId = params.id;  // "123" 또는 "456"
> }
>
> URL /users/123 → params.id = "123"
> URL /users/456 → params.id = "456"
> ```
> → 이 프로그램에서 직접은 안 쓰지만, Next.js 핵심 기능!

---

### Q5. layout.tsx — "공통 틀"

**질문**: layout.tsx가 page.tsx를 감싸는 것은 무엇을 의미하는가?

✅ **답**: layout.tsx = **모든 하위 페이지의 공통 HTML 구조**!

> 💡:
> ```
> app/layout.tsx → 루트 레이아웃 (모든 페이지 공통)
>   → <html>, <head>, <body> 정의
>
> app/(protected)/layout.tsx → 보호 영역 공통
>   → header, navigation 등
>
> 결과:
>   layout.tsx 안에 → children (page.tsx 들음)
>   /dashboard → (protected)/layout + dashboard/page
>   /admin     → (protected)/layout + admin/page
> ```
> → layout = "공통 틀" (여러 페이지 공유!)

---

### Q6. middleware 실행 시점 — "모든 요청 전"

**질문**: middleware.ts가 실행되는 정확한 시점은 언제인가?

✅ **답**: **모든 요청에서, 페이지/API 실행 전!**

> 💡:
> ```
> 사용자 → GET /dashboard
>   ↓
> middleware.ts 실행 (먼저!)
>   → 세션 있는가? → 있음 → 통과
>   ↓
> dashboard/page.tsx 실행
>   → 대시보드 HTML 반환
> ```
> → middleware = "문지기" (먼저 확인, 통과/차단)

---

### Q7. 정적 파일 — public 폴더

**질문**: /public/cert/ 폴더의 파일은 왜 public에 있는가?

✅ **답**: **정적 파일 폴더!** URL로 직접 접근 가능!

> 💡:
> ```
> public/cert/idp-cert.pem
>   → http://localhost:3000/cert/idp-cert.pem로 접근 가능
>
> 하지만 서버 코드에서:
>   → path.resolve(process.cwd(), 'public', 'cert', 'idp-cert.pem')
>   → readFileSync로 읽기 (파일 시스템)
> ```
> → URL 접근도 가능하지만 서버가 직접 파일 읽기 사용!
> → ⚠️ 인증서를 public에 두면 누구든 다운로드 가능! (주의점)

---

### Q8. 환경변수 — 서버/클라이언트 분리

**질문**: NEXT_PUBLIC_ 접두사가 없는 변수는 클라이언트에서 읽을 수 있는가?

✅ **답**: **읽을 수 없음!** 서버만 접근 가능!

> 💡:
> ```
> NEXT_PUBLIC_APP_URL  → 클라이언트 + 서버 (공개)
> SESSION_SECRET       → 서버만! (비밀)
> SAML_ENTRY_POINT     → 서버만! (설정)
>
> → NEXT_PUBLIC_ = "브라우저에서도 쓸 것"
> → 그 외 = "서버에서만 쓰는 비밀"
> ```
> → SESSION_SECRET를 실수로 NEXT_PUBLIC_으로 하면 모두 공개! 💥

---

### Q9. 빌드 vs 런타임 — "언제 코드가 실행되는가?"

**질문**: `pnpm build` 시 env.ts의 Zod 검증이 실행되는가?

✅ **답**: 빌드 시에도 가능하지만, **런타임(pnpm start)에서 반드시 실행!**

> 💡:
> ```
> pnpm build:
>   → TypeScript 컴파일
>   → 정적 페이지 생성 가능
>
> pnpm start (런타임):
>   → 서버 실행
>   → 첫 요청 시 env.ts → Zod 검증 실행!
>   → 검증 실패 → process.exit(1) (서버 안 시작!)
> ```
> → 런타임 검증 = 가장 중요! (실제 환경변수 확인)

---

### Q10. loading.tsx — "로딩 표시"

**질문**: Next.js에서 페이지 로딩 중 "로딩..." 표시하는 파일 이름?

✅ **답**: **loading.tsx** 파일!

> 💡:
> ```
> app/(protected)/dashboard/
>   ├── page.tsx     (실제 페이지)
>   └── loading.tsx  (로딩 중 표시) ← 이거!
>
> → page.tsx가 async 작업 중:
>   → loading.tsx가 먼저 표시됨
>   → page.tsx 완료 후 교체!
> ```
> → 사용자 경험(UX) 향상을 위한 Next.js 기능!

---

### Q11. error.tsx — "오류 처리"

**질문**: Next.js에서 페이지 오류를 "깔끔하게" 처리하는 파일?

✅ **답**: **error.tsx** 파일!

> 💡:
> ```
> app/(protected)/admin/
>   ├── page.tsx    (관리자 페이지)
>   └── error.tsx   (오류 발생 시 표시) ← 이거!
>
> → requireAdmin() 실패 시:
>   → Error throw
>   → error.tsx가 잡아서 "접근 권한 없음" 표시
> ```
> → 500 오류 대신 사용자 친화적인 메시지!

---

### Q12. middleware matcher — "어떤 요청에 적용?"

**질문**: middleware.ts에서 `matcher` 설정은 무엇을 의미하는가?

```typescript
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

✅ **답**: middleware가 **적용되는 경로 패턴!**

> 💡:
> ```
> 적용됨:      적용 안 됨:
> /dashboard   /_next/static/* (정적 파일)
> /admin       /_next/image/*  (이미지 최적화)
> /api/auth/*  /favicon.ico    (파비콘)
> ```
> → 정적 파일은 빠르게 처리! (middleware 건너뜀)
> → 이 프로그램의 PUBLIC_PATHS와 다른 개념!
> → matcher = "기술적 제외", PUBLIC_PATHS = "로직 제외"

---

## 🎯 17단계 완료 체크
- [ ] 서버 vs 클라이언트 컴포넌트 ✓
- [ ] "use client" 사용 시점 ✓
- [ ] page.tsx vs route.ts ✓
- [ ] 동적 라우트 [id] ✓
- [ ] layout.tsx 공통 틀 ✓
- [ ] middleware 실행 시점 ✓
- [ ] public 폴더 정적 파일 ✓
- [ ] NEXT_PUBLIC_ 환경변수 ✓
- [ ] 빌드 vs 런타임 ✓
- [ ] loading.tsx ✓
- [ ] error.tsx ✓
- [ ] middleware matcher ✓

→ 다음: **18단계 SAML고급공격방어.md** 으로 진행! 🎉
