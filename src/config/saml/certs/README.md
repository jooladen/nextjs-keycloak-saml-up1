# SAML 인증서 디렉토리

이 디렉토리는 인증을 위한 SAML 인증서를 포함합니다.

## 파일

### 필수 파일

1. **`idp-cert.pem`** (필수)
   - SAML Assertion 검증을 위한 IdP의 공개 인증서
   - IdP에서 획득 (Keycloak, Azure AD, Okta 등)
   - 형식: X.509 PEM

### 선택 파일 (프로덕션만)

2. **`sp-private-key.pem`** (선택사항, 프로덕션용)
   - SAML 요청 서명을 위한 SP의 개인키
   - OpenSSL로 생성 (아래 참조)
   - **보안**: 이 파일을 절대 버전 관리에 커밋하지 마세요!

3. **`sp-cert.pem`** (선택사항, 프로덕션용)
   - SP의 공개 인증서
   - IdP와 공유
   - OpenSSL로 생성 (아래 참조)

## SP 인증서 생성 (프로덕션)

```bash
# 이 디렉토리로 이동
cd src/config/saml/certs

# SP 인증서 쌍 생성 (10년 유효)
openssl req -x509 -newkey rsa:2048 \
  -keyout sp-private-key.pem \
  -out sp-cert.pem \
  -days 3650 -nodes \
  -subj "/CN=nextjs-saml-sp"

# 적절한 권한 설정 (Unix/Linux/Mac)
chmod 600 sp-private-key.pem
```

## IdP 인증서 획득 (Keycloak)

1. Keycloak 관리자 콘솔 열기: http://localhost:8080/admin
2. realm 선택 (예: `myrealm`)
3. 이동: **Realm Settings** > **Keys** 탭
4. **RS256** 행 찾기
5. **Certificate** 버튼 클릭
6. 인증서 복사 (PEM 형식)
7. 이 디렉토리의 `idp-cert.pem`에 저장

예시 형식:
```
-----BEGIN CERTIFICATE-----
MIICmzCCAYMCBgGT...
(인증서 내용)
-----END CERTIFICATE-----
```

## IdP 인증서 획득 (Azure AD / 기타 IdP)

인증서 내보내기 절차는 IdP의 문서를 참조하세요.

## 보안 참고사항

- 이 디렉토리의 모든 `.pem` 파일은 git에서 무시됩니다
- 절대 개인키를 버전 관리에 커밋하지 마세요
- 보안 정책에 따라 인증서를 교체하세요
- 강력한 개인키 사용 (최소 RSA 2048비트)
