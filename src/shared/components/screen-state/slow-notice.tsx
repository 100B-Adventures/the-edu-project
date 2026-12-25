'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

/** 시안 E-C1: 부분 로딩이 5초를 넘으면 안내 한 줄과 '다시 불러오기'. */
const SLOW_MS = 5000;

// 첫 조회가 아직 안 끝난 질의는 refetch 가 같은 요청을 다시 기다릴 뿐이라 화면을 새로 받는다.
const reloadPage = () => window.location.reload();

export const SlowNotice = ({
  testId = 'screen-state-slow',
  className,
}: {
  testId?: string;
  className?: string;
}) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <p
      role="status"
      data-testid={testId}
      className={cn(
        'font-body2-normal text-gray-9 gap-content-gap flex flex-wrap items-center justify-center px-4 py-2 text-center break-keep',
        className
      )}
    >
      오래 걸리고 있어요 · 받은 칸부터 먼저 보여 드려요
      <Button
        variant="secondary"
        size="compact"
        onClick={reloadPage}
      >
        다시 불러오기
      </Button>
    </p>
  );
};
