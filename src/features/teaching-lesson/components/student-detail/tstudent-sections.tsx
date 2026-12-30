'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import type { StudentOverview } from '@/entities/shell';
import { monthDayLabel } from '@/features/app-shell/model/format';
import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { STUCK_REASON_LABEL } from '@/features/review/review-labels';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import type { Attachment } from './quick-message';

/** 시안 t-student.html 의 카드(.cd): 흰 바탕·테두리·큰 모서리는 .tstu > section 규칙이 준다. */
const CardTitle = ({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: ReactNode;
}) => (
  <h2 className="tstu-title font-body1-heading text-text-main gap-content-gap mb-3 flex items-center">
    {children}
    {hint && (
      <small className="font-caption-normal text-gray-9 ml-auto">{hint}</small>
    )}
  </h2>
);

const StatCell = ({
  label,
  value,
  warn,
}: {
  label: string;
  value: ReactNode;
  warn?: boolean;
}) => (
  <div
    data-testid="tstu-stat"
    className="tstu-stat border-line-line1 rounded-card p-content-gap border text-center"
  >
    <small className="font-caption-heading text-gray-9 block">{label}</small>
    <b
      className={cn(
        'tstu-stat-n font-title-heading block leading-tight',
        warn ? 'text-system-warning-text' : 'text-orange-9'
      )}
    >
      {value}
    </b>
  </div>
);

/** 서버가 막힌 곳 부가 설명에 이유 코드(NOT_FINISHED 등)를 그대로 주면 학생 화면이 쓰는 한글 이름으로 바꾼다. 모르는 코드는 그대로 둔다. */
export const stuckDetailText = (detail: string | null | undefined) =>
  detail
    ? detail.replace(
        /\b[A-Z]+(?:_[A-Z]+)+\b/g,
        (code) => STUCK_REASON_LABEL[code] ?? code
      )
    : '';

/** 오늘까지 이어서 공부한 날 수(공부 시간이 있는 날이 오늘부터 거꾸로 이어진 만큼). 값이 없으면 칩을 그리지 않는다. */
export const studyStreak = (days: StudentOverview['activity14d']) => {
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i];
    if (!day || (day.studyMinutes <= 0 && day.state !== 'STUDIED')) break;
    streak += 1;
  }
  return streak;
};

/**
 * 시안 t-student.html .bd 의 마지막 칩 "어제 질문 답 안 함". 막힌 곳의 QUESTION 줄은 선생님이 아직 답하지 않은 질문이다.
 * 어제 올라온 것이 있으면 "어제", 아니면 건수로 적는다. 없으면 칩을 그리지 않는다.
 */
export const unansweredQuestionChip = (
  stuck: StudentOverview['stuck'],
  now: Date = new Date()
): string | null => {
  const open = stuck.filter((item) => item.kind === 'QUESTION');
  if (open.length === 0) return null;
  const yesterday = new Date(now.getTime() - 24 * 3_600_000);
  const sameDay = (iso: string, day: Date) => {
    const at = new Date(iso);
    return (
      at.getFullYear() === day.getFullYear() &&
      at.getMonth() === day.getMonth() &&
      at.getDate() === day.getDate()
    );
  };
  return open.some((item) => item.at && sameDay(item.at, yesterday))
    ? '어제 질문 답 안 함'
    : `질문 ${open.length}건 답 안 함`;
};

const SCHOOL_LEVEL: Record<string, string> = {
  ELEMENTARY: '초등학교',
  MIDDLE: '중학교',
  HIGH: '고등학교',
};

/** 서버는 방의 학교급을 코드로 준다("HIGH 2"). 모르는 코드(OTHER 등)는 쓰지 않고, 코드가 아닌 글은 그대로 둔다. */
export const schoolText = (label: string | null | undefined) => {
  if (!label) return null;
  const match = /^([A-Z_]+)(?: (\d+))?$/.exec(label);
  if (!match) return label;
  const level = SCHOOL_LEVEL[match[1]!];
  if (!level) return null;
  return match[2] ? `${level} ${match[2]}학년` : level;
};

