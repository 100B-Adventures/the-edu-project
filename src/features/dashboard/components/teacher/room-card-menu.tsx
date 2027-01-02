'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { focusCardMenu } from '@/features/study-rooms/components/student-invitation/focus-card-menu';
import { ConfirmDialog } from '@/shared/components/dialog';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

import { RoomRenameDialog } from './room-rename-dialog';

const ITEM =
  'hover:bg-gray-1 min-h-touch-min rounded-button block w-full px-3 text-left text-xs font-bold';
const LINK_ITEM =
  'hover:bg-gray-1 min-h-touch-min rounded-button flex w-full items-center px-3 text-left text-xs font-bold';

/** 카드 "···" 의 메뉴 4개(승인 디자인 v22 `roomCard` 3323~3325)와 거기서 여는 창. */
export const RoomCardMenu = ({
  room,
  studentCount,
  open,
  ending,
  onClose,
  onEnd,
  onInvite,
}: {
  room: { id: number; name: string };
  /** 이 수업의 학생 수. 종료는 수업 전체에 걸린다. */
  studentCount: number;
  open: boolean;
  ending: boolean;
  onClose: () => void;
  onEnd: () => void;
  onInvite: (studyRoomId: number) => void;
}) => {
  const [dialog, setDialog] = useState<'rename' | 'end' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const findTrigger = () =>
    menuRef.current
      ?.closest('article')
      ?.querySelector<HTMLElement>('[data-room-menu]');
  // 메뉴 항목은 메뉴와 함께 사라지므로, 창을 닫으면 돌아갈 "···" 단추로 초점을 먼저 옮긴다.
  const show = (next: 'rename' | 'end') => {
    triggerRef.current = findTrigger() ?? null;
    triggerRef.current?.focus();
    setDialog(next);
    onClose();
  };
  // Radix 창은 닫힐 때 자기 Trigger 로만 초점을 돌린다. 여기는 Trigger 가 없어 닫힌 다음 차례에 옮긴다.
  const closeDialog = () => {
    setDialog(null);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      findTrigger()?.focus();
      onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      // "···" 단추는 자기가 여닫는다.
      if (menuRef.current?.contains(target) || findTrigger()?.contains(target))
        return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, onClose]);

  return (
    <>
      {open && (
        <div
          ref={menuRef}
          className="border-gray-3 shadow-popover top-control-lg right-card-pad rounded-row absolute z-10 w-47 border bg-white p-1"
        >
          <UnstyledButton
            variant="unstyled"
            size="none"
            type="button"
            onClick={() => show('rename')}
            className={ITEM}
          >
            스터디룸 이름 수정
          </UnstyledButton>
          {isMvpHShellEnabled() ? (
            <UnstyledButton
              variant="unstyled"
              size="none"
              type="button"
              onClick={(event) => {
                focusCardMenu(event.currentTarget);
                onClose();
                onInvite(room.id);
              }}
              className={ITEM}
            >
              학생 초대
            </UnstyledButton>
          ) : (
            <Link
              href={PRIVATE.ROOM.MEMBERS(room.id)}
              onClick={onClose}
              className={LINK_ITEM}
            >
              학생 초대
            </Link>
          )}
          <Link
            href={PRIVATE.NOTE.CREATE(room.id)}
            onClick={onClose}
            className={LINK_ITEM}
          >
            기록 일지 쓰기
          </Link>
          <UnstyledButton
            variant="unstyled"
            size="none"
            type="button"
            disabled={ending}
            onClick={() => show('end')}
            className="text-system-warning-text hover:bg-system-warning-alt min-h-touch-min rounded-button block w-full px-3 text-left text-xs font-bold disabled:opacity-50"
          >
            이 수업 종료하기
          </UnstyledButton>
        </div>
      )}
      {dialog === 'rename' && (
        <RoomRenameDialog
          studyRoomId={room.id}
          currentName={room.name}
          onClose={closeDialog}
        />
      )}
      <ConfirmDialog
        open={dialog === 'end'}
        dispatch={closeDialog}
        variant="confirm-cancel"
        title={`${room.name} 수업을 종료할까요?`}
        description={`${
          studentCount > 1
            ? `이 수업의 학생 ${studentCount}명 모두에게 종료돼요. `
            : ''
        }종료한 수업은 아래 '종료된 스터디룸'에서 다시 시작할 수 있어요.`}
        confirmText="종료하기"
        emphasis="none"
        onConfirm={() => {
          // 카드는 곧 사라진다. 초점은 남는 목록 머리로 옮긴다.
          setDialog(null);
          window.setTimeout(
            () =>
              document
                .querySelector<HTMLElement>('[data-room-list-title]')
                ?.focus(),
            0
          );
          onEnd();
        }}
      />
    </>
  );
};
