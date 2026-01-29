# 회사 환경에 배포하기

이 프로젝트는 **환경 변수만 변경**하면 어떤 SAML IdP와도 연동 가능합니다.

## 🚀 배포 전 준비

### 1. IT팀에게 요청할 정보

다음 정보를 회사 IT팀 또는 IdP 관리자에게 요청하세요:

```
✅ SAML SSO Entry Point URL (로그인 URL)
   예: https://company-idp.com/saml/sso

✅ SAML Entity ID (Issuer)
   예: https://company-idp.com

✅ IdP 인증서 (X.509 Certificate)
   PEM 파일 또는 텍스트 형식

✅ 로그아웃 URL (선택사항)
   예: https://company-idp.com/saml/logout

✅ Attribute 이름 (IdP가 전송하는 속성)
   - Email 속성 이름: email / mail / emailAddress?
   - Name 속성 이름: name / displayName / cn?
   - Role 속성 이름: role / groups / memberOf?
```

### 2. IdP에 Service Provider 등록

IT팀에게 다음 정보를 전달하여 앱을 IdP에 등록하세요:

```
📤 SP Entity ID (Issuer):
   https://your-app.com

📤 Assertion Consumer Service URL (ACS):
   https://your-app.com/api/auth/callback

📤 Single Logout Service URL (SLO) - 선택사항:
   https://your-app.com/api/auth/slo

📤 NameID Format:
   urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress

📤 요청 속성:
   - email (필수)
   - name or displayName (선택, 없으면 email에서 추출)
   - role or groups (선택, 없으면 'user'로 설정)
```

---

## ⚙️ 환경 변수 설정

### `.env` 파일 생성

프로젝트 루트에 `.env` 파일을 생성하고 아래 내용을 채웁니다:

```env
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# App 기본 설정
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NEXT_PUBLIC_APP_URL=https://your-app.com
NODE_ENV=production

#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 세션 보안
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 32자 이상의 랜덤 문자열 생성:
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=여기에_32자_이상의_랜덤_문자열_입력

#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# SAML IdP 설정 (IT팀에서 받은 정보)
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SAML_ENTRY_POINT=https://company-idp.com/saml/sso
SAML_ISSUER=https://your-app.com
SAML_CALLBACK_URL=https://your-app.com/api/auth/callback
SAML_LOGOUT_URL=https://company-idp.com/saml/logout
SAML_LOGOUT_CALLBACK_URL=https://your-app.com/api/auth/slo

#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# IdP 인증서
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# IT팀에서 받은 인증서를 다음 경로에 저장:
# ./src/config/saml/certs/idp-cert.pem
SAML_CERT_PATH=./src/config/saml/certs/idp-cert.pem

#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# SP 서명 (프로덕션에서 권장)
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SAML_SP_SIGN_REQUESTS=false
# true로 설정 시, 아래 인증서/키 필요:
# SAML_SP_PRIVATE_KEY_PATH=./src/config/saml/certs/sp-private-key.pem
# SAML_SP_CERT_PATH=./src/config/saml/certs/sp-cert.pem

#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Attribute 매핑 (IT팀에게 확인)
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=name
SAML_ATTR_ROLE=role

#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 세션 설정
#━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SESSION_MAX_AGE=604800  # 7일 (초 단위)
```

---

## 📋 IdP별 설정 예시

### Microsoft Entra ID (Azure AD)

```env
SAML_ENTRY_POINT=https://login.microsoftonline.com/{tenant-id}/saml2
SAML_ISSUER=https://your-app.com
SAML_ATTR_EMAIL=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress
SAML_ATTR_NAME=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name
SAML_ATTR_ROLE=http://schemas.microsoft.com/ws/2008/06/identity/claims/role
```

### Okta

```env
SAML_ENTRY_POINT=https://your-domain.okta.com/app/app_id/sso/saml
SAML_ISSUER=https://your-app.com
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=displayName
SAML_ATTR_ROLE=groups
```

