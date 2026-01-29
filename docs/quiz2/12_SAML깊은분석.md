# 📚 12단계: SAML 깊은 분석 (프로토콜 내부로)

> 🎯 목표: "SAML이 정확히 어떤 형태로 오고 가는지" 깊이 이해
> 📖 답은 질문 바로 아래!

---

## 💬 SAML = "확인서의 언어"

```
Keycloak이 보내는 "확인서" (SAMLResponse):

<samlp:Response>
  <saml:Assertion>
    <saml:Subject>
      <saml:NameID>hong@company.com</saml:NameID>  ← 사용자 식별
    </saml:Subject>
    <saml:AttributeStatement>
      <saml:Attribute Name="email">hong@company.com</saml:Attribute>
      <saml:Attribute Name="name">홍길동</saml:Attribute>
      <saml:Attribute Name="role">admin</saml:Attribute>
    </saml:AttributeStatement>
    <ds:Signature>...서명...</ds:Signature>  ← 도장
  </saml:Assertion>
</samlp:Response>
```

---

### Q1. SAMLResponse의 여행 경로

**질문**: SAMLResponse가 Keycloak에서 우리 앱까지 오는 여행:

```
Keycloak                    브라우저              우리 앱
   │                          │                    │
   │── SAMLResponse ─────────▶│                    │
   │   (HTML 폼)              │                    │
   │                          │── POST ───────────▶│
   │                          │   /api/auth/callback│
```

✅ **답**: Keycloak → 브라우저(중간) → 우리 앱!

> 💡 왜 브라우저를 거쳐가는가?
> ```
> Keycloak은 우리 앱의 "내부 주소"에 직접 접근할 수 없음
> (서버-서버 직접 통신이 아닌 "사용자의 브라우저"가 중간)
> ```
> → 브라우저가 **우편배달원** 역할!

---

### Q2. Base64 인코딩 — "왜 암호처럼 보이는가?"

**질문**: SAMLResponse가 폼에서 왔을 때 왜 "ax8j3k..." 같은 이상한 문자열인가?

✅ **답**: **Base64 인코딩**! (XML → 문자열로 변환)

> 💡:
> ```
> 원본: <samlp:Response>...</samlp:Response>  (XML)
>     ↓ Base64 인코딩
> 전송: PHNhbWxwOlJlc3BvbnNlPi4uLg==  (문자열)
>     ↓ Base64 디코딩 (우리 앱에서)
> 복원: <samlp:Response>...</samlp:Response>  (다시 XML)
> ```
> → node-saml 라이브러리가 자동으로 디코딩!

---

### Q3. NameID — "사용자의 유일한 식별자"

**질문**: SAML profile에서 `nameID`는 무엇인가? email과 다른가?

```typescript
session.user = {
  id: profile.nameID ?? attributes.email,  // ← nameID 우선!
  email: attributes.email,                  // ← email은 별도
};
```

✅ **답**: nameID = Keycloak에서 정한 **유일한 사용자 식별자**!

> 💡:
> ```
> nameID  → "이 사람은 user-abc-123" (고정 ID)
> email   → "hong@company.com" (바꿀 수 있는 이메일)
> ```
> → 이메일을 바꿔도 nameID는 그대로!
> → 세션의 id = nameID (가장 안정적인 식별자)

---

### Q4. sessionIndex — "SLO의 열쇠"

**질문**: profile.sessionIndex를 session.saml에 저장하는 이유? 로그아웃이 아니라 로그인 시에 왜?

✅ **답**: **나중에 로그아웃할 때 필요** 하기 때문!

> 💡:
> ```
> 로그인 시:  Keycloak이 sessionIndex 보냄 → 저장
> 로그아웃 시: sessionIndex를 Keycloak에 보냄 → "이 세션 삭제하라!"
> ```
> → 로그인 시에 "나중에 쓶" 정보를 미리 저장!
> → 저장 안 했으면 → SLO(Single Logout) 불가!

---

### Q5. 서명의 "방향"

**질문**: 다음 두 가지 서명의 방향을 설명하세요:

```
방향 A: Keycloak이 Assertion에 서명 → 우리 앱이 검증
방향 B: 우리 앱이 요청에 서명 → Keycloak이 검증
```

✅ **답**:
```
방향 A = "IdP → SP 신뢰" (항상!)
  → Keycloak이 보내는 확인서가 진짜인지 확인
  → wantAssertionsSigned: true

방향 B = "SP → IdP 신뢰" (프로덕션 권장!)
  → 우리 앱의 요청이 진짜인지 Keycloak 확인
  → SAML_SP_SIGN_REQUESTS: true
```

> 💡:
> ```
> 개발: 방향 A만 (간단)
> 프로덕션: 방향 A + B (상호 신뢰 = 최대 보안)
> ```

---

### Q6. 속성(Attribute)의 "배열" 문제

**질문**: attribute-mapping.ts에서 왜 배열 체크가 있는가?

```typescript
const getAttr = (attrName: string) => {
  const value = profile[attrName];
  return Array.isArray(value) ? value[0] : value;  // ← 배열이면 첫 번째만!
};
```

✅ **답**: SAML 속성이 **여러 값** 을 가질 수 있기 때문!

> 💡:
> ```
> Keycloak에서:
>   name = "홍길동"  (단일 값)
>
> Okta/Azure AD에서:
>   groups = ["engineers", "admin", "team-a"]  (배열!)
> ```
> → 배열이면 첫 번째 값만 사용! (단일값으로 변환)

