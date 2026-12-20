'use client';

import { useState } from 'react';

import Link from 'next/link';

import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { OdokImage } from '@/shared/assets/odok-image';
import { Button } from '@/shared/components/ui/button';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';
import {
  ChevronDown,
  FileText,
  type LucideIcon,
  PenLine,
  RotateCcw,
} from 'lucide-react';

import type { TodayTask } from '../model/pick-today-action';
import { DueChip } from './due-chip';

type TodayTaskListProps = {
  tasks: TodayTask[];
  total: number;
  done: number;
  /** 58일 학생의 오늘 일차(머리 문구 "58일 N일차"). */
  dayNo?: number | null;
  /** 마감 칩(N12 dueAt, 없으면 칸 숨김). */
  dueAt?: string | null;
  dueKind?: string | null;
  /** 완료 요청 중인 할 일 id. 그동안 같은 줄의 버튼을 막는다. */
  pendingId: number | null;
  onComplete: (todoId: number) => void;
};

/** 줄 그림 자리가 비었을 때 줄 종류로 채우는 아이콘(시안은 모든 줄에 그림이 있어 빈 자리가 없다). */
const KIND_ICON: Record<TodayTask['kind'], LucideIcon> = {
  TODO: FileText,
  NOTE_WRITE: FileText,
  PRACTICE_SET: PenLine,
  PROBLEM: PenLine,
  REVIEW: RotateCcw,
  BLOCK: FileText,
};

/** 부제 한 줄 말줄임. '핀 N'은 시안처럼 주황 '고칠 곳 N' 강조 글로 보인다. */
const TaskMeta = ({ meta }: { meta: string }) => (
  <span className="font-caption-normal text-gray-9 block truncate">
    {meta.split(' · ').map((part, index) => {
      const pin = /^핀 (\d+)$/.exec(part);
      return (
        <span key={`${part}-${index}`}>
          {index > 0 && ' · '}
          {pin ? (
            <b
              data-testid="task-fix-count"
              className="text-orange-11 font-extrabold"
            >
              고칠 곳 {pin[1]}
            </b>
          ) : (
            part
          )}
        </span>
      );
    })}
  </span>
);

