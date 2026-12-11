'use client';

import { useCallback } from 'react';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';

export type ProgramBuffer = {
  /** 쓸 수 있는 버퍼 쿠폰 수. */
  coupons: number;
  /** 못 한 날(YYYY-MM-DD). */
  missedDates: ReadonlySet<string>;
};

/**
 * 이번 주 시간표의 "버퍼로 다시"(M87, 시안 today.html:271 `.bufc`)에 쓰는 값.
 * 58일 프로그램이 없는 학생은 일차 표를 부르면 403 이 나므로 프로그램을 먼저 확인한다(없으면 null).
 */
export const useProgramBuffer = (): ProgramBuffer | null => {
  const load = useCallback(async () => {
    const program = await slice3Repository.programOrNull();
    if (!program || program.currentDay <= 0) return null;
    const days = await slice3Repository.programDays();
    return {
      coupons: program.bufferCoupons,
      missedDates: new Set(
        days
          .filter((day) => day.status === 'MISSED' && day.date)
          .map((day) => day.date as string)
      ),
    } satisfies ProgramBuffer;
  }, []);
  return useSlice3Resource(load).data;
};
