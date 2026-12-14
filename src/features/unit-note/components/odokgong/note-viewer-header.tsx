'use client';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { TutorialEditSlot } from '@/features/tutorial/components/tutorial-edit-slot';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib/utils';
import { Minimize2 } from 'lucide-react';

import { NoteTitle } from './note-title';
import { PinHead } from './pin-head';

const pageStep =
  'min-h-touch-min min-w-touch-min font-title2-heading text-text-main disabled:opacity-40';

/**
 * 노트 보기 위쪽 줄: 제목 · '편집 중 · 자동 저장 · N쪽' · 핀 칩 · 전체 화면 끄기 · 쪽 넘김.
 * 전체 화면이면 화면 위에 떠 있는 막대가 되고, 아니면 종이 열 위에 놓인다. 선생님은 읽기 전용 제목과 '학생 상세' 링크를 본다.
 */
export const NoteViewerHeader = ({
  full,
  column,
  teacher,
  title,
  detail,
  nodeId,
  studentId,
  dirty,
  total,
  index,
  pageId,
  pinsHidden,
  onTogglePins,
  onCloseFull,
  onStep,
}: {
  full: boolean;
  /** 종이 열 폭 클래스(전체 화면이 아닐 때 이 줄도 같은 폭에 맞춘다) */
  column: string;
  teacher: boolean;
  title?: string;
  detail: UnitNoteDetail;
  nodeId: number;
  studentId?: number;
  /** 아직 저장하지 않은 필기가 있다 */
  dirty: boolean;
  total: number;
  index: number;
  pageId: number;
  pinsHidden: boolean;
  onTogglePins: () => void;
  onCloseFull: () => void;
  onStep: (delta: number) => void;
}) => (
  <div
    className={cn(
      full
        ? 'border-line-line1 shadow-odok-2 max-shell:flex-nowrap max-shell:gap-x-2 shell:flex-wrap shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-8.75rem)] shell:-translate-x-1/2 fixed top-3 right-3 left-3 z-20 flex w-auto items-center gap-x-3 gap-y-1 rounded-2xl border bg-white/95 px-3 py-2'
        : cn(
            column,
            'shell:pb-0 flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 pb-2.5'
          )
    )}
  >
    {title &&
      (teacher ? (
        <h1
          className={cn(
            'text-text-main shell:text-[1.375rem] text-xl leading-tight font-black tracking-[-0.02em]',
            full && 'max-shell:sr-only'
          )}
        >
          {detail.title ?? `${title} 개념노트`}
        </h1>
      ) : (
        <NoteTitle
          nodeId={nodeId}
          saved={detail.title ?? null}
          fallback={`${title} 개념노트`}
          className={cn(
            'text-text-main shell:text-[1.375rem] text-xl leading-tight font-black tracking-[-0.02em]',
            full && 'max-shell:sr-only'
          )}
        />
      ))}
    <small
      data-testid="note-meta"
      className={cn(
        'text-gray-9 text-[0.84375rem] font-bold',
        full && 'max-shell:hidden'
      )}
    >
      {[
        teacher ? null : '편집 중 · 자동 저장',
        dirty && !teacher ? '저장 전' : null,
        `${total}쪽`,
      ]
        .filter(Boolean)
        .join(' · ')}
    </small>
    {teacher && studentId !== undefined && (
      <Link
        data-testid="note-student-detail"
        href={PRIVATE.DASHBOARD.TEACHER_STUDENT(studentId)}
        className="font-body2-heading text-text-sub min-h-touch-min inline-flex items-center underline"
      >
        학생 상세 ›
      </Link>
    )}
    <PinHead
      pageId={pageId}
      scope={teacher ? 'teacher' : 'student'}
      hidden={pinsHidden}
      onToggle={teacher ? undefined : onTogglePins}
    />
    {full && (
      <Button
        type="button"
        variant="outlined"
        size="compact"
        data-testid="note-full-exit"
        onClick={onCloseFull}
        className="gap-1.5 rounded-full bg-white"
      >
        <Minimize2
          size={16}
          aria-hidden="true"
        />
        <span className="max-shell:sr-only">전체 화면 끄기</span>
      </Button>
    )}
    {!teacher && <TutorialEditSlot />}
    {!teacher && total > 1 && (
      <span
        data-testid="note-page-nav"
        className="gap-inline-gap flex items-center whitespace-nowrap"
      >
        <Button
          type="button"
          variant="unstyled"
          aria-label="앞 쪽"
          disabled={index === 0}
          onClick={() => onStep(-1)}
          className={pageStep}
        >
          ‹
        </Button>
        <span className="font-body2-heading">
          {index + 1} / {total}쪽
        </span>
        <Button
          type="button"
          variant="unstyled"
          aria-label="다음 쪽"
          disabled={index === total - 1}
          onClick={() => onStep(1)}
          className={pageStep}
        >
          ›
        </Button>
      </span>
    )}
  </div>
);
