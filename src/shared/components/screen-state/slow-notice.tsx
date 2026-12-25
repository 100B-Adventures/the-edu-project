'use client';

import { useContext, useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { type Query, QueryClientContext } from '@tanstack/react-query';

/** 시안 E-C1: 부분 로딩이 5초를 넘으면 안내 한 줄과 '다시 불러오기'. */
const SLOW_MS = 5000;

const notLoaded = (query: Query) => query.state.data === undefined;

export const SlowNotice = ({
  testId = 'screen-state-slow',
  className,
  message = '오래 걸리고 있어요 · 받은 칸부터 먼저 보여 드려요',
}: {
  testId?: string;
  className?: string;
  message?: string;
}) => {
  // 조회 공급자 밖(스토리북 등)에서도 안내는 그려야 해서 useQueryClient 대신 컨텍스트를 읽는다.
  const queryClient = useContext(QueryClientContext);
  const [slow, setSlow] = useState(false);
  // 화면을 새로 받으면 쓰던 입력이 사라진다. 아직 못 받은 조회만 끊고 다시 부른다.
  // 다시 부를 조회가 하나도 없을 때(조회가 아닌 대기)만 화면을 새로 받는다.
  const retry = async () => {
    const waiting = queryClient
      ?.getQueryCache()
      .findAll({ type: 'active', predicate: notLoaded });
    if (!queryClient || !waiting?.length) return window.location.reload();
    await queryClient.cancelQueries({ type: 'active', predicate: notLoaded });
    await queryClient.refetchQueries({ type: 'active', predicate: notLoaded });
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
