# 📚 18단계: SAML 고급 시나리오 & 공격 방어

> 🎯 목표: "SAML의 고급 측면과 공격을 어떻게 막는가" 이해
> 📖 보안 전문가가 생각하는 방식!

---

### Q1. Replay Attack — "이전 메시지 재사용"

**질문**: "Replay Attack" 이란 무엇이고, 이 프로그램에서 어떻게 막는가?

✅ **답**: 해커가 **과거의 SAMLResponse를 다시 전송**하는 공격!

> 💡 방어:
> ```
> 방어 1: acceptedClockSkewMs: 5000
>   → Assertion의 시간과 현재 시간 비교
>   → 5초+ 차이 → "오래된 것! 거부!"
>
> 방어 2: NotOnOrAfter 속성
>   → Assertion 안에: "이 시간 이후로는 쓰지 마!"
>   → 만료된 Assertion은 즉시 거부!
> ```
> → 해커가 캡처한 SAMLResponse → 다시 보내다 → "만료됐어!" 거부

---

### Q2. SP-Initiated vs IdP-Initiated — "누가 먼저?"

**질문**: 이 프로그램은 SP-Initiated SSO인지 IdP-Initiated SSO인지? 차이?

✅ **답**: **SP-Initiated!** (우리 앱이 먼저 "로그인 해라!" 라고)

> 💡:
> ```
> SP-Initiated (이 프로그램):
>   사용자 → 우리 앱 → "Keycloak에 가서 로그인!" → Keycloak
>   (우리가 먼저 시작)
>
> IdP-Initiated:
>   사용자 → Keycloak → "이 앱에 자동 로그인!" → 우리 앱
>   (Keycloak이 먼저 시작)
> ```
> → IdP-Initiated: "InResponseTo" 값이 없음 (요청이 없었으니까)
> → 이 프로그램은 InResponseTo 확인 가능 (SP-Initiated만 안전!)

---

### Q3. Audience Restriction — "대상 확인"

**질문**: SAMLResponse에서 "Audience" 는 무엇을 확인하는가?

✅ **답**: **"이 Assertion은 우리 앱만 위한 것!"** 확인!

> 💡:
> ```
> <saml:Audience>https://myapp.com</saml:Audience>
>     ↓
> 우리 앱의 entityId와 비교
>     ↓
> 일치! → "맞아, 우리를 위한 것!" → 통과
> 불일치 → "다른 앱을 위한 것..." → 거부!
> ```
> → 해커가 다른 앱의 Assertion을 우리에게 보내면 거부!

---

### Q4. 암호화 Assertion — "이중 보안"

**질문**: "Encrypted Assertion" 이란 무엇이고 왜 서명(Signature)보다 더 강력한가?

✅ **답**: Assertion 자체를 **암호화**! 중간에 누구도 읽을 수 없음!

> 💡:
> ```
> 서명만:
>   Assertion 내용 + 서명
>   → 누구든 내용은 읽을 수 있음! (Base64 디코딩)
>   → 단지 "변경되지 않았다" 보장
>
> 암호화:
>   [암호화된 내용] + 서명
>   → SP의 개인키로만 복호화 가능!
>   → 중간 누구도 "홍길동이 로그인"을 모름!
> ```
> → 프로덕션에서 wantNameIdEncrypted: true 권장!

---

### Q5. CSRF & SAML — "교차 사이트 공격"

**질문**: SAML에서 CSRF 공격은 가능한가? 어떻게 막는가?

✅ **답**: SAML 자체가 **CSRF 방어!** (여러 검증 층)

> 💡:
> ```
> CSRF 공격 시도:
>   해커 사이트에서 → POST /api/auth/callback
>   → SAMLResponse 조작
>
> 왜 실패?
>   1. InResponseTo 체크: 우리가 요청한 것인가?
>   2. 서명 검증: 진짜 Keycloak이 보냄?
>   3. Audience: 우리 앱을 위한 것인가?
> → 세 가지 모두 통과해야 = 거의 불가능!
> ```

---

### Q6. 클론 공격 — "같은 Assertion 복사"

**질문**: 해커가 유효한 SAMLResponse를 중간에 캡처 후 다시 보내면 어떻게 되는가?

✅ **답**: **거부됨!** (Replay Attack 방어와 동일)

