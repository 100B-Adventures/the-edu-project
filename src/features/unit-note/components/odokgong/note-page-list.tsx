'use client';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';

import type { UnitNotePage } from '@/entities/unit-note';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { MoreHorizontal, X } from 'lucide-react';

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
  'font-body2-normal min-h-touch-min flex w-full items-center px-4 text-left hover:bg-gray-1 disabled:text-gray-6 disabled:hover:bg-transparent';

/**
 * 쪽 목록(시안 v3.1.10 부품 4): 1024 이상 왼쪽 216px 세로 썸네일, 1023 이하 아래 시트.
 * 썸네일 누름 = 그 쪽으로, ⋯ = 앞·뒤에 추가 / 위·아래로 옮기기 / 지우기, 맨 아래 '맨 뒤에 쪽 추가'.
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
  const currentRef = useRef<HTMLLIElement>(null);
  const total = pages.length;
  const full = !canAdd(total);
  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [index]);
  useEffect(() => {
    if (menuAt === null) return;
    const close = () => setMenuAt(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuAt]);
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
        'max-shell:fixed max-shell:inset-x-0 max-shell:bottom-0 max-shell:max-h-[min(64vh,560px)] max-shell:rounded-t-3xl',
        'shell:absolute shell:top-3 shell:bottom-3 shell:left-3 shell:w-54 shell:rounded-2xl'
      )}
    >
      <header className="flex items-center gap-2 px-4 py-3">
        <b className="font-body1-heading">쪽 목록</b>
        <small
          data-testid="note-page-count"
          className="text-gray-9 font-bold"
        >
          {total}쪽
        </small>
        <Button
          type="button"
          variant="unstyled"
          aria-label="쪽 목록 닫기"
          data-testid="note-page-list-close"
          onClick={onClose}
          className="min-h-touch-min min-w-touch-min ml-auto flex items-center justify-center"
        >
          <X
            size={18}
            aria-hidden="true"
          />
        </Button>
      </header>
      <ol className="max-shell:grid-cols-3 max-shell:grid grid min-h-0 flex-1 gap-3 overflow-y-auto px-3 pb-3">
        {pages.map((page, at) => (
          <li
            key={page.pageId}
            ref={at === index ? currentRef : undefined}
            data-testid="note-page-thumb"
            data-current={at === index ? 'true' : undefined}
            className="relative"
          >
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
                'relative block aspect-[5/7] w-full overflow-hidden rounded-md border-2 bg-white',
                at === index ? 'border-orange-9 border-4' : 'border-line-line1'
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
              <b className="font-caption-heading absolute bottom-1 left-1 rounded-full bg-white/90 px-2">
                {at + 1}
              </b>
            </Button>
            <Button
              type="button"
              variant="unstyled"
              aria-label={`${at + 1}쪽 메뉴`}
              aria-haspopup="menu"
              aria-expanded={menuAt === at}
              data-testid="note-page-menu-button"
              onClick={() => setMenuAt((cur) => (cur === at ? null : at))}
              className="absolute top-1 right-1 flex size-9 items-center justify-center rounded-full bg-white/90 shadow"
            >
              <MoreHorizontal
                size={18}
                aria-hidden="true"
              />
            </Button>
            {menuAt === at && (
              <div
                role="menu"
                aria-label="쪽 메뉴"
                data-testid="note-page-menu"
                className="border-line-line1 shadow-odok-2 absolute top-11 right-1 z-30 w-44 overflow-hidden rounded-xl border bg-white"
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
                  뒤에 쪽 추가
                </Button>
                <Button
                  variant="unstyled"
                  role="menuitem"
                  type="button"
                  disabled={!canMoveUp(at) || ops.busy}
                  data-testid="note-page-menu-up"
                  className={menuItem}
                  onClick={() => act(() => ops.move(at, at - 1))}
                >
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
                  아래로 옮기기
                </Button>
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
      <footer className="px-3 pb-3">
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
          className="w-full rounded-full"
        >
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
