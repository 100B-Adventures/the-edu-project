'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';

import type { UnitNotePage } from '@/entities/unit-note';
import { hasModalLayer } from '@/features/unit-note/lib/has-modal-layer';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  GripVertical,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

import {
  type AddWhere,
  LIMIT_TEXT,
  canAdd,
  canDelete,
  canMoveDown,
  canMoveUp,
  deleteBlockedReason,
} from '../../lib/page-ops';

type Ops = {
  busy: boolean;
  addBlank: (where: AddWhere, at?: number) => void;
  move: (from: number, to: number) => void;
  remove: (at: number) => void;
};

const menuItem =
  'min-h-touch-min flex w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-bold hover:bg-gray-1 disabled:text-gray-6 disabled:hover:bg-transparent';

/** 메뉴 폭 184, 높이 약 250(시안 .pgm). 목록 안에 두면 잘리므로 화면 좌표에 띄우고 밖으로 안 나가게 민다. */
const MENU = { w: 184, h: 250 };
const menuSpot = (button: DOMRect) => {
  const wide = window.innerWidth >= 1024;
  const left = wide ? button.left : button.left - 140;
  return {
    left: Math.max(8, Math.min(left, window.innerWidth - MENU.w - 8)),
    top: Math.max(
      8,
      Math.min(button.bottom + 4, window.innerHeight - MENU.h - 8)
    ),
  };
};

const Separator = () => <hr className="border-line-line1 my-1" />;

/**
 * 쪽 목록(시안 v3.1.10 부품 4): 1024 이상 왼쪽 216px 세로 썸네일, 1023 이하 아래 시트.
 * 썸네일 누름 = 그 쪽으로, 손잡이 끌기 = 옮기기, ⋯ = 앞·뒤에 추가 / 위·아래로 옮기기 / 지우기, 맨 아래 '맨 뒤에 쪽 추가'.
 */
