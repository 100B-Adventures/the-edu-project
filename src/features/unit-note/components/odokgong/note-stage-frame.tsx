'use client';

import { type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/lib/utils';

import { NoteFullToggle } from './note-viewer-header';

/**
 * 노트 상세와 노트 쓰기가 같이 쓰는 무대 틀(시안 note-view.html 의 .stage · .meta · .paper 자리).
 * 베이지 바탕 위에 가운데 종이 한 칸(760, 자료 재생·전체 화면이면 1040), 위 노트 머리 줄, 떠 있는 것들(fab·도구 막대)을 얹는다.
 * 전체 화면은 셸(왼쪽 메뉴·머리) 바깥, 문서 맨 위 층에 그린다. 노트 쓰기는 이 틀의 빈 노트 상태다(D-162 ②).
 */
export const noteColumnClass = (wide: boolean, full: boolean) =>
  cn(
    'shell:w-[min(760px,100%)] shell:transition-[width] shell:duration-300 shell:ease-(--ease-odok) motion-reduce:transition-none',
    (wide || full) && 'shell:w-[min(1040px,100%)]'
  );

export const NoteStageFrame = ({
  full,
  onToggleFull,
  focus = false,
  wide,
  header,
  body,
  floating,
}: {
  full: boolean;
  /** 전체 화면에서 머리 줄 대신 띄우는 끄기 단추가 부른다. */
  onToggleFull: () => void;
  /** 집중: 머리 줄을 치우고 위 얇은 줄(floating 쪽)만 남긴다. */
  focus?: boolean;
  wide: boolean;
  header: ReactNode;
  body: ReactNode;
  floating: ReactNode;
}) => {
  const column = noteColumnClass(wide, full);
  const content = (
    <div
      className={cn(
        full ? 'bg-white' : 'bg-odok-note-bg',
        full
          ? 'fixed inset-0 z-(--z-layer-dialog) h-dvh overflow-hidden [--color-odok-cta:var(--odok-acc-deep)] [--color-orange-9:var(--odok-acc)] [&_[data-testid=note-float-buttons]]:hidden [&_[data-testid=note-page-list]]:hidden [&_textarea]:hidden'
          : cn(
              'shell:relative shell:min-h-150 shell:overflow-hidden',
              // 집중은 앱 머리줄이 없으므로 화면 높이를 다 쓴다(아래에 색이 다른 띠가 남지 않게).
              focus ? 'shell:h-dvh' : 'shell:h-[calc(100dvh-4rem)]'
            )
      )}
      data-full={full ? 'true' : 'false'}
      data-testid="note-view-stage"
    >
      <div
        data-testid="note-view-scroll"
        className={cn(
          !full &&
            '[div:has(>aside[data-testid=note-page-list])>&]:shell:pl-62',
          'shell:absolute shell:inset-0 shell:overflow-auto shell:flex shell:flex-col shell:items-center shell:gap-3.5',
          full
            ? 'shell:pt-2 shell:pr-0 shell:pb-24 shell:pl-0 flex h-dvh flex-col overflow-auto px-2 pt-16 pb-24'
            : focus
              ? 'shell:pt-16 shell:pr-30 shell:pb-25 shell:pl-10 px-3 pt-16 pb-35'
              : 'shell:pt-6 shell:pr-30 shell:pb-25 shell:pl-10 px-3 pt-3 pb-35',
          'shell:transition-[padding] shell:duration-250 shell:ease-(--ease-odok) motion-reduce:transition-none'
        )}
      >
        {/* 전체 화면은 종이·도구 막대·끄기 단추만 남긴다(시안 body.pgfull). */}
        {!full && (
          <div
            className={cn(
              column,
              'shell:pb-0 flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 pb-2.5',
              focus && 'hidden'
            )}
          >
            {header}
          </div>
        )}
        <div
          className={cn(
            // 전체 화면의 종이는 남는 높이의 가운데에 선다(넘치면 위부터 스크롤).
            full ? 'gap-block-gap my-auto flex w-full flex-col' : column,
            !full && 'gap-block-gap flex w-full flex-col',
            full &&
              '[&_[data-testid=pin-overlay]]:outline-line-line2 [&_[data-testid=note-page-blank]]:outline-line-line2 [&_[data-testid=note-page-blank]]:rounded-none [&_[data-testid=note-page-blank]]:shadow-none [&_[data-testid=note-page-blank]]:outline [&_[data-testid=note-write-paper]]:mx-auto [&_[data-testid=note-write-paper]]:w-[min(100%,calc((100dvh-6rem)*5/7))] [&_[data-testid=note-zoom-button]]:hidden [&_[data-testid=pin-overlay]]:mx-auto [&_[data-testid=pin-overlay]]:w-[min(100%,calc((100dvh-6rem)*0.75))] [&_[data-testid=pin-overlay]]:outline [&_[data-testid=pin-overlay]:has(>img)]:w-fit [&_[data-testid=pin-overlay]>img]:max-h-[calc(100dvh-6rem)] [&_[data-testid=pin-overlay]>img]:w-auto [&_[data-testid=pin-overlay]>img]:rounded-none [&_[data-testid=pin-overlay]>img]:shadow-none'
          )}
        >
          {body}
        </div>
      </div>
      {full && (
        <NoteFullToggle
          full
          onToggle={onToggleFull}
        />
      )}
      {floating}
    </div>
  );
  return full && typeof document !== 'undefined'
    ? createPortal(content, document.body)
    : content;
};
