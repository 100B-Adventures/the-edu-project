import { useRef } from 'react';

import { Ticket } from 'lucide-react';

import { groupWeeks } from '../../model/program-progress';
import type { Program, ProgramDay } from '../../model/types';
import { Slice3Status } from '../slice3-layout';
import { useRoadPath } from './program-road';
import { ProgramWeekRow } from './program-week-row';

type ProgramPathProps = {
  program: Program | null;
  days: ProgramDay[];
  selectedDay: number | null;
  onSelect: (dayNo: number) => void;
  loading: boolean;
  failed: boolean;
};

/** 커리큘럼 길: 주 한 칸씩 쌓고 아래에 버퍼 쿠폰 칸을 둔다(시안 .path + .buf). 틀 표식은 어떤 상태에서도 남는다. */
export const ProgramPath = ({
  program,
  days,
  selectedDay,
  onSelect,
  loading,
  failed,
}: ProgramPathProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const road = useRoadPath(boxRef, [days, selectedDay, loading, failed]);
  return (
    <section
      aria-label="커리큘럼 길"
      data-testid="p58-path"
      className="gap-block-gap flex min-w-0 flex-col"
    >
      {loading ? (
        <Slice3Status
          title="진행표를 불러오는 중이에요"
          description="결제와 등록 상태를 확인하고 있어요."
        />
      ) : failed || !program ? (
        <Slice3Status
          title="진행 중인 프로그램이 없어요"
          description="등록이 확인되면 58일 진행표가 열려요."
          action={{ href: '/level', label: '레벨 테스트 받기 · 15분' }}
        />
      ) : (
        <>
          <div
            ref={boxRef}
            className="relative"
          >
            <svg
              aria-hidden
              data-testid="p58-road"
              className="pointer-events-none absolute inset-0 size-full overflow-visible"
            >
              <path
                d={road}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-gray-2 shell:stroke-16 stroke-10"
              />
            </svg>
            {groupWeeks(days).map((week, index) => (
              <ProgramWeekRow
                key={index}
                week={index + 1}
                days={week}
                currentDay={program.currentDay}
                selectedDay={selectedDay}
                onSelect={onSelect}
              />
            ))}
          </div>
          <div
            data-testid="p58-buffer"
            className="p58-buffer flex items-center border border-dashed"
          >
            <Ticket
              aria-hidden
              data-testid="p58-buffer-icon"
              className="text-orange-9 size-8 shrink-0"
            />
            <b className="text-orange-9 whitespace-nowrap">
              {program.bufferCoupons}장
            </b>
            <p className="text-gray-10">버퍼 쿠폰</p>
          </div>
        </>
      )}
    </section>
  );
};
