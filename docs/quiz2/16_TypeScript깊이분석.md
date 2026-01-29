# 📚 16단계: TypeScript 깊이 분석 (타입의 세계)

> 🎯 목표: "이 프로그램의 TypeScript가 왜 그렇게 쓰인가" 이해
> 📖 타입 안전 = 버그 방지의 최선!

---

### Q1. interface — "계약서"

**질문**: SessionData interface가 왜 필요한가?

```typescript
export interface SessionData {
  user?: { id: string; email: string; name: string; role: 'admin' | 'user' };
  saml?: { sessionIndex: string; nameID: string };
  metadata?: { loginAt: number; expiresAt: number };
}
```

✅ **답**: **세션의 형태를 정의!** 올바르지 않은 값을 넣으면 오류!

> 💡:
> ```typescript
> // interface 없이:
> session.user = { namee: "홍길동" }; // typo! 오류 안 감지!
>
> // interface 있으면:
> session.user = { namee: "홍길동" }; // ❌ 오류! "namee는 없는 속성!"
> session.user = { name: "홍길동" };  // ✅ 맞음!
> ```
> → interface = "이런 형태여야 해!" 라는 규칙!

---

### Q2. 유니온 타입 — "A 또는 B"

**질문**: `role: 'admin' | 'user'` 에서 `|` 는 무엇인가?

✅ **답**: **"또는"의 의미!** admin 또는 user만 가능!

> 💡:
> ```typescript
> role: 'admin' | 'user'  // ✅ admin 또는 user만!
>
> // 이거 가능?
> role = 'superuser';  // ❌ 오류! admin|user 중 하나여야 함
> role = 'admin';      // ✅ OK!
> role = 'user';       // ✅ OK!
> ```
> → 선택지를 제한하는 도구!
> → RBAC에서 정확히 몇 가지 역할인지 명시!

---

### Q3. Optional (?) — "있을 수도 없을 수도"

**질문**: `user?: {...}` 의 `?` 와 `user: {...}` 의 차이?

✅ **답**:
```
user?: {...}  → undefined 가능! (로그인 안 된 경우)
user: {...}   → 반드시 있어야 함! (항상 필수)
```

> 💡 왜 세션은 optional?
> ```
> 로그인 안 된 사람:
>   session.user = undefined  ← ? 없으면 타입 오류!
>
> 로그인된 사람:
>   session.user = { name: "홍길동", ... }
> ```

---

### Q4. declare module — "타입 확장"

**질문**: session.d.ts에서 `declare module "iron-session"` 을 쓰는 이유?

```typescript
declare module "iron-session" {
  interface SessionData {
    user?: { ... };
    // ...
  }
}
```

✅ **답**: iron-session 라이브러리의 **타입을 확장**하는 것!

> 💡:
> ```
> 원래 iron-session의 SessionData = {} (빈 객체)
>     ↓ declare module로 확장
> 우리의 SessionData = { user?, saml?, metadata? }
>
> → getSession() 반환값에서 session.user 사용 가능!
> → 라이브러리 코드를 수정하지 않고 타입 추가!
> ```
> → 이것을 "모듈 증가(Module Augmentation)"라 함!

---

### Q5. 타입 가드 — "if 체크"

**질문**: middleware.ts에서 왜 `session.user` 를 먼저 체크하는가?

```typescript
if (!session.user) return redirect(...);
// 여기서는 session.user가 반드시 존재!
if (session.user.role !== 'admin') ...
```

✅ **답**: **타입 가드!** 첫 번째 if 이후 TypeScript가 "user는 반드시 있다"고 안다!

> 💡:
> ```
> if (!session.user) return;
>     ↓
> TypeScript: "아! user가 undefined이면 return됐으니,
>              여기 아래에서는 user가 반드시 있다!"
>     ↓
> session.user.role  ← ✅ user.role 접근 가능!
> ```
> → if 체크 = "타입 좁이기(Narrowing)"!

---

### Q6. 제네릭 — "일반화된 타입"

**질문**: iron-session의 `getIronSession<SessionData>()` 에서 `<SessionData>` 는 무엇인가?

✅ **답**: **제네릭(Generic)!** "어떤 타입의 세션인지" 알려주는 것!

> 💡:
> ```typescript
> // 제네릭 없이:
> const session = await getIronSession(req, res);
>   // session.user → 타입 모르음! any!
>
> // 제네릭 있으면:
> const session = await getIronSession<SessionData>(req, res);
>   // session.user → SessionData의 user 타입 정확히 안다!
> ```
> → 제네릭 = "이런 종류의 데이터를 처리할 것!" 선언

---

### Q7. 문자열 리터럴 타입 — "정확한 문자열"

