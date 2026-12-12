import { redirect } from 'next/navigation';

import LoginForm from '@/features/auth/components/login-form';
import { OdokgongLogin } from '@/features/auth/components/odokgong-login';
import { resolveAuthedLoginTarget } from '@/features/auth/lib/redirect';
import { PageViewTracker } from '@/shared/components/analytics';
import AuthBanner from '@/shared/components/auth/banner';
import { getAuthedHomePath } from '@/shared/lib/authed-home';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // D-18·D-154: 이미 로그인한 사람에게 로그인 화면을 다시 보이지 않는다. 가드가 붙인 from·redirect·returnUrl 이 있으면
  // 그 안전한 경로로, 없으면 역할별 대시보드로 보낸다(카카오 콜백 뒤 /login 에 머무르던 결함의 원인: 쿼리가 있으면 건너뛰었다).
  const query = await searchParams;
  if (isMvpHShellEnabled()) {
    const home = await getAuthedHomePath();
    if (home) {
      redirect(
        resolveAuthedLoginTarget({
          home,
          candidates: [query.from, query.redirect, query.returnUrl],
        })
      );
    }
  }
  const shell = isMvpHShellEnabled();
  return (
    <>
      {shell ? null : <AuthBanner />}
      <main className="max-w-dialog-wide mx-auto w-full px-4">
        <PageViewTracker pageName="auth_login" />
        {shell ? <OdokgongLogin /> : <LoginForm />}
      </main>
    </>
  );
}
