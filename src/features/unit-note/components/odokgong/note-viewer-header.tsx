'use client';

import Link from 'next/link';

import type { UnitNoteDetail } from '@/entities/unit-note';
import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib/utils';
import { Maximize, Minimize } from 'lucide-react';

import { NoteFocusToggle } from './note-focus';
import { NotePageChip } from './note-page-chip';
import { NoteTitle } from './note-title';
import { PinHead } from './pin-head';

// 1024 이상에서 쪽 목록이 열려 있으면 ‹ › 를 숨긴다(목록으로 넘긴다). 그 폭에서 머리 줄이 둘째 줄로 밀렸다.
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
  <span className="max-shell:gap-1 ml-auto flex items-center gap-2">
    <Button
      type="button"
      variant="outlined"
      size="compact"
      aria-label="전체 화면"
      aria-pressed={full}
      data-testid="note-full-toggle"
      onClick={onToggle}
      className={
        full
          ? // 전체 화면에서는 머리 줄이 없고 오른쪽 위에 글자 단추 하나만 뜬다(시안 .nk-fsx).
            'bg-text-main/86 hover:bg-text-main fixed top-3 right-3 z-(--z-layer-chrome) h-11 gap-2 rounded-full border-transparent px-4 text-[0.8125rem] font-extrabold text-white'
          : 'border-line-line1 max-shell:size-9 max-shell:min-h-0 max-shell:min-w-0 size-11 shrink-0 rounded-full bg-white p-0'
      }
    >
      {full ? (
        <Minimize
          size={18}
          aria-hidden="true"
        />
      ) : (
        <Maximize
          size={16}
          aria-hidden="true"
        />
      )}
      <span className={full ? undefined : 'sr-only'}>
        {full ? '전체 화면 끄기' : '전체 화면'}
      </span>
    </Button>
  </span>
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
        <h1 className="text-text-main shell:text-odok-title tracking-odok-tight order-1 text-xl leading-tight font-black">
          {detail.title ?? `${title} 개념노트`}
        </h1>
      ) : (
        <NoteTitle
          nodeId={nodeId}
          saved={detail.title ?? null}
          fallback={`${title} 개념노트`}
          // 제목 입력 칸의 안여백(5px)만큼 당겨 글자 왼쪽을 아랫줄·단추 줄에 맞춘다(시안은 모두 같은 선).
          className="text-text-main shell:text-odok-title tracking-odok-tight order-1 -ml-1.25 text-xl leading-tight font-black"
        />
      ))}
    <small
      data-testid="note-meta"
      // '저장 전'은 '자동 저장'보다 한 글자 짧다. 줄 끝에 안 보이는 글자를 채워 폭을 같게 둔다.
      className={cn(
        'text-gray-9 text-odok-meta order-1 font-bold',
        dirty && !teacher && "after:invisible after:content-['전']"
      )}
    >
      {teacher ? (
        meta
      ) : (
        <>
          {'편집 중 · '}
          {/* '저장 전'은 '자동 저장' 자리에 바꿔 쓴다. 폭은 줄 끝에서 맞춰, 첫 획에 머리 줄이 늘거나 당겨지지 않는다(390 에서 따로 자리를 잡으면 짧은 제목도 두 줄이 됐다). */}
          <span
            data-testid={dirty ? 'note-dirty-chip' : undefined}
            className="whitespace-nowrap"
          >
            {dirty ? '저장 전' : '자동 저장'}
          </span>
          {meta && ` · ${meta}`}
        </>
      )}
    </small>
    {/* 시안 note-view.html .meta::after: 1024+ 는 제목 줄 뒤, 1023 이하는 쪽 칩·단추 줄 뒤에서 줄을 바꿔 핀 칩·'핀 표시 끄기' 를 아래 줄에 둔다. */}
    <span
      aria-hidden
      className="shell:block order-2 hidden h-0 basis-full"
    />
    <span
      aria-hidden
      className="max-shell:block order-6 hidden h-0 basis-full"
    />
    {teacher && studentId !== undefined && (
      <Link
        data-testid="note-student-detail"
        href={PRIVATE.DASHBOARD.TEACHER_STUDENT(studentId)}
        className="font-body2-heading text-text-sub min-h-touch-min order-3 inline-flex items-center underline"
      >
        학생 상세 ›
      </Link>
    )}
    {!teacher && (
      <span
        data-testid="note-page-nav"
        className="gap-inline-gap order-3 flex items-center whitespace-nowrap"
      >
        <Button
          type="button"
          variant="unstyled"
          aria-label="앞 쪽"
          disabled={index === 0}
          onClick={() => onStep(-1)}
          className={cn(pageStep, pageListOpen && 'shell:hidden')}
        >
          ‹
        </Button>
        <NotePageChip
          index={index}
          total={total}
          open={pageListOpen}
          onToggle={onTogglePageList}
        />
        <Button
          type="button"
          variant="unstyled"
          aria-label="다음 쪽"
          disabled={index === total - 1}
          onClick={() => onStep(1)}
          className={cn(pageStep, pageListOpen && 'shell:hidden')}
        >
          ›
        </Button>
      </span>
    )}
    <PinHead
      pageId={pageId}
      nodeId={nodeId}
      scope={teacher ? 'teacher' : 'student'}
      hidden={pinsHidden}
      onToggle={teacher ? undefined : onTogglePins}
      className="max-shell:order-7 shell:order-4"
      toggleClassName="max-shell:order-8 shell:order-5"
    />
    {!teacher && (
      <span className="max-shell:order-5 shell:order-6 max-shell:gap-1 ml-auto flex items-center gap-2">
        {onFocus && <NoteFocusToggle onFocus={onFocus} />}
        <NoteFullToggle
          full={full}
          onToggle={onToggleFull}
        />
      </span>
    )}
  </>
);
