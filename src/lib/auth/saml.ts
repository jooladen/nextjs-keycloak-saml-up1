import { SAML } from '@node-saml/node-saml';
import { loadCertificate } from '@/config/saml/attribute-mapping';
import { env } from '@/lib/utils/env';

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

  // SP 서명 (프로덕션)
  if (env.SAML_SP_SIGN_REQUESTS && env.SAML_SP_PRIVATE_KEY_PATH) {
    config.privateKey = loadCertificate(env.SAML_SP_PRIVATE_KEY_PATH);
    config.decryptionPvk = config.privateKey;
  }

  return new SAML(config);
}

export async function generateSPMetadata(): Promise<string> {
  const saml = createSAMLStrategy();
  const cert = env.SAML_SP_CERT_PATH
    ? loadCertificate(env.SAML_SP_CERT_PATH).replace(/-----[^-]+-----/g, '').replace(/\n/g, '')
    : null;

  return saml.generateServiceProviderMetadata(cert);
}
