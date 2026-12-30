import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import {
  BookOpen,
  Check,
  ChevronRight,
  FileText,
  Pencil,
  Play,
  Ticket,
} from 'lucide-react';

import {
  dayItemHref,
  dayTopic,
  formatMonthDay,
  nodeState,
} from '../../model/program-progress';
import type { Program, ProgramDay } from '../../model/types';

/** 시안 p58-path 할 일 줄: 굵은 이름 + 작은 보조 문구 + 오른쪽 이동 표시. */
const ASSIGNMENT_LABEL = {
  LESSON: '개념 영상 보기',
  CHALLENGE: '유형 연습',
  NOTE: '자료 보며 개념노트',
} as const;
const ASSIGNMENT_ICON = {
  LESSON: Play,
  CHALLENGE: Pencil,
  NOTE: FileText,
} as const;
const ASSIGNMENT_HINT = {
  LESSON: '인강',
  CHALLENGE: '문제 풀이',
  NOTE: '교재·인강',
} as const;

const AssignmentIcon = ({ type }: { type: keyof typeof ASSIGNMENT_ICON }) => {
  const Icon = ASSIGNMENT_ICON[type];
  return (
    <Icon
      aria-hidden
      className="text-orange-9 size-5 shrink-0"
    />
  );
};

type ProgramDayCardProps = {
  day: ProgramDay;
  program: Program;
  /** 1023 이하에서 아래 시트로 뜬 상태. 1024 이상에서는 항상 오른쪽 칸에 있다. */
  sheetOpen: boolean;
  onClose: () => void;
  onCouponUse: (date: string | null) => void;
};

