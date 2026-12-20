'use client';

import { useCallback } from 'react';

import Link from 'next/link';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';
import { dayTopic } from '@/features/mvp-h-slice3/model/program-progress';
import { Card } from '@/shared/components/ui/card';

/**
 * 오른쪽 위 '58일 N일차' 카드(시안 today.html:271 `.dayc`). 58일 프로그램을 듣는 학생에게만 보이고
 * 누르면 58일 진행(p58.plan)으로 간다. 프로그램이 없거나 못 불러오면 칸 자체를 그리지 않는다.
 */
export const TodayProgramCard = () => {
  const load = useCallback(async () => {
    // 58일 프로그램이 없는 학생(1:1·무료)은 일차 표를 부르면 403 이 나므로 프로그램을 먼저 확인한다.
    const program = await slice3Repository.programOrNull();
    const days =
      program && program.currentDay > 0
        ? await slice3Repository.programDays()
        : [];
    return { program, days };
  }, []);
  const { data } = useSlice3Resource(load);
  const program = data?.program;
  if (!program || program.currentDay <= 0) return null;
  const title = dayTopic(
    data.days.find((day) => day.dayNo === program.currentDay)
  );
  return (
    <Link
      href="/dashboard/student/program"
      data-testid="today-program-card"
      className="block"
    >
      <Card
        interactive
        className="rounded-odok-panel flex items-center gap-4"
      >
        <span className="bg-gray-12 text-gray-white rounded-section font-headline2-heading flex size-16 shrink-0 flex-col items-center justify-center">
          {program.currentDay}
          <small className="font-caption-heading">일차</small>
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="font-body1-heading text-text-main">
            {title || `${program.currentDay}일차`}
          </b>
          <span className="font-caption-normal text-gray-9">
            58일 진행 · {program.elapsedDays ?? program.currentDay}일째 · 버퍼
            쿠폰 {program.bufferCoupons}장
          </span>
        </span>
      </Card>
    </Link>
  );
};
