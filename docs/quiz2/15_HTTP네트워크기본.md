# 📚 15단계: HTTP & 네트워크 기본 (웹의 언어)

> 🎯 목표: "HTTP가 정확히 어떻게 작동하는지" 이해
> 📖 SAML과 세션 모두 HTTP 위에서 일어남!

---

### Q1. HTTP = "편지 주고받기"

**질문**: HTTP 요청(Request)과 응답(Response)의 차이?

✅ **답**:
```
요청 (Request) = 브라우저가 "이거 줘!" 라고 말함
  → "GET /dashboard" (이 페이지 줘)
  → "POST /api/auth/callback" (이 데이터 받아)

응답 (Response) = 서버가 "여기 있어!" 라고 답함
  → 200 OK + HTML (페이지 줬어)
  → 302 Found + Location: /dashboard (여기로 가라)
```

> 💡:
> ```
> 브라우저 → [요청] → 서버
> 브라우저 ← [응답] ← 서버
> ```
> → 항상 요청 먼저, 응답 후! (ping-pong!)

---

### Q2. HTTP 상태코드 — "숫자의 의미"

**질문**: 이 프로그램에서 쓰는 상태코드 5가지의 의미?

```
200 = _______________
302 = _______________
307 = _______________
401 = _______________
500 = _______________
```

✅ **답**:
```
200 = OK! 성공! (정상 응답)
302 = "여기 아니라 저기 가라!" (임시 리다이렉트)
307 = "같은 방식으로 저기 가라!" (임시 리다이렉트, 메서드 유지)
401 = "누구야? 확인 필요!" (인증 안됨)
500 = "우리 서버 잘못됐어!" (내부 오류)
```

> 💡 이 프로그램에서:
> ```
> /dashboard → 200 (정상 표시)
> /api/auth/login → 302 → Keycloak으로 리다이렉트
> /admin (일반사용자) → 307 → /dashboard로 리다이렉트
> callback 검증 실패 → 500
> ```

---

### Q3. GET vs POST — "차이점"

**질문**: login/route.ts는 GET, callback/route.ts는 POST인지 왜?

✅ **답**:
```
GET = "정보를 요청하는" 방식
  → URL에 정보 없음 (간단한 요청)
  → /api/auth/login → "로그인 시작 페이지 줘"

POST = "정보를 보내는" 방식
  → 본문(body)에 정보 실재
  → /api/auth/callback → SAMLResponse (큰 데이터!) 보내기
```

> 💡 왜 callback은 POST?
> ```
> SAMLResponse는 큰 XML (Base64 문자열)
> → GET이면 URL에 붙어야 함 (URL 길이 제한!)
> → POST이면 본문에 넣어서 전송 (크기 제한 없음!)
> ```

---

### Q4. URL 구조 — "주소 분해"

**질문**: 다음 URL의 각 부분을 설명하세요:
`https://myapp.com:3000/api/auth/login?force=true`

```
https      = _______________
myapp.com  = _______________
3000       = _______________
/api/auth/login = _______________
force=true = _______________
```

✅ **답**:
```
https      = 프로토콜 (암호화 통신!)
myapp.com  = 호스트 (서버 주소)
3000       = 포트 (문 번호 - 개발 환경)
/api/auth/login = 경로 (어떤 페이지?)
force=true = 쿼리 파라미터 (추가 조건)
```

> 💡 프로덕션 차이:
> ```
> 개발:       http://localhost:3000/api/auth/login
> 프로덕션:   https://myapp.company.com/api/auth/login
> ```

---

### Q5. 헤더(Header) — "편지의 봉투 위"

**질문**: HTTP 응답 헤더에서 쿠키를 설정하는 것은 어떤 헤더인가?

✅ **답**: **Set-Cookie** 헤더!

> 💡:
> ```
> 서버 응답 헤더:
>   Set-Cookie: nextjs_saml_session=abc123; HttpOnly; Secure; SameSite=Lax
>                ↑ 쿠키 이름=값     ↑ 옵션들
> ```
> → Set-Cookie = "이 쿠키를 브라우저에 저장해라!"
> → 우리 session.save()가 이 헤더를 자동으로 만든다!

---

### Q6. HTTPS — "암호화 통신"

**질문**: HTTP와 HTTPS의 차이? 왜 프로덕션에서는 HTTPS 필수?

✅ **답**:
```
HTTP  = 보통 편지 (누구든 읽을 수 있음!)
HTTPS = 밀봉 편지 (보내는 사람과 받는 사람만 읽어)
```

> 💡 왜 중요?
> ```
> HTTP 사용 시:
>   세션 쿠키가 URL을 오가는 중간에 해커가 읽을 수 있음!
>   → Man-in-the-Middle Attack!
>
> HTTPS 사용 시:
>   TLS 암호화 → 중간인은 아무것도 볼 수 없음!
>   → secure: true 쿠키 옵션은 HTTPS에서만 작동!
> ```