/** 선택한 날 카드: 영상 칸 + 할 일 줄 + 쿠폰·열림 행동(시안 .day). 날 화면(p58.day)으로는 경로만 건다. */
export const ProgramDayCard = ({
  day,
  program,
  sheetOpen,
  onClose,
  onCouponUse,
}: ProgramDayCardProps) => {
  const state = nodeState(day, program.currentDay);
  const reachable = state === 'done' || state === 'fill' || state === 'today';
  const hasLesson = day.assignments.some((item) => item.type === 'LESSON');
  const dayHref = `/dashboard/student/program/days/${day.dayNo}`;
  /**
   * 시안 p58-path.html:216 go=['note.write','day.solve','review']: 할 일 줄마다 가는 곳이 다르다(FDD PP2).
   * 노트 줄은 개념노트 쓰기(대단원 고른 뒤 쓰기 = 내 노트), 문제는 풀이 화면, 영상은 그날 화면.
   */
  const itemHref = (type: ProgramDay['assignments'][number]['type']) =>
    dayItemHref(day, type);
  const doneCount = day.assignments.filter(
    (item) => item.status === 'DONE'
  ).length;
  return (
    <>
      {sheetOpen && (
        <Button
          variant="unstyled"
          aria-label="날 카드 닫기"
          onClick={onClose}
          className="shell:hidden animate-fade-in fixed inset-0 z-(--z-layer-disclosure) bg-black/40"
        />
      )}
      <section
        aria-label={`${day.dayNo}일차 카드`}
        aria-live="polite"
        data-testid="p58-day-card"
        className={cn(
          'border-gray-3 rounded-card shadow-odok-card overflow-hidden border bg-white',
          sheetOpen
            ? 'max-h-screen-content max-shell:animate-sheet-up max-shell:fixed max-shell:inset-x-0 max-shell:bottom-0 max-shell:z-(--z-layer-dialog) max-shell:overflow-auto max-shell:rounded-b-none'
            : 'max-shell:hidden'
        )}
      >
        <div className="bg-odok-note-bg relative flex aspect-video items-center justify-center">
          <span
            aria-hidden
            className="text-text-main flex size-15 items-center justify-center rounded-full bg-white"
          >
            {hasLesson ? (
              <Play className="size-6" />
            ) : (
              <BookOpen className="size-6" />
            )}
          </span>
          <span className="font-caption-heading text-gray-white absolute right-3 bottom-2 rounded bg-black/55 px-2">
            {hasLesson ? '개념 영상' : '영상 없음 · 백지에 한 주 쓰기'}
          </span>
        </div>
        <div className="p-card-pad gap-content-gap flex flex-col">
          <p className="gap-content-gap flex items-baseline">
            <b className="font-headline2-heading text-orange-10">
              {day.dayNo}일차
            </b>
            <span className="font-caption-heading text-gray-9">
              {state === 'today' ? '오늘' : formatMonthDay(day.date)}
              {state === 'fill' ? ' · 버퍼 쿠폰' : ''}
            </span>
          </p>
          <h3 className="font-headline2-heading text-text-main text-heading-wrap">
            {dayTopic(day) || day.title}
          </h3>
          {reachable && (
            <Link
              href={dayHref}
              data-testid="p58-day-open"
              className="font-body2-heading text-gray-9 min-h-touch-min inline-flex items-center underline"
            >
              {day.dayNo}일차 자세히 ›
            </Link>
          )}
          {/* 시안 .cpn2: 못 한 날에는 남은 버퍼 쿠폰을 점선 칸으로 먼저 보인다. */}
          {state === 'miss' && (
            <div
              data-testid="p58-day-coupon"
              className="border-orange-9 text-orange-9 rounded-card flex items-center gap-3 border-2 border-dashed px-4 py-3"
            >
              <Ticket
                aria-hidden
                className="size-7 shrink-0"
              />
              <div>
                <b className="font-body1-heading text-text-main block">
                  버퍼 쿠폰
                </b>
                <small className="font-label-heading">
                  {program.bufferCoupons}장
                </small>
              </div>
            </div>
          )}
          <p className="font-caption-heading text-gray-12">
            {day.dayNo}일차 할 일 · {doneCount}/{day.assignments.length}
          </p>
          <ul className="gap-content-gap flex flex-col">
            {day.assignments.map((item) => (
              <li
                key={item.assignmentKey}
                data-state={item.status === 'DONE' ? 'on' : 'todo'}
              >
                {reachable ? (
                  <Link
                    href={itemHref(item.type)}
                    data-testid={`p58-assignment-${item.type.toLowerCase()}`}
                    className={cn(
                      'rounded-card min-h-touch-min gap-grid-gap px-card-pad font-body2-heading hover:border-orange-9 flex items-center border transition-colors duration-150',
                      item.status === 'DONE'
                        ? 'border-orange-4 bg-orange-1'
                        : 'border-gray-3'
                    )}
                  >
                    <AssignmentIcon type={item.type} />
                    <b
                      className={cn(
                        'text-text-main min-w-0 flex-1',
                        item.status === 'DONE' && 'text-gray-10 line-through'
                      )}
                    >
                      {ASSIGNMENT_LABEL[item.type]}
                    </b>
                    {/* 끝낸 줄의 연주황 바탕에서는 gray-9 가 4.5:1 에 못 미친다 */}
                    <small
                      className={cn(
                        'font-caption-normal text-gray-9',
                        item.status === 'DONE' && 'text-gray-10'
                      )}
                    >
                      {ASSIGNMENT_HINT[item.type]}
                    </small>
                    {item.status === 'DONE' ? (
                      <Check
                        aria-hidden
                        className="text-orange-9 size-5"
                      />
                    ) : (
                      <ChevronRight
                        aria-hidden
                        className="text-gray-9 size-5"
                      />
                    )}
                  </Link>
                ) : (
                  <span
                    aria-disabled
                    className="border-gray-3 rounded-card min-h-touch-min gap-grid-gap px-card-pad font-body2-heading text-gray-9 flex items-center border opacity-60"
                  >
                    {/* 시안 p58-path .ck3: 잠긴 날 줄도 열린 날과 같은 아이콘·글자 자리다 */}
                    <AssignmentIcon type={item.type} />
                    <b className="min-w-0 flex-1">
                      {ASSIGNMENT_LABEL[item.type]}
                    </b>
                    <small className="font-caption-normal">
                      {ASSIGNMENT_HINT[item.type]}
                    </small>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {state === 'miss' && (
            <Button
              onClick={() => onCouponUse(day.date)}
              disabled={!program.bufferCoupons}
              className="w-full"
            >
              쿠폰 쓰고 다시 하기
            </Button>
          )}
          {state === 'future' && (
            <Button
              variant="outlined"
              disabled
              className="w-full"
            >
              {formatMonthDay(day.date)
                ? `${formatMonthDay(day.date)}에 열려요`
                : '시작 전'}
            </Button>
          )}
        </div>
      </section>
    </>
  );
};
