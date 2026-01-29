import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';

export default async function HomePage() {
  const session = await getSession();

  // Knox처럼 자동 인증: 로그인되어 있으면 대시보드로, 아니면 자동 로그인
  if (session.user) {
    // 로그인됨 → 대시보드로 자동 이동
    redirect('/dashboard');
  } else {
    // 로그인 안됨 → SSO 로그인으로 자동 리다이렉트
    redirect('/api/auth/login');
  }
}
