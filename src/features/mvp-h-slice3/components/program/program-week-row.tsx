import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Check, X } from 'lucide-react';

import {
  type ProgramNodeState,
  dayTopic,
  nodeState,
} from '../../model/program-progress';
import type { ProgramDay } from '../../model/types';

const NODE_LABEL: Record<ProgramNodeState, string> = {
  done: '했음',
  fill: '쿠폰으로 메움',
  today: '오늘',
  miss: '못 함',
  future: '',
};

const NODE_CLASS: Record<ProgramNodeState, string> = {
  done: 'size-11 border-orange-9 bg-orange-9 text-gray-white',
  fill: 'size-11 border-orange-9 bg-orange-9 text-gray-white',
  today:
    'size-12 shell:size-16 border-5 shell:border-6 border-orange-9 bg-white text-text-main',
  miss: 'size-11 border-gray-3 bg-gray-1 text-system-warning',
  future: 'size-11 border-gray-5 bg-white text-gray-9',
};

/** 주차 제목: 그 주 첫날의 주제명. 서버가 "3일차" 같은 날짜 이름만 주면 그날 영상 차시 이름을 쓰고, 그것도 없으면 비운다. */
const weekTitleOf = (days: ProgramDay[]) => dayTopic(days[0]);

/** 노트 카드: 사진이 있으면 사진, 없으면 사진 자리만 비워 둔다(시안 .card-n, 글자 카드로 채우지 않는다). */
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
        <p className="font-caption-normal text-gray-8 p-card-pad max-shell:sr-only">
          이번 주 노트 사진이 아직 없어요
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
      // 시안 CSS 는 .wk:nth-child(odd) 가 왼쪽이지만 .wk 앞에 다른 요소가 하나 있어 렌더된 그림은 1주차 오른쪽·2주차 왼쪽이다. 렌더 그림을 따른다.
      data-note-side={week % 2 === 1 ? 'right' : 'left'}
    >
      <div
        data-area="lab"
        className="min-w-0 self-end"
      >
        <p className="font-title-heading text-odok-unit-title text-text-main">
          {week}주차
        </p>
        {weekTitleOf(days) && (
          <p className="font-body2-heading shell:font-headline2-heading text-gray-10 line-clamp-2 font-bold!">
            {weekTitleOf(days)}
          </p>
        )}
      </div>
      <ol
        data-area="nodes"
        aria-label={`${week}주차 날짜`}
        // '지금 여기' 가 오늘 칸 위에 앉을 자리를 그 주에만 비운다.
        className={cn(
          'relative flex justify-between self-start',
          isNow && 'pt-6'
        )}
      >
        {days.map((day, index) => {
          const state = nodeState(day, currentDay);
          return (
            <li
              key={day.dayNo}
              data-testid={`p58-node-${day.dayNo}`}
              data-state={state}
              className="gap-content-gap shell:w-13 relative flex w-10 flex-col items-center even:mt-3.5"
            >
              {day.dayNo === currentDay && (
                <span
                  data-testid="p58-now"
                  className={cn(
                    'bg-orange-1 text-orange-10 font-caption-heading rounded-pill absolute -top-6 px-2 whitespace-nowrap',
                    // 줄 끝 칸은 바깥으로 넘치지 않게 칸 가장자리에 맞춘다.
                    index === 0
                      ? 'left-0'
                      : index === days.length - 1
                        ? 'right-0'
                        : 'left-1/2 -translate-x-1/2'
                  )}
                >
                  지금 여기
                </span>
              )}
              <span className="font-caption-heading text-gray-10">
                {day.dayNo}
              </span>
              <Button
                variant="unstyled"
                aria-label={`${day.dayNo}일차 ${day.title} ${NODE_LABEL[state]}`.trim()}
                data-road-node
                aria-pressed={day.dayNo === selectedDay}
                onClick={() => onSelect(day.dayNo)}
                // 시안 .node .c: 올리면 1.1배로 커지고(.15s), 오늘 고리는 바깥으로 퍼지는 빛이 반복된다. 동작 줄이기 설정이면 둘 다 멈춘다.
                className={cn(
                  // before: 위의 일차 숫자 글자까지 누르는 자리로 넓혀, 숫자를 눌러도 그 날 카드(390 은 아래 시트)가 열린다(R13).
                  "font-caption-heading ease-odok relative flex items-center justify-center rounded-full border-2 transition-transform duration-150 before:absolute before:-top-7 before:-right-1 before:-left-1 before:h-7 before:content-[''] hover:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100",
                  state === 'today' && 'animate-today-pulse',
                  NODE_CLASS[state],
                  day.dayNo === selectedDay &&
                    'outline-text-main outline-2 outline-offset-2'
                )}
              >
                {state === 'done' || state === 'fill' ? (
                  <Check
                    aria-hidden
                    className="size-6 stroke-3"
                  />
                ) : state === 'miss' ? (
                  <X
                    aria-hidden
                    className="size-6 stroke-3"
                  />
                ) : state === 'today' ? (
                  day.dayNo
                ) : (
                  ''
                )}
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