---

### Q7. 브라우저 개발도구 — "정보를 찾는 곳"

**질문**: 세션 쿠키가 제대로 저장되는지 확인하려면 개발도구에서 어디를 보아야 하는가?

✅ **답**: **Application 탭 → Cookies** 또는 **Network 탭 → Response Headers (Set-Cookie)**

> 💡 디버깅 체크:
> ```
> 방법 1: Application → Cookies → 사이트 선택
>   → nextjs_saml_session 쿠키가 있는가?
>
> 방법 2: Network → callback 요청 클릭 → Response Headers
>   → Set-Cookie: nextjs_saml_session=... 확인
> ```
> → "쿠키가 안 저장되는가?" → 여기서 확인!

---

### Q8. Form 제출 vs Fetch — "두 가지 요청 방법"

**질문**: SAML에서 SAMLResponse를 보내는 방법은 form 제출인지 fetch API인지?

✅ **답**: **Form 제출** (HTML 폼의 자동 submit)!

> 💡:
> ```
> Keycloak이 HTML을 보내는다:
>   <html>
>     <form method="POST" action="https://myapp.com/api/auth/callback">
>       <input type="hidden" name="SAMLResponse" value="PHNh...">
>       <script>document.forms[0].submit()</script>  ← 자동 제출!
>     </form>
>   </html>
> ```
> → 브라우저가 자동으로 form을 POST로 전송!
> → JavaScript fetch가 아닌 "전통적" HTML 폼 방식!

---

### Q9. 응답 타입 — "서버가 무엇을 보내는가?"

**질문**: 다음 API의 응답 타입은 무엇인가?

```
/api/auth/login    → _______________
/api/auth/callback → _______________
/api/auth/metadata → _______________
```

✅ **답**:
```
/api/auth/login    → 302 리다이렉트 (Keycloak URL로)
/api/auth/callback → 302 리다이렉트 (dashboard로)
/api/auth/metadata → 200 + XML 문자열 (SP Metadata)
```

> 💡: login과 callback은 둘 다 **리다이렉트**!
> → 사용자가 "직접 보는 페이지"가 아닌 "중간 처리"!

---

### Q10. Cookie — 브라우저의 메모

**질문**: 쿠키가 만들어지는 시점과, 다음 요청에서 자동으로 붙는 시점?

✅ **답**:
```
만들기: 서버 → Set-Cookie 헤더 → 브라우저 저장
붙기:   브라우저 → 해당 경로 요청 시 자동 첨부
```

> 💡 타임라인:
> ```
> 1. callback/route.ts → session.save()
>    → 응답에 Set-Cookie 헤더 추가
> 2. 브라우저 → "이 쿠키 저장할게"
> 3. 다음 요청 (예: /dashboard)
>    → 브라우저: "같은 사이트? path: /? 맞아! 붙어!"
>    → Cookie: nextjs_saml_session=abc123
> 4. middleware.ts → getSession() → 쿠키 복호화!
> ```

---

### Q11. 요청 순서 — "여행 경로"

**질문**: 사용자가 /dashboard를 방문할 시 Network 탭에서 볼 수 있는 요청 순서:

✅ **답**:
```
세션이 있는 경우:
1. GET /dashboard → middleware 실행 (세션 쿠키 확인)
2. 세션 있음 → 200 OK + HTML (대시보드)
3. 정적 파일들 (CSS, JS, 이미지) 자동 로드
```

> 💡 세션이 없는 경우:
> ```
> 1. GET /dashboard → middleware 실행
> 2. 세션 없음 → 307 Redirect → /api/auth/login
> 3. GET /api/auth/login → 302 Redirect → Keycloak
> 4. (Keycloak에서 로그인)
> 5. POST /api/auth/callback → 302 → /dashboard
> 6. GET /dashboard → 200 OK!
> ```
> → 세션 없을 때: 요청이 6번까지!

---

## 🎯 15단계 완료 체크
- [ ] 요청과 응답의 차이 ✓
- [ ] 상태코드 5가지 의미 ✓
- [ ] GET vs POST 차이 ✓
- [ ] URL 구조 분해 ✓
- [ ] Set-Cookie 헤더 ✓
- [ ] HTTPS 필수 이유 ✓
- [ ] 개발도구 쿠키 확인 ✓
- [ ] Form 제출 방식 ✓
- [ ] API 응답 타입 ✓
- [ ] 쿠키 생성 타임라인 ✓
- [ ] Network 탭 요청 순서 ✓

→ 다음: **16단계 TypeScript깊이분석.md** 으로 진행! 🎉
