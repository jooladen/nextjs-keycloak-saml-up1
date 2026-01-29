import type { SAMLProfile, SAMLAttributes } from '@/types/saml';
import { env } from '@/lib/utils/env';

export function mapSAMLAttributes(profile: SAMLProfile): SAMLAttributes {
  const getAttr = (attrName: string) => {
    const value = profile[attrName];
    return Array.isArray(value) ? value[0] : value;
  };

  // Email 추출 (필수)
  const email = getAttr(env.SAML_ATTR_EMAIL) || profile.nameID;

  // Name 추출 (없으면 email에서 username 부분 사용)
  const name = getAttr(env.SAML_ATTR_NAME) ||
               profile.nameID?.split('@')[0] ||
               email?.split('@')[0] ||
               'Unknown User';

  // Role 추출 (배열이면 admin이 포함되어 있는지 확인)
  const roleValue = profile[env.SAML_ATTR_ROLE];
  let role = 'user';

  if (Array.isArray(roleValue)) {
    // 배열에서 'admin' 역할이 있는지 확인
    role = roleValue.includes('admin') ? 'admin' : 'user';
  } else if (roleValue) {
    role = roleValue;
  }

  return {
    email: email || '',
    name,
    role,
  };
}

export function loadCertificate(certPath: string): string {
  const fs = require('fs');
  const path = require('path');
  const fullPath = path.resolve(process.cwd(), certPath);
  return fs.readFileSync(fullPath, 'utf-8');
}
