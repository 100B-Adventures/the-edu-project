import { redirect } from 'next/navigation';

import { RegisterFunnel } from '@/features/auth/components/register-funnel';
import { PageViewTracker } from '@/shared/components/analytics';
import AuthBanner from '@/shared/components/auth/banner';
import { PUBLIC } from '@/shared/constants';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // 오독공은 카카오로만 가입한다(D-192). 초대 token·복귀 경로를 지닌 채 로그인 화면으로 보낸다.
  if (isMvpHShellEnabled()) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      for (const item of [value].flat()) {
        if (item !== undefined) query.append(key, item);
      }
    }
    const search = query.toString();
    redirect(search ? `${PUBLIC.CORE.LOGIN}?${search}` : PUBLIC.CORE.LOGIN);
  }

  return (
    <>
      <AuthBanner />
      <main className="max-w-dialog-wide mx-auto w-full px-4 pb-[180px]">
        <PageViewTracker pageName="auth_signup" />
        <RegisterFunnel />
      </main>
    </>
  );
}
