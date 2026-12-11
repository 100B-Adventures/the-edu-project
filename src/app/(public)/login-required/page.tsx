import { notFound } from 'next/navigation';

import { StudentGate } from '@/features/app-shell/components/student-gate';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

/**
 * 비회원이 학생 화면 주소를 열면 미들웨어가 이 화면을 대신 보여 준다(주소는 그대로, PRD AC-90f·시안 _shell.js:95).
 * "로그인하면 이어서 볼 수 있어요" + 카카오로 3초 로그인 + 레벨 테스트 먼저 받기. 로그인하면 보던 화면으로 돌아온다.
 * `hint=lesson` 은 1:1 수업 신청 길목(M22)이라 보조 문구가 바뀐다.
 */
export default async function LoginRequiredPage({
  searchParams,
}: {
  searchParams: Promise<{ hint?: string }>;
}) {
  if (!isMvpHShellEnabled()) notFound();
  const { hint } = await searchParams;
  return (
    <main data-testid="login-required">
      <StudentGate
        kind="anon"
        anonHint={
          hint === 'lesson' ? '가입하면 선생님께 신청할 수 있어요' : undefined
        }
      />
    </main>
  );
}
