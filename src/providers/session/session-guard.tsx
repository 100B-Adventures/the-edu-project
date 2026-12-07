'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { useRouter } from 'next/navigation';

import { useSession } from '@/providers/session/session-context';
import { FullScreenLoader } from '@/shared/components/loading';
import { Button } from '@/shared/components/ui/button';
import { PUBLIC } from '@/shared/constants/route';

interface SessionGuardProps {
  children: ReactNode;
  redirectTo?: string;
  fallback?: ReactNode;
}

/** 시안 E-C1: 불러오기가 5초를 넘으면 안내 한 줄을 로더 위에 덧붙인다. */
const SLOW_MS = 5000;

const SessionGuardFallback = () => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <>
      <FullScreenLoader title={'디에듀를 불러오는 중...'} />
      {slow && (
        <p
          role="status"
          data-testid="session-slow"
          className="font-body2-heading text-text-main fixed inset-x-0 bottom-24 z-(--z-layer-loading) text-center"
        >
          오래 걸리고 있어요 · 조금만 기다려 주세요
        </p>
      )}
    </>
  );
};

export const SessionGuard = ({
  children,
  redirectTo = PUBLIC.CORE.LOGIN,
  fallback,
}: SessionGuardProps) => {
  const router = useRouter();
  const { status, refresh, expired } = useSession();

  const resolvedFallback =
    fallback ?? (status === 'loading' ? <SessionGuardFallback /> : null);

  const buildLoginUrl = () => {
    const token = new URLSearchParams(window.location.search).get('token');
    return token
      ? `${redirectTo}?token=${encodeURIComponent(token)}`
      : redirectTo;
  };

  useEffect(() => {
    // 쿠키가 있었는데 세션이 비어 온 경우는 바로 보내지 않고 문구를 먼저 보인다.
    if (status === 'unauthenticated' && !expired)
      router.replace(buildLoginUrl());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, expired, router, redirectTo]);

  if (status === 'authenticated') return <>{children}</>;
  if (status === 'loading') return <>{resolvedFallback}</>;
  if (status === 'error') {
    // 배경(흰색)과 같은 글자색이면 안 보인다. 본문 토큰(대비 4.5:1 이상)을 쓰고, 다시 시도 버튼을 둔다.
    return (
      <div
        role="alert"
        data-testid="session-error"
        className="gap-content-gap px-card-pad flex h-screen flex-col items-center justify-center bg-white text-center"
      >
        <p className="font-headline2-heading text-text-main">
          세션 정보를 불러오는 데 실패했습니다.
        </p>
        <p className="font-body2-normal text-gray-9">
          잠시 후 다시 시도해주세요.
        </p>
        <Button
          variant="secondary"
          size="compact"
          onClick={() => void refresh()}
        >
          다시 시도
        </Button>
      </div>
    );
  }

  if (status === 'unauthenticated' && expired && !fallback) {
    // D10-03: 세션 조회가 401·403 이면 머리 막대만 남는 빈 화면 대신 문구와 다음 행동을 보인다.
    return (
      <div
        role="alert"
        data-testid="session-expired"
        className="gap-content-gap px-card-pad flex h-screen flex-col items-center justify-center bg-white text-center"
      >
        <p className="font-headline2-heading text-text-main">
          로그인 정보를 확인할 수 없어요.
        </p>
        <p className="font-body2-normal text-gray-9">
          다시 로그인하면 이어서 볼 수 있어요.
        </p>
        <Button
          variant="secondary"
          size="compact"
          onClick={() => router.replace(buildLoginUrl())}
        >
          다시 로그인
        </Button>
      </div>
    );
  }

  return <>{resolvedFallback}</>;
};
