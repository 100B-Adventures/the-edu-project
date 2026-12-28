import { useState } from 'react';

import {
  retrospectKeys,
  repository as retrospectRepository,
} from '@/entities/retrospect';
import type { RetrospectItem } from '@/entities/retrospect/types';
import { useQueries } from '@tanstack/react-query';

import { pastWeekStarts } from '../model/retro-range';

/** 한 번에 받는 주 수(이번 주 포함). 58일 프로그램은 달력으로 많아야 10주라 첫 묶음에 다 들어온다. */
export const BATCH_WEEKS = 10;

type CurrentWeek = {
  weekOf: string;
  items: RetrospectItem[];
  isPending: boolean;
  isError: boolean;
  refetch: () => unknown;
};

/**
 * 시작일부터 지금까지의 회고. 서버가 주 단위로만 주므로 최신 주부터 BATCH_WEEKS 씩 받는다.
 * 이번 주는 화면이 이미 받은 조회를 그대로 써서 첫 묶음의 추가 요청은 많아야 9번이다.
 */
export const useAllRetrospects = (
  startDate: string | null,
  current: CurrentWeek
) => {
  const [batches, setBatches] = useState(1);
  const past = startDate ? pastWeekStarts(startDate, current.weekOf) : [];
  const wanted = past.slice(0, batches * BATCH_WEEKS - 1);
  const results = useQueries({
    queries: wanted.map((weekOf) => ({
      queryKey: retrospectKeys.weekly(weekOf),
      queryFn: () => retrospectRepository.getWeekly(weekOf),
    })),
  });
  const firstBatch = results.slice(0, BATCH_WEEKS - 1);
  const hasOlder = past.length > wanted.length;
  const byId = new Map<number, RetrospectItem>();
  for (const item of [
    ...current.items,
    ...results.flatMap((result) => result.data?.retrospects ?? []),
  ]) {
    if (!startDate || item.reflectDate >= startDate.slice(0, 10))
      byId.set(item.id, item);
  }
  return {
    items: [...byId.values()],
    /** 지금 화면에 담긴 기간의 첫날. 다 받았으면 시작일이다. */
    loadedFrom: hasOlder ? wanted[wanted.length - 1]! : startDate,
    hasOlder,
    isLoading:
      current.isPending || firstBatch.some((result) => result.isPending),
    isLoadingOlder: results
      .slice(BATCH_WEEKS - 1)
      .some((result) => result.isPending),
    hasError: current.isError || results.some((result) => result.isError),
    retry: () => {
      if (current.isError) void current.refetch();
      for (const result of results) if (result.isError) void result.refetch();
    },
    loadOlder: () => setBatches((count) => count + 1),
  };
};
