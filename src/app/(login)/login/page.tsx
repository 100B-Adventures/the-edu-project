import { redirect } from 'next/navigation';

import LoginForm from '@/features/auth/components/login-form';
import { OdokgongLogin } from '@/features/auth/components/odokgong-login';
import {
  buildSelectRolePath,
  resolveAuthedLoginTarget,
  resolveLoginDestination,
  resolveRoleDestination,
} from '@/features/auth/lib/redirect';
import { CLASS_INVITE_RETURN_PATH } from '@/features/invite/lib/pending-invite';
import { PageViewTracker } from '@/shared/components/analytics';
import AuthBanner from '@/shared/components/auth/banner';
import { getAuthedHomePath } from '@/shared/lib/authed-home';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { fetchMemberRole } from '@/shared/lib/server';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // D-18·D-154: 이미 로그인한 사람에게 로그인 화면을 다시 보이지 않는다. 가드가 붙인 from·redirect·returnUrl 이 있으면
  // 그 안전한 경로로, 없으면 역할별 대시보드로 보낸다(카카오 콜백 뒤 /login 에 머무르던 결함의 원인: 쿼리가 있으면 건너뛰었다).
  // 이 페이지는 (auth) 레이아웃 밖에 둔다. 레이아웃이 먼저 대시보드로 보내 redirect 를 버리던 결함(C8, 기능 QA 12-17)의 원인이다.
  const query = await searchParams;
  // 초대장에서 로그인이 풀려 옮겨 온 길. 토큰 없이, 적어 둔 초대로 초대장에 돌아간다.
  const returnUrl =
    query.returnUrl === '/invite' ? CLASS_INVITE_RETURN_PATH : query.returnUrl;
  const session = await fetchMemberRole();
  // 초대 token 을 든 채 이미 로그인한 사람은 token 을 지키고 수락 길로 보낸다.
  const inviteToken =
    typeof query.token === 'string' && query.token ? query.token : null;
  if (session.status === 'authenticated' && inviteToken) {
    redirect(
      resolveLoginDestination({
        role: session.role,
        token: inviteToken,
        roleDest: '/dashboard',
      })
    );
  }
  if (session.status === 'authenticated' && session.role === 'ROLE_MEMBER') {
    redirect(
      buildSelectRolePath({ redirect: query.redirect, from: query.from })
    );
  }
  if (session.status === 'authenticated' && !isMvpHShellEnabled()) {
    redirect(resolveRoleDestination(session.role, false));
  }
  if (isMvpHShellEnabled()) {
    const home = await getAuthedHomePath();
    if (home) {
      redirect(
        resolveAuthedLoginTarget({
          home,
          candidates: [query.from, query.redirect, returnUrl],
        })
      );
    }
  }
  if (query.returnUrl === '/invite') {
    redirect(`/login?redirect=${encodeURIComponent(CLASS_INVITE_RETURN_PATH)}`);
  }
  const shell = isMvpHShellEnabled();
  return (
    <>
      {shell ? null : <AuthBanner />}
      <main
        className="max-w-dialog-wide mx-auto w-full px-4"
        data-white-page={shell || undefined}
      >
        <PageViewTracker pageName="auth_login" />
        {shell ? <OdokgongLogin /> : <LoginForm />}
      </main>
    </>
  );
}
