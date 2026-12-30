'use client';

import { NoteFocusToggle } from '@/features/unit-note/components/odokgong/note-focus';
import { NotePageChip } from '@/features/unit-note/components/odokgong/note-page-chip';
import { NoteFullToggle } from '@/features/unit-note/components/odokgong/note-viewer-header';

/**
 * 노트 쓰기 머리 줄(시안 note-view.html#new=1 의 .meta). 1024 이상은 제목 줄 뒤에서 줄을 바꿔 쪽 칩·단추가 아랫줄,
 * 1023 이하는 한 줄이다(노트 상세 머리 줄과 같은 차례).
 */
export const NoteWriteHeader = ({
  title,
  titleDisabled,
  onTitleChange,
  lessonBadge,
  pageIndex,
  pageTotal,
  pageListOpen,
  onTogglePageList,
  onFocus,
  full,
  onToggleFull,
}: {
  title: string;
  /** 답하지 않은 초안이 있는 동안. */
  titleDisabled?: boolean;
  onTitleChange: (value: string) => void;
  /** 수업에서 넘어왔을 때의 알약 글자. */
  lessonBadge?: string;
  pageIndex: number;
  pageTotal: number;
  pageListOpen: boolean;
  onTogglePageList: () => void;
  onFocus: () => void;
  full: boolean;
  onToggleFull: () => void;
}) => (
  <>
    <h1 className="shell:text-odok-title tracking-odok-tight order-1 min-w-0 text-xl leading-tight font-black">
      <input
        aria-label="노트 제목"
        data-testid="note-title-input"
        disabled={titleDisabled}
        placeholder="제목"
        value={title}
        maxLength={80}
        onChange={(event) => onTitleChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="hover:border-line-line1 focus:border-orange-9 max-shell:min-h-touch-min placeholder:text-gray-6 max-shell:min-w-12 [field-sizing:content] max-w-full min-w-24 rounded-md border border-transparent bg-transparent px-1 font-[inherit] leading-[inherit] font-black tracking-[inherit] text-inherit focus:bg-white focus:outline-none"
      />
    </h1>
    <small
      data-testid="note-meta"
      className="text-gray-9 text-odok-meta order-1 font-bold"
    >
      편집 중 · 자동 저장
    </small>
    <span
      aria-hidden
      data-testid="note-meta-break"
      className="shell:block order-2 hidden h-0 basis-full"
    />
    <NotePageChip
      index={pageIndex}
      total={pageTotal}
      open={pageListOpen}
      onToggle={onTogglePageList}
      className="order-3 whitespace-nowrap"
    />
    {lessonBadge && (
      <span
        data-testid="note-write-lesson-badge"
        className="bg-orange-1 text-orange-11 rounded-pill font-caption-heading order-4 px-3 py-1 whitespace-nowrap"
      >
        {lessonBadge}
      </span>
    )}
    <span className="order-5 ml-auto flex items-center gap-2">
      <NoteFocusToggle onFocus={onFocus} />
      <NoteFullToggle
        full={full}
        onToggle={onToggleFull}
      />
    </span>
  </>
);
