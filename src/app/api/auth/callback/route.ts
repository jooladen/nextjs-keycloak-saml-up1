import { NextRequest, NextResponse } from 'next/server';
import { createSAMLStrategy } from '@/lib/auth/saml';
import { getSession } from '@/lib/auth/session';
import { mapSAMLAttributes } from '@/config/saml/attribute-mapping';
import { env } from '@/lib/utils/env';

export async function POST(request: NextRequest) {
  try {
    // SAML Response 파싱
    const formData = await request.formData();
    const samlResponse = formData.get('SAMLResponse') as string;

    if (!samlResponse) {
      return NextResponse.json(
        { error: 'No SAML Response' },
        { status: 400 }
      );
    }

    // Assertion 검증
    const saml = createSAMLStrategy();
    const { profile } = await saml.validatePostResponseAsync({
      SAMLResponse: samlResponse,
    });

    if (!profile) {
      return NextResponse.json(
        { error: 'Invalid SAML profile' },
        { status: 400 }
      );
    }

    // Attribute 매핑
    const attributes = mapSAMLAttributes(profile);

    // Email은 필수 (name은 fallback 처리되므로 항상 존재)
    if (!attributes.email) {
      console.error('Missing email attribute');
      return NextResponse.json(
        { error: 'Missing required email attribute' },
        { status: 400 }
      );
    }

    // 세션 생성
    const session = await getSession();

    session.user = {
      id: profile.nameID ?? attributes.email,
      email: attributes.email,
      name: attributes.name,
      role: (attributes.role === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
    };

    session.saml = {
      sessionIndex: profile.sessionIndex ?? '',
      nameID: profile.nameID ?? '',
      nameIDFormat: profile.nameIDFormat ?? '',
    };

    session.metadata = {
      loginAt: Date.now(),
      expiresAt: Date.now() + (env.SESSION_MAX_AGE * 1000),
    };

    await session.save();

    // 대시보드로 리다이렉트
    return NextResponse.redirect(new URL('/dashboard', env.NEXT_PUBLIC_APP_URL));
  } catch (error) {
    console.error('SAML callback error:', error);
    return NextResponse.json(
      { error: 'Authentication failed' },
      { status: 500 }
    );
  }
}
