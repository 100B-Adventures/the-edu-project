import { redirect } from 'next/navigation';

import LoginForm from '@/features/auth/components/login-form';
import { OdokgongLogin } from '@/features/auth/components/odokgong-login';
import { PageViewTracker } from '@/shared/components/analytics';
import { getAuthedHomePath } from '@/shared/lib/authed-home';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // D-18: 이미 로그인한 사람에게 로그인 화면을 다시 보이지 않는다.
  // 가드가 되돌려 보낸 길(from·redirect·returnUrl 이 붙음)은 세션이 서버에서 거절된 경우일 수 있어 보내지 않는다(왕복 방지).
  const query = await searchParams;
  if (isMvpHShellEnabled() && !query.from && !query.redirect && !query.returnUrl) {
    const home = await getAuthedHomePath();
    if (home) redirect(home);
  }
  return (
    <main className="max-w-dialog-wide mx-auto w-full px-4">
      <PageViewTracker pageName="auth_login" />
      {isMvpHShellEnabled() ? <OdokgongLogin /> : <LoginForm />}
    </main>
  );
}
