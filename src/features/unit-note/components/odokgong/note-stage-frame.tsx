'use client';

import { type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import {
  PaperFocusContext,
  PaperFocusStrip,
  usePaperFocus,
} from '@/features/edit-shell/components/paper-focus';
import { cn } from '@/shared/lib/utils';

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
  focus = false,
  wide,
  header,
  body,
  floating,
  focusLabel = '노트 쓰기',
}: {
  full: boolean;
  /** 집중: 머리 줄을 치우고 위 얇은 줄(floating 쪽)만 남긴다. */
  focus?: boolean;
  wide: boolean;
  header: ReactNode;
  body: ReactNode;
  floating: ReactNode;
  /** 집중 중 위 얇은 줄에 쓰는 화면 이름. */
  focusLabel?: string;
}) => {
  // 집중 모드(paper-shell 부품 2): 메뉴·머리 줄을 치우고 얇은 줄만 둔다. 단추는 머리 줄 안 PaperFocusSlot.
  const [focus, setFocus] = usePaperFocus(true);
  const column = noteColumnClass(wide, full);
  const content = (
    <div
      className={cn(
        full ? 'bg-white' : 'bg-odok-note-bg',
        full
          ? 'fixed inset-0 z-(--z-layer-dialog) h-dvh overflow-hidden'
          : 'shell:relative shell:h-[calc(100dvh-4rem)] shell:min-h-150 shell:overflow-hidden'
      )}
      data-full={full ? 'true' : 'false'}
      data-testid="note-view-stage"
    >
      <div
        className={cn(
          'shell:absolute shell:inset-0 shell:overflow-auto shell:flex shell:flex-col shell:items-center shell:gap-3.5',
          full
            ? 'shell:pt-0 shell:pr-0 shell:pb-30 shell:pl-0 h-dvh overflow-auto px-0 pt-26 pb-30'
            : focus
              ? 'shell:pt-16 shell:pr-30 shell:pb-25 shell:pl-10 px-3 pt-16 pb-35'
              : 'shell:pt-6 shell:pr-30 shell:pb-25 shell:pl-10 px-3 pt-3 pb-35',
          'shell:transition-[padding] shell:duration-250 shell:ease-(--ease-odok) motion-reduce:transition-none'
        )}
      >
        <div
          className={cn(
            focus && 'hidden!',
            full
              ? 'border-line-line1 shadow-odok-2 max-shell:flex-nowrap max-shell:gap-x-2 shell:flex-wrap shell:right-auto shell:left-1/2 shell:max-w-[calc(100%-8.75rem)] shell:-translate-x-1/2 fixed top-3 right-3 left-3 z-20 flex w-auto items-center gap-x-3 gap-y-1 rounded-2xl border bg-white/95 px-3 py-2'
              : cn(
                  column,
                  'shell:pb-0 flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 pb-2.5',
                  focus && 'hidden'
                )
          )}
        >
          {header}
        </div>
        <div
          className={cn(
            full ? 'gap-block-gap flex w-full flex-col' : column,
            !full && 'gap-block-gap flex w-full flex-col',
            full &&
              '[&_[data-testid=note-page-blank]]:rounded-none [&_[data-testid=note-page-blank]]:shadow-none [&_[data-testid=note-zoom-button]]:hidden [&_[data-testid=pin-overlay]]:mx-auto [&_[data-testid=pin-overlay]]:w-[min(100%,calc((100dvh-6rem)*0.75))] [&_[data-testid=pin-overlay]:has(img)]:w-fit [&_img]:max-h-[calc(100dvh-6rem)] [&_img]:w-auto [&_img]:rounded-none [&_img]:shadow-none'
          )}
        >
          {body}
        </div>
      </div>
      {floating}
      {focus && (
        <PaperFocusStrip
          label={focusLabel}
          onExit={() => setFocus(false)}
        />
      )}
    </div>
  );
  return (
    <PaperFocusContext.Provider value={{ focus, setFocus }}>
      {full && typeof document !== 'undefined'
        ? createPortal(content, document.body)
        : content}
    </PaperFocusContext.Provider>
  );
};
