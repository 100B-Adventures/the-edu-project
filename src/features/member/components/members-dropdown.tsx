'use client';

import { useState } from 'react';

import Image from 'next/image';

import {
  useRemoveMember,
  useResumeMember,
  useTerminateMember,
} from '@/features/study-rooms/hooks';
import {
  DialogAction,
  StudyroomConfirmDialog,
} from '@/shared/components/dialog';
import { DropdownMenu } from '@/shared/components/ui';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { getApiError } from '@/shared/lib/get-api-error';

type Props = {
  studyRoomId: number;
  memberId: string;
  isTerminated: boolean;
};

/** 수업 재개(resuming)와 종료가 거절된 까닭. 다시 눌러도 같은 답이면 다시 누르라고 하지 않는다. */
const failureMessage = (code: string | undefined, resuming: boolean) => {
  switch (code) {
    case 'STUDY_ROOM_CAPACITY_EXCEEDED':
      return '정원이 꽉 차서 수업을 재개할 수 없어요';
    case 'NOT_TERMINATED_STUDENT':
      return '이미 수업을 재개한 학생이에요';
    case 'ALREADY_TERMINATED_STUDENT':
      return '이미 수업을 종료한 학생이에요';
    case 'STUDY_ROOM_CLOSED':
      return '종료된 스터디룸이에요. 스터디룸을 다시 시작한 뒤 바꿀 수 있어요';
    default:
      return resuming
        ? '수업을 재개하지 못했어요. 잠시 뒤 다시 눌러 주세요'
        : '수업을 종료하지 못했어요. 잠시 뒤 다시 눌러 주세요';
  }
};

export default function MembersDropdown({
  studyRoomId,
  memberId,
  isTerminated,
}: Props) {
  const { mutate: removeMember, isPending: isRemoving } = useRemoveMember();
  const { mutate: terminateMember } = useTerminateMember();
  const { mutate: resumeMember } = useResumeMember();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const dispatch = (action: DialogAction) => {
    if (action.type === 'CLOSE') setConfirmOpen(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenu.Trigger>
          <Image
            src="/studynotes/gray-kebab.svg"
            width={24}
            height={24}
            alt="더보기"
            className="h-7 w-7 cursor-pointer"
          />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end">
          <DropdownMenu.Item
            onSelect={() =>
              (isTerminated ? resumeMember : terminateMember)(
                { studyRoomId, studentId: Number(memberId) },
                {
                  onError: (error) =>
                    showBottomToast(
                      failureMessage(getApiError(error)?.code, isTerminated)
                    ),
                }
              )
            }
          >
            {isTerminated ? '수업 재개하기' : '수업 종료하기'}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            variant="danger"
            onSelect={() => setConfirmOpen(true)}
          >
            학생 내보내기
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu>

      {/* 다이얼로그 */}
      <StudyroomConfirmDialog
        type="delete"
        open={confirmOpen}
        dispatch={dispatch}
        title="스터디룸에서 내보내시겠습니까?"
        description="필요할 경우, 다시 초대할 수 있습니다."
        pending={isRemoving}
        onDelete={() =>
          removeMember(
            { studyRoomId, studentId: Number(memberId) },
            { onSuccess: () => setConfirmOpen(false) }
          )
        }
      />
    </>
  );
}
