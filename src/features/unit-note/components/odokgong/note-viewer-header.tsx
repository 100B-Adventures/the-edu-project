'use client';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib/utils';
import { Files, Maximize2, Minimize2 } from 'lucide-react';

import { NoteFocusToggle } from './note-focus';
import { NoteTitle } from './note-title';
import { PinHead } from './pin-head';

const pageStep =
  'min-h-touch-min min-w-touch-min font-title2-heading text-text-main disabled:opacity-40';

/**
 * 노트 머리 오른쪽 '전체 화면' 단추(시안 note-view.html #fullb). 접근성 이름은 켠 뒤에도 "전체 화면"이고 상태는 aria-pressed 다.
 * 노트 상세와 노트 쓰기가 같은 단추를 쓴다. 종이 누름은 이 단추를 대신하지 않는다(AC-85c-2).
 */
export const NoteFullToggle = ({
  full,
  onToggle,
}: {
  full: boolean;
  onToggle: () => void;
}) => (
  <Button
    type="button"
    variant="outlined"
    size="compact"
    aria-label="전체 화면"
    aria-pressed={full}
    data-testid="note-full-toggle"
    onClick={onToggle}
    className="size-11 shrink-0 rounded-full bg-white p-0"
  >
    {full ? (
      <Minimize2
        size={16}
        aria-hidden="true"
      />
    ) : (
      <Maximize2
        size={16}
        aria-hidden="true"
      />
    )}
    <span className="sr-only">{full ? '전체 화면 끄기' : '전체 화면'}</span>
  </Button>
);

/**
 * 노트 보기 위쪽 줄 내용: 제목 · '편집 중 · 자동 저장 · N쪽' · 핀 칩 · 전체 화면 · 쪽 넘김.
 * 놓는 자리(떠 있는 막대 / 종이 열 위)는 NoteStageFrame 이 정하고, 이 부품은 그 안의 내용만 그린다.
 * 선생님은 읽기 전용 제목과 '학생 상세' 링크를 본다.
 */
export const NoteViewerHeader = ({
  teacher,
  title,
  detail,
  nodeId,
  studentId,
  dirty,
  meta,
  total,
  index,
  pageId,
  full,
  pinsHidden,
  onTogglePins,
  onToggleFull,
  onStep,
  onTogglePageList,
  pageListOpen,
  onFocus,
}: {
  teacher: boolean;
  title?: string;
  detail: UnitNoteDetail;
  nodeId: number;
  studentId?: number;
  /** 아직 저장하지 않은 필기가 있다 */
  dirty: boolean;
  /** '3쪽' 같은 쪽수·올린 날 문구 */
  meta: string;
  total: number;
  index: number;
  pageId: number;
  full: boolean;
  pinsHidden: boolean;
  onTogglePins: () => void;
  /** 전체 화면 켜기·끄기(AC-85c-2). 종이 누름은 이 단추를 대신하지 않는다. */
  onToggleFull: () => void;
  onStep: (delta: number) => void;
  /** 머리 '1 / N쪽' 을 누르면 쪽 목록이 열리고 닫힌다(시안 v3.1.10 A327). 없으면 글자만 보인다. */
  onFocus?: () => void;
  onTogglePageList?: () => void;
  pageListOpen?: boolean;
}) => (
  <>
    {title &&
      (teacher ? (
        <h1
          className={cn(
            'text-text-main shell:text-odok-title tracking-odok-tight text-xl leading-tight font-black',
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
            'text-text-main shell:text-odok-title tracking-odok-tight text-xl leading-tight font-black',
            full && 'max-shell:sr-only'
          )}
        />
      ))}
    <small
      data-testid="note-meta"
      className={cn(
        'text-gray-9 text-odok-meta font-bold',
        full && 'max-shell:hidden'
      )}
    >
      {[teacher ? null : '편집 중 · 자동 저장', meta]
        .filter(Boolean)
        .join(' · ')}
      {!teacher && (
        // 첫 획에 '저장 전'이 생겨도 머리 줄이 줄바꿈으로 늘어 종이가 밀리지 않게, 글자 자리는 처음부터 잡아 두고 안 보이게만 한다.
        <span
          data-testid="note-dirty-chip"
          aria-hidden={!dirty}
          className={cn('whitespace-nowrap', !dirty && 'invisible')}
        >
          {' · 저장 전'}
        </span>
      )}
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
    {!teacher && (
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
        <Button
          type="button"
          variant="unstyled"
          data-testid="note-page-list-toggle"
          aria-label="쪽 목록"
          aria-expanded={pageListOpen ?? false}
          disabled={!onTogglePageList}
          onClick={onTogglePageList}
          className="font-body2-heading border-line-line1 min-h-touch-min gap-inline-gap-xs flex items-center rounded-full border bg-white px-3.5"
        >
          <Files
            size={16}
            aria-hidden="true"
          />
          {index + 1} / {total}쪽
        </Button>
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
    <PinHead
      pageId={pageId}
      scope={teacher ? 'teacher' : 'student'}
      hidden={pinsHidden}
      onToggle={teacher ? undefined : onTogglePins}
    />
    {!teacher && (
      <span className="ml-auto flex items-center gap-2">
        {onFocus && <NoteFocusToggle onFocus={onFocus} />}
        <NoteFullToggle
          full={full}
          onToggle={onToggleFull}
        />
      </span>
    )}
  </>
);
