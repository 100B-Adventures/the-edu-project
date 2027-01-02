'use client';

import { useState } from 'react';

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
  open,
  ending,
  onClose,
  onEnd,
  onInvite,
}: {
  room: { id: number; name: string };
  open: boolean;
  ending: boolean;
  onClose: () => void;
  onEnd: () => void;
  onInvite: (studyRoomId: number) => void;
}) => {
  const [dialog, setDialog] = useState<'rename' | 'end' | null>(null);
  const show = (next: 'rename' | 'end') => {
    setDialog(next);
    onClose();
  };

  return (
    <>
      {open && (
        <div className="border-gray-3 shadow-popover top-control-lg right-card-pad rounded-row absolute z-10 w-47 border bg-white p-1">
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
          onClose={() => setDialog(null)}
        />
      )}
      <ConfirmDialog
        open={dialog === 'end'}
        dispatch={() => setDialog(null)}
        variant="confirm-cancel"
        title={`${room.name} 수업을 종료할까요?`}
        description="종료한 수업은 아래 '종료된 스터디룸'에서 다시 시작할 수 있어요."
        confirmText="종료하기"
        emphasis="none"
        onConfirm={() => {
          setDialog(null);
          onEnd();
        }}
      />
    </>
  );
};