---

### Q7. role의 배열 처리 — "admin 찾기"

**질문**: role이 배열일 때, 왜 `includes('admin')` 으로 확인하는가?

```typescript
if (Array.isArray(roleValue)) {
  role = roleValue.includes('admin') ? 'admin' : 'user';
}
```

✅ **답**: "여러 그룹 중 **하나라도** admin이면 관리자!"

> 💡:
> ```
> 사용자의 그룹: ["engineers", "admin", "team-a"]
> → includes('admin') → true! → role = 'admin'
>
> 사용자의 그룹: ["engineers", "team-b"]
> → includes('admin') → false! → role = 'user'
> ```
> → 한 사람이 여러 그룹에 속해도 admin이 하나라도 있으면 관리자!

---

### Q8. Clock Skew — "시간 차이" 왜?

**질문**: `acceptedClockSkewMs: 5000` (5초) — 이건 Keycloak과 우리 서버의 시간이 다를 수 있는가?

✅ **답**: 네! **모든 서버의 시간이 정확히 같지 않음!**

> 💡:
> ```
> Keycloak 서버 시간: 2024-01-01 12:00:00.000
> 우리 앱 서버 시간:  2024-01-01 12:00:03.500  (3.5초 차이!)
> ```
> → 차이가 5초 이내면: "OK, 허용!" → 통과
> → 차이가 10초 이상이면: "너무 차이난다!" → 거부
>
> → 이건 **Replay Attack** 방지!
> (오래된 Assertion을 다시 사용하는 공격 = 거부)

---

### Q9. SP Metadata — "who are we?"

**질문**: SP Metadata XML은 IdP에게 **우리 앱의 정보**를 전달. 그 안에 무엇이 들어가는가?

✅ **답**: 우리 앱의 **"신원카드"**!

> 💡 포함 정보:
> ```
> 1. Entity ID (앱의 고유 식별)
> 2. Callback URL (답장 보내을 주소)
> 3. SP 인증서 (프로덕션 시 상호 신뢰용)
> 4. 지원하는 바인딩 타입 (POST, Redirect)
> 5. 원하는 NameID 형식
> ```
> → IdP가 이 정보를 읽어서 "아, 이런 앱과 연결되는군나"

---

### Q10. POST vs Redirect — SAML 바인딩 종류

**질문**: SAML에서 "바인딩(Binding)" 이란 뭐고, POST와 Redirect의 차이?

✅ **답**: 바인딩 = "어떤 방식으로 정보를 전송하는지"

> 💡:
> ```
> POST Binding:
>   → HTML 폼으로 정보를 전송 (큰 정보 가능)
>   → SAMLResponse는 POST로 전송 (큰 XML)
>
> Redirect Binding:
>   → URL에 정보를 붙여서 전송 (작은 정보만)
>   → AuthnRequest는 Redirect로 전송 (작은 요청)
> ```
> → 이 프로그램:
> - 로그인 시작: **Redirect** (작은 요청 전송)
> - Assertion 수신: **POST** (큰 응답 수신)

---

### Q11. "검증 실패"의 가능한 원인들

**질문**: `validatePostResponseAsync()` 가 실패하는 경우 5가지:

```
실패 원인 1: _______________________________________________
실패 원인 2: _______________________________________________
실패 원인 3: _______________________________________________
실패 원인 4: _______________________________________________
실패 원인 5: _______________________________________________
```

✅ **답**:
```
실패 원인 1: 서명이 없음 (wantAssertionsSigned: true인데)
실패 원인 2: 잘못된 인증서 (idp-cert.pem이 다른 Keycloak용)
실패 원인 3: 시간 차이 > 5초 (Clock Skew 초과)
실패 원인 4: Issuer 불일치 (SAML_ISSUER 환경변수와 다름)
실패 원인 5: Callback URL 불일치 (등록된 URL과 실제 URL 다름)
```

---

### Q12. generateSPMetadata — 언제 호출하는가?

**질문**: `/api/auth/metadata` API는 **매 요청마다** 불러야 하는가? 아니면 한 번만?

✅ **답**: **한 번만!** (IdP에 등록할 때만)

> 💡:
> ```
> 언제: 처음 Keycloak에 SP를 등록할 때
> 주로: IT팀에게 "이 URL에서 다운로드해서 등록해주세요"
> 빈도: 거의 안 쓴다 (설정 완료 후 안 쓰는 API)
> ```
> → 이 API는 "설정용" API (개발/배포 시에만)

---

## 🎯 12단계 완료 체크
- [ ] SAMLResponse의 여행 경로 ✓
- [ ] Base64 인코딩의 이유 ✓
- [ ] NameID = 유일한 식별자 ✓
- [ ] sessionIndex = SLO의 열쇠 ✓
- [ ] 서명 방향 A vs B ✓
- [ ] 속성 배열 처리 ✓
- [ ] role 배열에서 admin 찾기 ✓
- [ ] Clock Skew 허용 이유 ✓
- [ ] SP Metadata 내용 ✓
- [ ] POST vs Redirect 바인딩 ✓
- [ ] 검증 실패 원인 5가지 ✓
- [ ] Metadata API 호출 빈도 ✓

→ 다음: **13단계 실제시나리오.md** 으로 진행! 🎉
