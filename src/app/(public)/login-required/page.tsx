import { notFound } from 'next/navigation';

import { LevelGuestShell } from '@/features/app-shell/components/level-guest-shell';
import { PublicTabBar } from '@/features/app-shell/components/public-tab-bar';
import { StudentGate } from '@/features/app-shell/components/student-gate';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

/** 시안 screens/*.html 의 gateAnon. 없으면 StudentGate 기본 문구. */
const HINTS: Record<string, string> = {
  lesson: '가입하면 선생님께 신청할 수 있어요',
  today: '받은 핀·할 일·회고는 로그인한 학생만 봐요',
  p58: '58일 길은 프로그램 학생만 봐요',
};

/**
 * 비회원이 학생 화면 주소를 열면 미들웨어가 이 화면을 대신 보여 준다(주소는 그대로, PRD AC-90f·시안 _shell.js:95).
 * "로그인하면 이어서 볼 수 있어요" + 카카오로 3초 로그인 + 레벨 테스트 먼저 받기. 로그인하면 보던 화면으로 돌아온다.
 * 틀은 시안의 비회원 앱 틀(둘러보기 사이드바·아래 탭)이다.
 */
export default async function LoginRequiredPage({
  searchParams,
}: {
  searchParams: Promise<{ hint?: string }>;
}) {
  if (!isMvpHShellEnabled()) notFound();
  const { hint } = await searchParams;
  return (
    <LevelGuestShell
      title=""
      subtitle={null}
      otherMemberBody={
        <main
          data-testid="login-required"
          className="px-4"
        >
          <StudentGate kind="member" />
        </main>
      }
      guestFooter={
        <div className="shell:hidden fixed inset-x-0 bottom-0 z-(--z-layer-chrome)">
          <PublicTabBar />
        </div>
      }
    >
      <main
        data-testid="login-required"
        className="px-4"
      >
        <StudentGate
          kind="anon"
          anonHint={
            hint && Object.hasOwn(HINTS, hint) ? HINTS[hint] : undefined
          }
        />
      </main>
    </LevelGuestShell>
  );
}