/** 줄 그림. 서버 사진이 없거나 너무 작아 숨겨지면 노트 바탕에 종류 아이콘을 둔다. */
const TaskThumb = ({ task }: { task: TodayTask }) => {
  const Icon = KIND_ICON[task.kind];
  return (
    <span
      data-testid="task-thumb-frame"
      className="rounded-card border-gray-2 bg-gray-1 text-gray-6 shell:h-17 shell:w-27.5 odok-wide:h-19 odok-wide:w-50 relative flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden border sm:h-16 sm:w-24"
    >
      <Icon
        aria-hidden
        className="size-6"
      />
      {task.photo && (
        <OdokImage
          hideIfTiny
          src={task.photo.url}
          alt=""
          data-testid="task-thumb"
          className="object-top-left absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  );
};

/**
 * 오늘 할 일 줄 목록(시안 today.html `.it`: 한 줄만 펴지는 아코디언, 첫 줄이 펴진 채 시작).
 * 줄마다 행동 버튼이 하나. 이동이 있으면 링크, 없으면 완료 표시.
 */
export const TodayTaskList = ({
  tasks,
  total,
  done,
  dayNo,
  dueAt,
  dueKind,
  pendingId,
  onComplete,
}: TodayTaskListProps) => {
  const [openKey, setOpenKey] = useState<string | null | undefined>(undefined);
  /* 사용자가 고르기 전(undefined)에는 맨 윗줄이 열려 있다. 줄이 서버 값으로 바뀌어도 맨 윗줄 규칙이 유지된다. */
  const active =
    openKey === undefined
      ? (tasks[0]?.key ?? null)
      : tasks.some((task) => task.key === openKey)
        ? openKey
        : null;

  return (
    <section
      aria-label="오늘 할 일"
      className="gap-block-gap flex flex-col"
      data-testid="today-task-list"
    >
      <div className="gap-x-content-gap gap-y-inline-gap flex flex-wrap items-center">
        <SectionTitle className="whitespace-nowrap">오늘 할 일</SectionTitle>
        {total > 0 && (
          // 시안 .sec: 제목 · 진행 줄 · 오른쪽 마감 칩 순서(폰은 칩이 다음 줄 오른쪽으로 내려간다).
          <small className="font-label-normal text-gray-9">
            {dayNo ? `58일 ${dayNo}일차 · ` : ''}
            {total}개 중 {done}개 완료
          </small>
        )}
        <DueChip
          dueAt={dueAt}
          dueKind={dueKind}
        />
      </div>
      <ul className="gap-content-gap flex flex-col">
        {tasks.map((task) => {
          const open = task.key === active;
          return (
            <li
              key={task.key}
              data-testid="today-task-row"
              data-open={open}
              className={cn(
                'rounded-section border bg-white transition-[border-color,box-shadow] duration-150',
                // 시안 .it.open: 펴진 줄은 주황 옅은 테두리와 3px 고리.
                open
                  ? 'border-orange-3 ring-orange-1 ring-3'
                  : 'border-line-line1 hover:border-orange-3'
              )}
            >
              {/* 접근성 아코디언 표준: 제목(h3) 안에 펼침 버튼. 화면 읽기 도구가 할 일 이름을 제목으로 잡는다. */}
              <h3>
                <Button
                  variant="unstyled"
                  size="none"
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenKey(open ? null : task.key)}
                  className="p-card-pad min-h-touch-min gap-content-gap flex w-full cursor-pointer items-center justify-between text-left"
                >
                  <TaskThumb task={task} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-body1-heading odok-wide:font-headline2-heading text-text-main line-clamp-2">
                      {task.title}
                    </span>
                    <TaskMeta meta={task.meta} />
                  </span>
                  <span
                    data-testid="task-status"
                    className={cn(
                      'rounded-card font-label-heading border-precision min-h-touch-min inline-flex min-w-16 shrink-0 items-center justify-center px-3 sm:min-w-22 sm:px-4',
                      task.done
                        ? 'border-gray-4 text-gray-9 bg-gray-2'
                        : 'border-orange-9 text-orange-11 bg-white'
                    )}
                  >
                    {task.done ? '완료' : '대기'}
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      'size-5 shrink-0 transition-transform',
                      open && 'rotate-180'
                    )}
                  />
                </Button>
              </h3>
              {open && (
                <div className="px-card-pad pb-card-pad gap-content-gap flex flex-col">
                  {task.photo && (
                    <div className="rounded-card relative overflow-hidden">
                      <OdokImage
                        hideIfTiny
                        src={task.photo.url}
                        alt={task.photo.alt}
                        data-testid="task-photo"
                        className="w-full object-cover"
                      />
                      {task.pins?.map((pin) => (
                        <span
                          key={pin.n}
                          data-testid="task-pin"
                          style={{
                            left: `${pin.x * 100}%`,
                            top: `${pin.y * 100}%`,
                          }}
                          className="bg-orange-9 font-label-heading shadow-odok-card absolute flex h-11 w-9 -rotate-45 items-start justify-center rounded-t-full rounded-br-full pt-1.5 text-white"
                        >
                          <span className="mt-1 block rotate-45">{pin.n}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  {task.grid && task.grid.length > 0 && (
                    <div
                      data-testid="practice-grid"
                      className="gap-content-gap flex flex-wrap"
                    >
                      {task.grid.map((cell, index) => {
                        const next =
                          !cell.done &&
                          task.grid?.findIndex((c) => !c.done) === index;
                        const tone = cell.done
                          ? 'border-orange-9 bg-orange-1 text-orange-11'
                          : next
                            ? 'border-orange-9 bg-white text-orange-11'
                            : 'border-line-line1 bg-white text-gray-9';
                        const className = cn(
                          'rounded-card font-label-heading flex size-10 items-center justify-center border',
                          tone
                        );
                        const label = `${cell.no}번${cell.done ? ' 풀었어요' : next ? ' 다음 문제' : ''}`;
                        return cell.challengeId !== null ? (
                          <Link
                            key={cell.no}
                            href={PUBLIC.OPEN_CHALLENGE.DETAIL(
                              cell.challengeId
                            )}
                            aria-label={label}
                            data-state={
                              cell.done ? 'done' : next ? 'next' : 'todo'
                            }
                            className={className}
                          >
                            {cell.done ? '✓' : next ? '★' : cell.no}
                          </Link>
                        ) : (
                          <span
                            key={cell.no}
                            className={className}
                          >
                            {cell.no}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {task.say && (
                    // 시안 today.html .ex .say: 한마디를 한 사람(선생님 사진·AI 동그라미) 옆에 말풍선으로.
                    <div
                      data-testid="task-say"
                      className="gap-content-gap flex items-center"
                    >
                      {task.sayFrom?.kind === 'AI' ? (
                        <span
                          aria-hidden
                          className="bg-orange-9 font-caption-heading flex size-9 shrink-0 items-center justify-center rounded-full text-white"
                        >
                          AI
                        </span>
                      ) : (
                        <OdokImage
                          src={
                            task.sayFrom?.avatarUrl ??
                            ODOK_ASSETS.icon.profileTeacher
                          }
                          alt={task.sayFrom?.name ?? '선생님'}
                          className="size-9 shrink-0 rounded-full object-cover"
                        />
                      )}
                      <p className="font-body1-heading text-text-main">
                        {task.say}
                      </p>
                    </div>
                  )}
                  {
                    task.cta.href ? (
                      <Button
                        asChild
                        size="small"
                        className="w-full"
                      >
                        <Link href={task.cta.href}>{task.cta.label}</Link>
                      </Button>
                    ) : task.cta.todoId !== undefined ? (
                      <Button
                        size="small"
                        className="w-full"
                        disabled={pendingId !== null}
                        onClick={() => onComplete(task.cta.todoId as number)}
                      >
                        {task.cta.label}
                      </Button>
                    ) : null /* 도착 주소도 완료할 할 일도 없으면 죽은 버튼을 두지 않는다 */
                  }
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