export const ProfileCard = ({ overview }: { overview: StudentOverview }) => {
  const { profile, counts, activity14d } = overview;
  const streak = studyStreak(activity14d);
  const unanswered = unansweredQuestionChip(overview.stuck);
  // 시안 t-student 이름 아래 줄. 서버가 값을 준 항목만 잇는다.
  const intro = [
    schoolText(profile.schoolLabel),
    profile.programDayNo ? `${profile.programDayNo}일차` : null,
    profile.levelTestExpectedGrade
      ? `레벨 테스트 예상 ${profile.levelTestExpectedGrade}등급`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
  useShellSub(
    profile.roomStudentCount ? `담당 ${profile.roomStudentCount}명` : ''
  );
  return (
    <section
      aria-label="학생 요약"
      className="tstu-pf"
      data-testid="tstu-profile"
    >
      <div
        aria-hidden="true"
        className="tstu-av bg-orange-3 text-orange-11 font-display-2 rounded-pill grid place-items-center"
      >
        {profile.name.slice(0, 1)}
      </div>
      <div className="min-w-0">
        <h1 className="tstu-name font-display-2 text-text-main">
          {profile.name}
        </h1>
        {intro && (
          <p className="font-body2-heading text-gray-10 mt-1.5">{intro}</p>
        )}
        <div className="gap-content-gap mt-2.5 flex flex-wrap">
          {streak > 0 && (
            <span className="tstu-chip border-orange-3 bg-orange-1 text-orange-11">
              연속 {streak}일
            </span>
          )}
          {counts.missedDays !== null && (
            <span className="tstu-chip border-line-line1 text-gray-10 bg-system-background">
              못 한 날 {counts.missedDays}
            </span>
          )}
          {unanswered && (
            <span
              data-testid="tstu-unanswered-chip"
              className="tstu-chip border-system-warning text-system-warning-text"
            >
              {unanswered}
            </span>
          )}
        </div>
      </div>
      <div data-area="stats">
        <StatCell
          label="개념노트"
          value={counts.conceptNotes}
        />
        <StatCell
          label="풀이"
          value={counts.solutions}
        />
        <StatCell
          label="질문"
          value={counts.questions}
        />
        <StatCell
          label="못 한 날"
          value={counts.missedDays ?? '-'}
          warn
        />
      </div>
    </section>
  );
};

/** 막대 눈금: 40분 간격 4칸. 가장 긴 날이 눈금 위로 넘으면 눈금 끝을 40분 단위로 올린다. */
const axisMax = (days: StudentOverview['activity14d']) =>
  Math.max(
    120,
    Math.ceil(Math.max(...days.map((d) => d.studyMinutes), 0) / 40) * 40
  );

export const ActivityCard = ({
  days,
}: {
  days: StudentOverview['activity14d'];
}) => {
  const max = axisMax(days);
  const ticks = [max, (max * 2) / 3, max / 3, 0].map(Math.round);
  return (
    <section
      aria-label="최근 2주"
      className="tstu-act"
    >
      <CardTitle hint="하루 공부 시간(분)">최근 2주 활동</CardTitle>
      <div className="tstu-bars">
        <div className="tstu-axis font-caption-heading text-gray-9 flex flex-col justify-between text-right">
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <ol
          className="tstu-bars-plot"
          data-testid="tstu-bars"
        >
          {days.map((day, index) => {
            const off = day.studyMinutes <= 0;
            const missed = off && day.state === 'MISSED';
            const today = index === days.length - 1;
            const height = off ? 3 : Math.round((day.studyMinutes / max) * 100);
            return (
              <li
                key={day.date}
                className="tstu-bar"
                data-state={missed ? 'miss' : off ? 'off' : 'on'}
                title={`${monthDayLabel(day.date)} ${missed ? '못 한 날' : off ? '쉬는 날' : `${day.studyMinutes}분`}`}
              >
                <i style={{ height: `${height}%` }} />
                <span
                  className={cn(
                    'font-caption-heading',
                    today
                      ? 'text-orange-9 font-bold'
                      : missed
                        ? 'text-system-warning-text'
                        : 'text-gray-9'
                  )}
                >
                  {missed && (
                    <>
                      X
                      <br />
                    </>
                  )}
                  {Number(day.date.slice(8, 10))}
                  {today && (
                    <>
                      <br />
                      오늘
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="font-caption-heading text-gray-9 gap-block-gap mt-2 flex">
        <span className="gap-inline-gap inline-flex items-center">
          <i
            aria-hidden="true"
            className="bg-orange-9 inline-block size-2.5 rounded-xs"
          />
          공부 시간
        </span>
        <span className="gap-inline-gap inline-flex items-center">
          <i
            aria-hidden="true"
            className="bg-gray-4 inline-block size-2.5 rounded-xs"
          />
          쉬는 날
        </span>
        <span className="text-system-warning-text">X 못 한 날</span>
      </p>
    </section>
  );
};

const LINE_W = 400;
const LINE_H = 150;

export const NoteUpdateCard = ({
  week,
  days,
}: {
  week: StudentOverview['noteWeek'];
  days: StudentOverview['activity14d'];
}) => {
  const pages = days.map((day) => day.pages);
  const top = Math.max(4, ...pages);
  const points = pages.map((value, index) => ({
    x: 5 + (index / Math.max(1, pages.length - 1)) * (LINE_W - 10),
    y: 140 - (value / top) * 120,
  }));
  const delta = week.deltaPages;
  return (
    <section
      aria-label="노트 업데이트"
      className="tstu-upd"
    >
      <CardTitle hint="하루 올린 쪽 수">노트 업데이트</CardTitle>
      <svg
        viewBox={`0 0 ${LINE_W} ${LINE_H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="노트 업데이트 추이"
        data-testid="tstu-line"
        className="tstu-line"
      >
        <g className="stroke-line-line1">
          {[20, 65, 110].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2={LINE_W}
              y2={y}
            />
          ))}
        </g>
        <polyline
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
          className="stroke-orange-9"
          points={points.map((p) => `${p.x},${p.y}`).join(' ')}
        />
        {points.map((p, index) => (
          <circle
            key={index}
            cx={p.x}
            cy={p.y}
            r="4"
            strokeWidth="2.5"
            className="fill-gray-white stroke-orange-9"
          />
        ))}
      </svg>
      <div className="tstu-trend">
        <div className="bg-system-background rounded-card font-caption-heading text-gray-10">
          이번 주
          <b className="font-body1-heading text-text-main block whitespace-nowrap">
            {week.pages}쪽
            <em className="font-caption-heading text-system-success-text ml-1 not-italic">
              {delta >= 0 ? `+${delta}` : delta}
            </em>
          </b>
        </div>
        {week.pinFixedRate !== null && (
          <div className="bg-system-background rounded-card font-caption-heading text-gray-10">
            핀 고친 비율
            <b className="font-body1-heading text-text-main block whitespace-nowrap">
              {week.pinFixedRate}%
            </b>
          </div>
        )}
        {week.avgSolveMinutes !== null && (
          <div className="bg-system-background rounded-card font-caption-heading text-gray-10">
            평균 풀이 시간
            <b className="font-body1-heading text-text-main block whitespace-nowrap">
              {week.avgSolveMinutes}분
            </b>
          </div>
        )}
      </div>
    </section>
  );
};

/** 시안 t-student.html:125-128 소량 상태: 최근 노트 4장(한 줄). */
const NOTE_CARD_MAX = 4;

export const RecentNotes = ({
  studentId,
  notes,
  attached,
  onToggle,
}: {
  studentId: number;
  notes: StudentOverview['recentNotes'];
  attached: Attachment[];
  /** 카드 본문은 그 노트로 이동하고, '피드백에 붙이기' 버튼이 입력 막대에 붙인다(시안 v3.25.3 패치). */
  onToggle?: (attachment: Attachment) => void;
}) => {
  if (notes.length === 0) return null;
  return (
    <section
      aria-label="최근 노트"
      className="tstu-nts"
    >
      <CardTitle hint="누르면 핀 꽂기 · 피드백에 붙이기">최근 노트</CardTitle>
      <ul className="tstu-notes">
        {notes.slice(0, NOTE_CARD_MAX).map((note) => {
          const attachment: Attachment = {
            type: 'NOTE_PAGE',
            id: String(note.noteId),
            label: note.title,
          };
          const on = attached.some(
            (item) => item.type === attachment.type && item.id === attachment.id
          );
          const pins = note.pinCount ?? 0;
          return (
            <li
              key={note.noteId}
              data-testid="recent-note-card"
              className="gap-inline-gap flex min-w-0 flex-col"
            >
              <div
                className={cn(
                  'tstu-note rounded-section border',
                  on ? 'border-orange-9' : 'border-line-line1',
                  'bg-gray-1'
                )}
              >
                <Link
                  href={`/dashboard/teacher/students/${studentId}/notes/${note.nodeId}`}
                  data-testid="recent-note-card-link"
                  className="min-h-touch-min absolute inset-0"
                >
                  {note.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={note.thumbnailUrl}
                      alt=""
                      className="size-full object-cover object-top"
                    />
                  )}
                  <span className="border-orange-9 text-orange-11 font-caption-heading rounded-button absolute top-2 right-2 border bg-white px-2">
                    {pins > 0
                      ? `핀 ${pins}`
                      : note.unconfirmed
                        ? '확인 전'
                        : '핀 0'}
                  </span>
                  <span className="font-label-heading absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 pt-6 pb-2 text-white">
                    {note.title}
                    <small className="font-caption-normal block opacity-85">
                      {monthDayLabel(note.at)}
                    </small>
                  </span>
                </Link>
              </div>
              <Button
                variant="unstyled"
                type="button"
                aria-pressed={on}
                aria-label={`피드백에 붙이기 ${note.title}`}
                data-testid="recent-note-attach"
                onClick={() => onToggle?.(attachment)}
                className={cn(
                  // 카드 위에 얹으면 좁은 카드(1024)에서 핀 수를 가린다. 카드 아래 줄에 둔다.
                  'tstu-note-attach font-caption-heading rounded-button min-h-touch-min w-full border px-2',
                  on
                    ? 'border-orange-9 bg-orange-9 text-white'
                    : 'border-line-line1 text-text-main bg-white'
                )}
              >
                {on ? '붙임' : '붙이기'}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

const STUCK_TAG: Record<string, string> = {
  SOLVE_STALL: '풀다가 막힘',
  QUESTION: '질문 남김',
  REVIEW_MISS: 'N회독 밀림',
};

export const StuckList = ({
  items,
  attached,
  onToggle,
}: {
  items: StudentOverview['stuck'];
  attached: Attachment[];
  onToggle: (attachment: Attachment) => void;
}) => {
  if (items.length === 0) return null;
  return (
    <section
      aria-label="막힌 곳"
      className="tstu-stk"
    >
      <CardTitle hint={items.length}>막힌 곳</CardTitle>
      <ul className="gap-row-gap flex flex-col">
        {items.map((item, index) => {
          const attachment: Attachment = {
            type: 'STUCK',
            id: `${item.kind}-${item.at}-${index}`.slice(0, 80),
            label: item.title,
          };
          const on = attached.some(
            (entry) =>
              entry.type === attachment.type && entry.id === attachment.id
          );
          return (
            <li key={attachment.id}>
              <Button
                variant="unstyled"
                type="button"
                aria-pressed={on}
                data-testid="stuck-attach"
                onClick={() => onToggle(attachment)}
                className={cn(
                  'tstu-stuck rounded-card w-full border text-left',
                  on
                    ? 'border-orange-9 bg-orange-1'
                    : 'border-line-line1 bg-white'
                )}
              >
                <span className="tstu-stuck-thumb bg-gray-1 rounded-button block">
                  {item.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnailUrl}
                      alt=""
                      data-testid="stuck-thumb"
                      className="object-top-left size-full object-cover"
                    />
                  )}
                </span>
                <span className="min-w-0">
                  <b className="font-body2-heading text-text-main block">
                    {item.title}
                  </b>
                  <span className="border-orange-3 bg-orange-1 text-orange-11 font-caption-heading rounded-button my-1 inline-flex px-2">
                    {STUCK_TAG[item.kind] ?? '막힘'}
                  </span>
                  <small className="font-caption-normal text-gray-9 block">
                    {item.at ? monthDayLabel(item.at) : ''}
                    {item.detail ? ` · ${stuckDetailText(item.detail)}` : ''}
                  </small>
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