**질문**: TypeScript에서 `const x = 'hello'` 의 타입은 `string` 인가 아닐 수도 있는가?

✅ **답**: const로 선언하면 **정확한 문자열 값**이 타입! (Literal Type)

> 💡:
> ```typescript
> let name: string = "hello";            // 타입: string (모든 문자열)
> const cookieName = 'nextjs_saml_session';
> // TypeScript: cookieName의 타입 = 'nextjs_saml_session' (literal!)
>
> // let이면:
> let changeable = 'hello';  // 타입: string (바꺄 수 있으니까)
> ```
> → const 선언 시 정확한 값이 타입! (더 정밀한 타입 체크)

---

### Q8. Record — "키-값 타입"

**질문**: TypeScript에서 `Record<string, string>` 은 무엇을 의미하는가?

✅ **답**: **키가 string, 값도 string인 객체!**

> 💡 이 프로그램에서:
> ```typescript
> // 환경변수 타입:
> // { SAML_ENTRY_POINT: string, SAML_ATTR_EMAIL: string, ... }
> // = Record<string, string> (모든 키와 값이 문자열)
>
> const env: Record<string, string> = {
>   SAML_ENTRY_POINT: "http://...",  // string: string
>   SAML_ATTR_EMAIL: "email",        // string: string
> };
> ```
> → Record = "키-값 형태의 객체 타입"!

---

### Q9. as — "강제 타입 변환"

**질문**: 이 프로그램에서 `as` 를 쓰는 곳과 왜 쓰는가?

```typescript
const profile = result.profile as SAMLProfile;
```

✅ **답**: TypeScript가 정확히 모르는 타입을 **우리가 "이거야!" 라고 알려주는 것!**

> 💡:
> ```
> validatePostResponseAsync() 반환값:
>   → TypeScript: "... 모르는 타입" (라이브러리 내부)
>       ↓ as SAMLProfile
>   → TypeScript: "아! SAMLProfile 타입이구나!"
> ```
> → as = "나는 이 타입임을 약속한다!"
> → 잘못 쓰면 런타임 오류 가능! (주의!)

---

### Q10. Partial — "모든 속성 optional로"

**질문**: TypeScript의 `Partial<T>` 는 무엇을 하는가?

✅ **답**: T의 **모든 속성을 optional(?)로** 변경!

> 💡:
> ```typescript
> interface User {
>   name: string;    // 필수
>   email: string;   // 필수
>   role: string;    // 필수
> }
>
> type PartialUser = Partial<User>;
> // = { name?: string; email?: string; role?: string }
> //    모두 optional!
> ```
> → 세션 저장 시 "부분만 업데이트"할 때 유용!

---

### Q11. 배열 타입 — "여러 개의"

**질문**: SAMLProfile에서 속성값이 `string | string[]` 타입인 왜인가?

```typescript
[key: string]: string | string[] | undefined;
```

✅ **답**: SAML 속성이 **단일 값 또는 배열**이 될 수 있기 때문!

> 💡:
> ```
> Keycloak에서:
>   name = "홍길동"  → string (단일)
>
> Azure AD에서:
>   groups = ["admin", "users"]  → string[] (배열)
>
> → 같은 속성 이름이 어떤 IdP에서든 올 수 있음!
>   → string | string[]  (둘 다 가능!)
> ```

---

### Q12. 타입 에러 vs 런타임 에러 — "언제 잡는가?"

**질문**: TypeScript 타입 에러는 언제 발생하는가? 실행 중에도 잡는가?

✅ **답**: **컴파일 시간(빌드/IDE)에만!** 런타임에는 타입 체크 없음!

> 💡:
> ```
> 컴파일 타입 (IDE/빌드):
>   session.user = { namee: "홍길동" }
>               ↑ 빨간 밑줄! "namee는 없는 속성!"
>
> 런타임 (실행 중):
>   TypeScript 타입 정보 = 사라짐! (JS로 변환)
>   → 타입 체크 없음!
> ```
> → TypeScript = "작성 시간" 보호! (실행 보호는 별도 필요)

---

## 🎯 16단계 완료 체크
- [ ] interface의 역할 ✓
- [ ] 유니온 타입 (|) ✓
- [ ] Optional (?) 의미 ✓
- [ ] declare module 확장 ✓
- [ ] 타입 가드 (narrowing) ✓
- [ ] 제네릭 (<T>) ✓
- [ ] 리터럴 타입 ✓
- [ ] Record 타입 ✓
- [ ] as 타입 변환 ✓
- [ ] Partial 유틸리티 타입 ✓
- [ ] 배열 유니온 타입 ✓
- [ ] 컴파일 vs 런타임 타입 ✓

→ 다음: **17단계 NextJS깊이분석.md** 으로 진행! 🎉