### Google Workspace

```env
SAML_ENTRY_POINT=https://accounts.google.com/o/saml2/idp?idpid={idp_id}
SAML_ISSUER=https://your-app.com
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=name
SAML_ATTR_ROLE=groups
```

### Keycloak (개발/테스트)

```env
SAML_ENTRY_POINT=http://localhost:8081/realms/myrealm/protocol/saml
SAML_ISSUER=http://localhost:3000
SAML_ATTR_EMAIL=email
SAML_ATTR_NAME=name
SAML_ATTR_ROLE=role
```

---

## 🔧 인증서 설정

### 1. IdP 인증서 저장

IT팀에서 받은 인증서를 다음 위치에 저장:

```bash
./src/config/saml/certs/idp-cert.pem
```

**형식:**
```
-----BEGIN CERTIFICATE-----
MIIDXTCCAkWgAwIBAgIJAKX...
...
-----END CERTIFICATE-----
```

### 2. SP 서명 인증서 생성 (선택사항)

프로덕션 환경에서 보안 강화를 위해 권장:

```bash
# 개인키 생성
openssl req -newkey rsa:2048 -nodes -keyout sp-private-key.pem -x509 -days 365 -out sp-cert.pem

# 생성된 파일을 이동
mv sp-private-key.pem ./src/config/saml/certs/
mv sp-cert.pem ./src/config/saml/certs/
```

`.env` 설정:
```env
SAML_SP_SIGN_REQUESTS=true
SAML_SP_PRIVATE_KEY_PATH=./src/config/saml/certs/sp-private-key.pem
SAML_SP_CERT_PATH=./src/config/saml/certs/sp-cert.pem
```

---

## 🧪 테스트

### 1. 로컬 테스트

```bash
npm install
npm run dev
```

`http://localhost:3000` 접속하여 로그인 테스트

### 2. 프로덕션 빌드 테스트

```bash
npm run build
npm start
```

### 3. 확인 사항

- ✅ 로그인 성공
- ✅ 사용자 정보 (email, name, role) 정상 표시
- ✅ 로그아웃 후 세션 삭제 확인
- ✅ 권한 제어 (admin 페이지 접근 테스트)

---

## 🚀 배포

### Vercel

```bash
vercel --prod
```

환경 변수는 Vercel 대시보드에서 설정

### Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
docker build -t nextjs-saml-app .
docker run -p 3000:3000 --env-file .env nextjs-saml-app
```

### PM2 (Node.js 서버)

```bash
npm run build
pm2 start npm --name "nextjs-saml" -- start
```

---

## ❓ 문제 해결

### 로그인 실패

1. **IdP Entry Point URL 확인**
   ```bash
   echo $SAML_ENTRY_POINT
   ```

2. **인증서 확인**
   ```bash
   cat ./src/config/saml/certs/idp-cert.pem
   ```

3. **로그 확인**
   ```bash
   # 개발 환경
   npm run dev

   # 프로덕션 로그
   pm2 logs nextjs-saml
   ```

### Attribute 매핑 오류

SAML Response에 포함된 실제 속성 이름 확인:

1. 브라우저 개발자 도구 → Network 탭
2. `/api/auth/callback` 요청 확인
3. 서버 로그에서 실제 속성 이름 확인
4. `.env` 파일의 `SAML_ATTR_*` 값 수정

### 로그아웃 후 자동 재로그인

**정상 동작입니다.** SAML SSO 특성상:
- 앱 세션은 삭제됨 ✅
- IdP 세션은 유지됨 (다른 앱들도 로그인 유지)

**다른 계정으로 로그인하려면:**
- 브라우저 시크릿/프라이빗 모드 사용
- 또는 IdP에서 직접 로그아웃

---

## 📞 지원

문제가 발생하면:
1. 서버 로그 확인
2. IT팀에게 IdP 설정 확인 요청
3. GitHub Issues에 문의

---

**✨ 이제 준비 완료! 배포하세요!**
