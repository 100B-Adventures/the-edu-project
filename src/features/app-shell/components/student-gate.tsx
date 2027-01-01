'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { sanitizeRedirect } from '@/features/auth/lib/redirect';
import { cn } from '@/shared/lib';
import { CalendarDays, Lock, School } from 'lucide-react';

/**
 * 시안 3.1.9 `_shell.js` gate() 의 막힘 화면(.st-box.st-gate). 학생 화면을 열 수 없는 경우를 하나로 모은다.
 * anon = 비회원(로그인 유도), member = 학생·선생님이 아닌 로그인 계정, teacher = 선생님, unpaid = 58일 미결제(무료·1:1), other = 그 역할의 화면이 아님.
 * 막힘 화면이 뜨면 본문은 그리지 않는다(호출하는 쪽이 이 컴포넌트만 돌려준다).
 */
export type StudentGateKind =
  | 'anon'
  | 'member'
  | 'teacher'
  | 'unpaid'
  | 'other';

const ROLE_NAME = {
  free: '무료 학생',
  paid: '58일 프로그램',
  one: '1:1 수업',
} as const;

export type StudentGateProps = {
  kind: StudentGateKind;
  /** kind='other' 일 때 "{역할} 화면이 아니에요" 의 역할. */
  role?: keyof typeof ROLE_NAME;
  /** kind='anon' 일 때 보조 문구(시안 o.gateAnon). */
  anonHint?: string;
};

// 시안 .st-gate .btn: 높이 52, 채운 단추 바탕은 --acc-deep(공개 화면에서도 같다).
const primary =
  'bg-odok-key rounded-button font-body2-heading min-h-control-md inline-flex items-center justify-center px-5 text-white';
const ghost =
  'border-line-line1 text-gray-12 rounded-button font-body2-heading min-h-control-md inline-flex items-center justify-center border bg-white px-5';

/**
 * 로그인 뒤 지금 보던 화면으로 돌아오게 하는 로그인 주소(PRD AC-90f·AC-64b, `returnTo`).
 * 서버 렌더에서는 알 수 없어 붙이지 않고, 화면이 뜬 뒤 지금 주소를 붙인다. 로그인 화면 자신은 되돌아갈 곳이 아니다.
 */
const useLoginHref = () => {
  const [href, setHref] = useState('/login');
  useEffect(() => {
    const here = sanitizeRedirect(
      `${window.location.pathname}${window.location.search}`
    );
    if (here && here !== '/' && !/^\/(login|signup)(?:[/?#]|$)/.test(here)) {
      setHref(`/login?redirect=${encodeURIComponent(here)}`);
    }
  }, []);
  return href;
};

export const StudentGate = ({ kind, role, anonHint }: StudentGateProps) => {
  const loginHref = useLoginHref();
  const content = (() => {
    if (kind === 'anon') {
      return {
        icon: (
          <Lock
            size={40}
            aria-hidden="true"
          />
        ),
        title: '로그인하면 이어서 볼 수 있어요',
        body: anonHint ?? '내 노트·풀이·회독 기록은 로그인한 학생만 봐요',
        actions: (
          <>
            <Link
              href={loginHref}
              className={primary}
            >
              카카오로 3초 로그인
            </Link>
            <Link
              href="/level"
              className={ghost}
            >
              레벨 테스트 먼저 받기
            </Link>
          </>
        ),
      };
    }
    if (kind === 'member') {
      return {
        icon: (
          <Lock
            size={40}
            aria-hidden="true"
          />
        ),
        title: '학생 화면이에요',
        body: '지금 계정으로는 볼 수 없어요',
        actions: (
          <Link
            href="/"
            className={primary}
          >
            홈으로
          </Link>
        ),
      };
    }
    if (kind === 'teacher') {
      return {
        icon: (
          <School
            size={40}
            aria-hidden="true"
          />
        ),
        title: '학생 화면이에요',
        body: '선생님은 학생 현황에서 이 학생의 화면을 봐요',
        actions: (
          <Link
            href="/dashboard/teacher"
            className={primary}
          >
            학생 현황으로
          </Link>
        ),
      };
    }
    if (kind === 'unpaid') {
      return {
        icon: (
          <CalendarDays
            size={40}
            aria-hidden="true"
          />
        ),
        title: '58일 프로그램 학생 화면이에요',
        body: '레벨 테스트를 받고 선생님 판단 뒤 시작해요',
        actions: (
          <Link
            href="/level"
            className={primary}
          >
            레벨 테스트 받기 · 15분
          </Link>
        ),
      };
    }
    return {
      icon: (
        <Lock
          size={40}
          aria-hidden="true"
        />
      ),
      title: `${role ? ROLE_NAME[role] : ''} 화면이 아니에요`.trim(),
      body: null,
      actions: (
        <Link
          href="/dashboard/student"
          className={primary}
        >
          내 학습으로
        </Link>
      ),
    };
  })();
  return (
    <section
      role="status"
      data-testid="student-gate"
      data-kind={kind}
      className={cn(
        'border-line-line1 rounded-odok-panel mx-auto my-6 flex max-w-130 flex-col items-center gap-3 border bg-white px-6 py-8 text-center',
        'shell:my-16 shell:px-8 shell:py-10'
      )}
    >
      <span className="text-gray-9">{content.icon}</span>
      <b className="text-text-main text-[1.375rem] font-extrabold tracking-[-0.01em]">
        {content.title}
      </b>
      {content.body && (
        <span className="text-gray-9 text-[0.9375rem] font-semibold">
          {content.body}
        </span>
      )}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {content.actions}
      </div>
    </section>
  );
};