> 💡:
> ```
> 해커 캡처: SAMLResponse (유효한 것)
>     ↓ 다시 전송
> 우리 앱: 검증!
>   → NotOnOrAfter: 이미 만료됨! → 거부!
>   → InResponseTo: 우리가 한 요청인가? → 아님! → 거부!
> ```
> → 유효성은 "시간 제한"!

---

### Q7. Cross-Browser — "다른 브라우저 사용"

**질문**: 사용자가 Chrome에서 로그인 후, Firefox에서 같은 사이트 접근하면?

✅ **답**: **다시 로그인 필요!** 쿠키는 브라우저별!

> 💡:
> ```
> Chrome: 세션 쿠키 A (로그인됨)
> Firefox: 세션 쿠키 없음! (다른 브라우저)
>
> Firefox에서 /dashboard → middleware → 세션 없음!
>   → /api/auth/login으로 리다이렉트
>   → Keycloak에서 다시 로그인
> ```
> → 쿠키 = 브라우저 저장소! (공유되지 않음!)

---

### Q8. 모바일 SAML — "스마트폰에서?"

**질문**: 모바일 브라우저에서 SAML SSO가 작동하는지 그리고 주의점?

✅ **답**: **작동!** 하지만 Safari의 ITP 정책 주의!

> 💡 주의점:
> ```
> 모바일 Safari:
>   → ITP (Intelligent Tracking Prevention)
>   → 크로스-사이트 쿠키 차단!
>   → SAML callback 후 세션 쿠키 안 저장 가능!
>
> 해결:
>   → SameSite=Lax (기본값)로 유지
>   → 같은 도메인 내에서 리다이렉트
> ```
> → 모바일 테스트 = 반드시!

---

### Q9. Logout 검증 — "진짜 로그아웃인가?"

**질문**: SLO(Single Logout)에서 LogoutResponse를 받을 때 왜 검증이 필요한가?

✅ **답**: **가짜 로그아웃 요청 방지!**

> 💡:
> ```
> 해커가 LogoutResponse 조작 → 사용자를 강제 로그아웃!
>     ↓ 검증
> 서명 확인: 진짜 Keycloak에서 보내은 것인가?
> → 진짜이면: 로그아웃 처리
> → 가짜이면: 무시! (사용자 세션 유지)
> ```
> → 로그아웃도 "확인서"가 필요!

---

### Q10. Binding 선택 — "어떤 방식으로 전송?"

**질문**: AuthnRequest는 Redirect Binding, SAMLResponse는 POST Binding인 왜?

✅ **답**: **정보의 크기** 차이!

> 💡:
> ```
> AuthnRequest (작은 정보):
>   → "Keycloak, 로그인 페이지 보여줘!"
>   → URL에 붙어서 Redirect (작은 크기)
>
> SAMLResponse (큰 정보):
>   → Assertion + 서명 + 속성 = 큰 XML
>   → HTML Form으로 POST (큰 크기 가능)
> ```
> → Redirect Binding: URL 길이 제한 (~2KB)
> → POST Binding: 크기 제한 없음!

---

### Q11. forceAuthn — "강제 재인증"

**질문**: login/route.ts에서 forceAuthn=true를 사용하는 이유?

✅ **답**: **Keycloak에서 반드시 다시 로그인!** (기존 세션 무시)

> 💡:
> ```
> forceAuthn=false (기본):
>   → Keycloak에 기존 세션 있으면? → 자동 로그인!
>   → 사용자: 비밀번호 안 입력하면서 로그인됨
>
> forceAuthn=true (이 프로그램):
>   → Keycloak 세션 있어도 → 다시 로그인!
>   → 사용자: 반드시 비밀번호 확인
> ```
> → "항상 확인" = 보안 강화!

---

## 🎯 18단계 완료 체크
- [ ] Replay Attack 공격과 방어 ✓
- [ ] SP-Initiated vs IdP-Initiated ✓
- [ ] Audience Restriction ✓
- [ ] Encrypted Assertion vs 서명 ✓
- [ ] CSRF & SAML 관계 ✓
- [ ] 클론 공격 방어 ✓
- [ ] Cross-Browser 세션 분리 ✓
- [ ] 모바일 SAML 주의점 ✓
- [ ] Logout 검증 필요성 ✓
- [ ] Binding 선택 이유 ✓
- [ ] forceAuthn 강제 재인증 ✓

→ 다음: **19단계 보안아키텍처패턴.md** 으로 진행! 🎉
