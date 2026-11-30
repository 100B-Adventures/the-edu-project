import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import { type ProgramNodeState, nodeState } from '../../model/program-progress';
import type { ProgramDay } from '../../model/types';

const NODE_LABEL: Record<ProgramNodeState, string> = {
  done: '했음',
  fill: '쿠폰으로 메움',
  today: '오늘',
  miss: '못 함',
  future: '',
};

const NODE_CLASS: Record<ProgramNodeState, string> = {
  done: 'size-9 shell:size-11 border-orange-10 bg-orange-10 text-gray-white',
  fill: 'size-9 shell:size-11 border-orange-10 bg-orange-10 text-gray-white',
  today:
    'size-12 shell:size-16 border-5 shell:border-6 border-orange-10 bg-white text-text-main',
  miss: 'size-9 shell:size-11 border-gray-3 bg-gray-1 text-system-warning',
  future: 'size-9 shell:size-11 border-gray-5 bg-white text-gray-9',
};

/** 노트 카드: 사진이 있으면 4:3 사진, 없을 때만 그 주 날 제목 둘의 글자 카드(FDD G-1). */
const WeekNoteCard = ({ days }: { days: ProgramDay[] }) => {
  const photo = [...days].reverse().find((day) => day.notePhoto)?.notePhoto;
  return (
    <div
      data-testid="p58-week-note"
      className="rounded-card border-gray-3 bg-gray-1 max-shell:aspect-auto max-shell:h-16 aspect-4/3 overflow-hidden border"
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 썸네일 URL
        <img
          src={photo.url}
          alt={photo.alt ?? '이번 주 개념노트'}
          className="size-full object-cover object-top"
        />
      ) : (
        <p className="font-caption-heading text-gray-9 p-card-pad">
          {days
            .slice(0, 2)
            .map((day) => day.title)
            .join(' · ')}
        </p>
      )}
    </div>
  );
};

type ProgramWeekRowProps = {
  week: number;
  days: ProgramDay[];
  currentDay: number;
  selectedDay: number | null;
  onSelect: (dayNo: number) => void;
};

/** 주 한 칸: 이름 + 그 주 날짜 노드 + 노트 카드. 배치는 mvp-h-shell.css 의 .odok-week 가 폭마다 바꾼다. */
export const ProgramWeekRow = ({
  week,
  days,
  currentDay,
  selectedDay,
  onSelect,
}: ProgramWeekRowProps) => {
  const isNow = days.some((day) => day.dayNo === currentDay);
  return (
    <div
      className="odok-week"
      data-testid={`p58-week-${week}`}
      data-note-side={week % 2 === 1 ? 'left' : 'right'}
    >
      <div
        data-area="lab"
        className="min-w-0 self-end"
      >
        <p className="font-headline2-heading text-text-main">{week}주차</p>
        <p className="font-body2-heading text-gray-9">{days[0]?.title}</p>
        {isNow && (
          <span className="bg-orange-1 text-orange-10 font-caption-heading rounded-pill mt-content-gap inline-block px-2">
            지금 여기
          </span>
        )}
      </div>
      <ol
        data-area="nodes"
        aria-label={`${week}주차 날짜`}
        className="relative flex justify-between self-start"
      >
        {days.map((day) => {
          const state = nodeState(day, currentDay);
          return (
            <li
              key={day.dayNo}
              data-testid={`p58-node-${day.dayNo}`}
              data-state={state}
              className="gap-content-gap shell:w-13 flex w-10 flex-col items-center even:mt-3.5"
            >
              <span className="font-caption-heading text-gray-9">
                {day.dayNo}
              </span>
              <Button
                variant="unstyled"
                aria-label={`${day.dayNo}일차 ${day.title} ${NODE_LABEL[state]}`.trim()}
                data-road-node
                aria-pressed={day.dayNo === selectedDay}
                onClick={() => onSelect(day.dayNo)}
                className={cn(
                  'font-caption-heading flex items-center justify-center rounded-full border-2',
                  NODE_CLASS[state],
                  day.dayNo === selectedDay &&
                    'outline-text-main outline-2 outline-offset-2'
                )}
              >
                {state === 'done' || state === 'fill'
                  ? '✓'
                  : state === 'miss'
                    ? '✕'
                    : state === 'today'
                      ? day.dayNo
                      : ''}
              </Button>
              {state === 'fill' && (
                <span className="font-caption-heading text-orange-10">
                  ◇ 쿠폰
                </span>
              )}
              {state === 'miss' && (
                <span className="font-caption-heading text-gray-9">못 함</span>
              )}
            </li>
          );
        })}
      </ol>
      <div
        data-area="note"
        className="min-w-0"
      >
        <WeekNoteCard days={days} />
      </div>
    </div>
  );
};
