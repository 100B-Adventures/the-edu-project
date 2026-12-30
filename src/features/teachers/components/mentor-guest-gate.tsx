'use client';

import type { ReactNode } from 'react';

import { StudentGate } from '@/features/app-shell/components/student-gate';
import { useSession } from '@/providers/session/session-context';
import { useMemberStore } from '@/store';

/**
 * 비회원 1:1 수업 신청 막힘(시안 3.1.9 lesson-teacher.html:155 gateAnon + _shell.js:95).
 * 로그인하지 않았으면 선생님 소개와 신청서 대신 "로그인하면 이어서 볼 수 있어요" 화면만 보여 준다.
 * 세션을 확인하는 동안은 아무것도 그리지 않아 신청서가 잠깐 비치지 않는다.
 */
export const MentorGuestGate = ({
  children,
  intro,
}: {
  children: ReactNode;
  /** 비회원에게도 보이는 이름·경력 요약. 서버 HTML 에 남아 검색이 읽는다(GEO-03). */
  intro?: ReactNode;
}) => {
  const { status, member } = useSession();
  const stored = useMemberStore((state) => state.member);
  // 회원 저장소는 세션보다 한 박자 늦게 찬다. 그 전에 그리면 선생님 계정도 학생으로 보고 학생 전용 요청을 보낸다.
  if (status === 'loading' || (member && !stored)) return null;
  if (status === 'unauthenticated') {
    // 시안 .st-box 는 1023 이하에서 좌우 16 을 띄운다. 이 공개 화면은 본문 여백이 없다.
    return (
      <div className="px-4">
        {intro}
        <StudentGate
          kind="anon"
          anonHint="가입하면 선생님께 신청할 수 있어요"
        />
      </div>
    );
  }
  return <>{children}</>;
};
