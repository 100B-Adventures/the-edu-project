'use client';

import { useContext, useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { QueryClientContext } from '@tanstack/react-query';

/** 시안 E-C1: 부분 로딩이 5초를 넘으면 안내 한 줄과 '다시 불러오기'. */
const SLOW_MS = 5000;

export const SlowNotice = ({
  testId = 'screen-state-slow',
  className,
  message = '오래 걸리고 있어요 · 받은 칸부터 먼저 보여 드려요',
  reloadWhenIdle = false,
}: {
  testId?: string;
  className?: string;
  message?: string;
  /** 입력할 것이 없는 전체 로더만 켠다. 다시 부를 조회가 없으면 화면을 새로 받는다. */
  reloadWhenIdle?: boolean;
}) => {
  // 조회 공급자 밖(스토리북 등)에서도 안내는 그려야 해서 useQueryClient 대신 컨텍스트를 읽는다.
  const queryClient = useContext(QueryClientContext);
  const [slow, setSlow] = useState(false);
  // 화면을 새로 받으면 쓰던 입력(글·필기)이 사라져, 이 화면이 쓰는 조회를 모두 다시 부른다. 받은 값은 남아 화면이 비지 않는다.
  // 무엇이 느린지는 여기서 알 수 없어 골라 부르지 않는다.
  const retry = async () => {
    const active = queryClient?.getQueryCache().findAll({ type: 'active' });
    if (!queryClient || !active?.length) {
      if (reloadWhenIdle) window.location.reload();
      return;
    }
    await queryClient.cancelQueries({ type: 'active' });
    await queryClient.refetchQueries({ type: 'active' });
  };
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
      {message}
      <Button
        variant="secondary"
        size="compact"
        onClick={() => void retry()}
      >
        다시 불러오기
      </Button>
    </p>
  );
};