export const NotePageList = ({
  pages,
  index,
  ops,
  onSelect,
  onClose,
  hint,
}: {
  pages: UnitNotePage[];
  index: number;
  ops: Ops;
  onSelect: (index: number) => void;
  onClose: () => void;
  /** 쪽 추가 단추 위에 보이는 안내(새 노트: 저장하면 쪽을 추가할 수 있어요). */
  hint?: string;
}) => {
  const [menuAt, setMenuAt] = useState<number | null>(null);
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  const total = pages.length;
  const full = !canAdd(total);
  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [index]);
  // Esc: 쪽 메뉴가 열려 있으면 메뉴부터 닫고, 1023 이하에서는 이어서 아래 시트를 닫는다(1024 이상은 옆에 붙은 칸이라 남는다).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // 사진 확대 같은 위 창이 열려 있으면 그 창만 닫힌다.
      if (event.key !== 'Escape' || event.defaultPrevented || hasModalLayer())
        return;
      // 여기서 쓴 Esc 는 아래 떠 있는 창·말풍선이 또 받지 않는다.
      if (menuAt !== null) {
        event.preventDefault();
        return setMenuAt(null);
      }
      if (window.innerWidth < 1024) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [menuAt, onClose]);
  const act = (fn: () => void) => {
    setMenuAt(null);
    fn();
  };
  return (
    <aside
      data-testid="note-page-list"
      aria-label="쪽 목록"
      className={cn(
        'border-line-line1 shadow-odok-2 max-shell:z-(--z-layer-dialog) shell:z-(--z-layer-chrome) flex flex-col border bg-white',
        // 쪽 메뉴가 열리면 목록 전체를 도구 막대 위로 올린다(안 올리면 맨 아래 '쪽 지우기'가 덮인다).
        menuAt !== null && 'shell:z-(--z-layer-dialog)',
        'max-shell:fixed max-shell:inset-x-0 max-shell:bottom-0 max-shell:max-h-[min(64vh,560px)] max-shell:rounded-t-3xl',
        // 1024 이상은 무대 왼쪽에 붙은 216px 칸(시안 .pgp). 종이는 그만큼 오른쪽으로 밀린다(NoteStageFrame).
        'shell:absolute shell:inset-y-0 shell:left-0 shell:w-54 shell:border-y-0 shell:border-l-0'
      )}
    >
      <header className="flex items-center gap-2 px-4 py-3">
        <b className="font-body1-heading">쪽 목록</b>
        <small
          data-testid="note-page-count"
          className="text-gray-9 ml-auto font-bold"
        >
          {total}쪽
        </small>
        <Button
          type="button"
          variant="unstyled"
          aria-label="쪽 목록 닫기"
          data-testid="note-page-list-close"
          onClick={onClose}
          className="min-h-touch-min min-w-touch-min flex items-center justify-center"
        >
          <X
            size={18}
            aria-hidden="true"
          />
        </Button>
      </header>
      <ol
        onScroll={() => setMenuAt(null)}
        className="max-shell:grid-cols-3 grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 py-3"
      >
        {pages.map((page, at) => (
          <li
            key={page.pageId}
            ref={at === index ? currentRef : undefined}
            data-testid="note-page-thumb"
            data-current={at === index ? 'true' : undefined}
            data-page-at={at}
            className="shell:grid-cols-[1.5rem_1fr] grid content-start"
          >
            <b
              aria-hidden="true"
              className={cn(
                'max-shell:order-2 max-shell:mt-1 text-[0.8125rem] font-extrabold',
                at === index ? 'text-odok-acc-deep' : 'text-gray-9'
              )}
            >
              {at + 1}
            </b>
            <span className="relative block">
              <Button
                type="button"
                variant="unstyled"
                aria-label={`${at + 1}쪽으로`}
                aria-current={at === index ? 'page' : undefined}
                onClick={() => {
                  onSelect(at);
                  if (window.innerWidth < 1024) onClose();
                }}
                className={cn(
                  'border-line-line1 relative block aspect-[5/7] w-full overflow-hidden rounded border bg-white',
                  at === index && 'ring-odok-acc ring-3'
                )}
              >
                {page.viewUrl ? (
                  <Image
                    src={page.viewUrl}
                    alt=""
                    fill
                    sizes="168px"
                    unoptimized
                    className="object-cover object-top"
                  />
                ) : null}
              </Button>
              <Button
                type="button"
                variant="unstyled"
                aria-label={`${at + 1}쪽 메뉴`}
                aria-haspopup="menu"
                aria-expanded={menuAt === at}
                data-testid="note-page-menu-button"
                onClick={(event) => {
                  setSpot(
                    menuSpot(event.currentTarget.getBoundingClientRect())
                  );
                  setMenuAt((cur) => (cur === at ? null : at));
                }}
                className="absolute top-1 right-1 flex size-9 items-center justify-center rounded-lg bg-white/90 shadow"
              >
                <MoreHorizontal
                  size={18}
                  aria-hidden="true"
                />
              </Button>
              {/* 손잡이를 끌어 다른 쪽 위에 놓으면 그 자리로 옮긴다(시안 .pgt .gr). */}
              {total > 1 && (
                <Button
                  type="button"
                  variant="unstyled"
                  aria-label={`${at + 1}쪽 끌어 옮기기`}
                  data-testid="note-page-grip"
                  disabled={ops.busy}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    const stop = () => {
                      window.removeEventListener('pointerup', up);
                      window.removeEventListener('pointercancel', stop);
                    };
                    const up = (next: PointerEvent) => {
                      stop();
                      const target = document
                        .elementFromPoint?.(next.clientX, next.clientY)
                        ?.closest<HTMLElement>('[data-page-at]');
                      const to = Number(target?.dataset.pageAt ?? at);
                      if (to !== at) ops.move(at, to);
                    };
                    window.addEventListener('pointerup', up);
                    // 끌기가 취소되면 청취를 걷는다(남으면 다음 누름에 쪽이 옮겨진다).
                    window.addEventListener('pointercancel', stop);
                  }}
                  className="max-shell:top-1 max-shell:left-1 shell:bottom-1 shell:left-1 absolute flex size-9 cursor-grab touch-none items-center justify-center rounded-lg bg-white/90 shadow"
                >
                  <GripVertical
                    size={16}
                    aria-hidden="true"
                  />
                </Button>
              )}
            </span>
            {menuAt === at && (
              <div
                role="menu"
                aria-label="쪽 메뉴"
                data-testid="note-page-menu"
                style={spot ?? undefined}
                className="border-line-line1 shadow-odok-2 fixed z-(--z-layer-dialog) w-46 rounded-xl border bg-white p-1.5"
              >
                <Button
                  variant="unstyled"
                  role="menuitem"
                  type="button"
                  disabled={full || ops.busy}
                  data-testid="note-page-menu-before"
                  className={menuItem}
                  onClick={() => act(() => ops.addBlank('before', at))}
                >
                  <ArrowUpToLine
                    size={18}
                    aria-hidden="true"
                  />
                  앞에 쪽 추가
                </Button>
                <Button
                  variant="unstyled"
                  role="menuitem"
                  type="button"
                  disabled={full || ops.busy}
                  data-testid="note-page-menu-after"
                  className={menuItem}
                  onClick={() => act(() => ops.addBlank('after', at))}
                >
                  <ArrowDownToLine
                    size={18}
                    aria-hidden="true"
                  />
                  뒤에 쪽 추가
                </Button>
                <Separator />
                <Button
                  variant="unstyled"
                  role="menuitem"
                  type="button"
                  disabled={!canMoveUp(at) || ops.busy}
                  data-testid="note-page-menu-up"
                  className={menuItem}
                  onClick={() => act(() => ops.move(at, at - 1))}
                >
                  <ArrowUp
                    size={18}
                    aria-hidden="true"
                  />
                  위로 옮기기
                </Button>
                <Button
                  variant="unstyled"
                  role="menuitem"
                  type="button"
                  disabled={!canMoveDown(at, total) || ops.busy}
                  data-testid="note-page-menu-down"
                  className={menuItem}
                  onClick={() => act(() => ops.move(at, at + 1))}
                >
                  <ArrowDown
                    size={18}
                    aria-hidden="true"
                  />
                  아래로 옮기기
                </Button>
                <Separator />
                <Button
                  variant="unstyled"
                  role="menuitem"
                  type="button"
                  disabled={
                    !canDelete(total) || page.source === 'TEACHER' || ops.busy
                  }
                  title={
                    deleteBlockedReason(total) ??
                    (page.source === 'TEACHER'
                      ? '선생님이 올린 쪽은 지울 수 없어요'
                      : undefined)
                  }
                  data-testid="note-page-menu-delete"
                  className={cn(menuItem, 'text-red-11')}
                  onClick={() => act(() => ops.remove(at))}
                >
                  <Trash2
                    size={18}
                    aria-hidden="true"
                  />
                  쪽 지우기
                </Button>
                {deleteBlockedReason(total) && (
                  <p
                    data-testid="note-page-delete-reason"
                    className="font-caption-normal text-gray-9 px-4 pb-2"
                  >
                    {deleteBlockedReason(total)}
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <footer className="border-line-line1 border-t px-4 py-3">
        {hint && (
          <p
            data-testid="note-page-hint"
            className="font-caption-normal text-gray-9 mb-2 text-center"
          >
            {hint}
          </p>
        )}
        <Button
          type="button"
          variant="outlined"
          size="compact"
          disabled={full || ops.busy}
          data-testid="note-page-add-end"
          onClick={() => ops.addBlank('end')}
          className="rounded-button h-11 w-full"
        >
          <Plus
            size={18}
            aria-hidden="true"
          />
          맨 뒤에 쪽 추가
        </Button>
        {full && (
          <p
            data-testid="note-page-limit"
            className="font-caption-normal text-gray-9 mt-2 text-center"
          >
            {LIMIT_TEXT}
          </p>
        )}
      </footer>
    </aside>
  );
};
