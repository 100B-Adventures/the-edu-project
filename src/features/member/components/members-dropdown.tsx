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

type Action = 'resume' | 'terminate' | 'remove';

const DEFAULT_FAILURE: Record<Action, string> = {
  resume: '수업을 다시 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요',
  terminate: '수업을 종료하지 못했어요. 잠시 뒤 다시 눌러 주세요',
  remove: '학생을 내보내지 못했어요. 잠시 뒤 다시 눌러 주세요',
};

/** 다시 눌러도 같은 답이 오는 까닭. */
const FINAL_FAILURE: Record<string, string> = {
  STUDENT_NOT_FOUND_IN_STUDYROOM: '이미 내보낸 학생이에요',
  NOT_TERMINATED_STUDENT: '이미 수업을 다시 시작한 학생이에요',
  ALREADY_TERMINATED_STUDENT: '이미 수업을 종료한 학생이에요',
  STUDY_ROOM_CLOSED:
    '종료된 스터디룸이에요. 스터디룸을 다시 시작한 뒤 바꿀 수 있어요',
};

const failureMessage = (code: string | undefined, action: Action) =>
  code === 'STUDY_ROOM_CAPACITY_EXCEEDED'
    ? '정원이 꽉 차서 수업을 다시 시작할 수 없어요'
    : (FINAL_FAILURE[code ?? ''] ?? DEFAULT_FAILURE[action]);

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
                      failureMessage(
                        getApiError(error)?.code,
                        isTerminated ? 'resume' : 'terminate'
                      )
                    ),
                }
              )
            }
          >
            {isTerminated ? '수업 다시 시작하기' : '수업 종료하기'}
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
            {
              onSuccess: () => setConfirmOpen(false),
              onError: (error) => {
                const code = getApiError(error)?.code;
                if (code && code in FINAL_FAILURE) setConfirmOpen(false);
                showBottomToast(failureMessage(code, 'remove'));
              },
            }
          )
        }
      />
    </>
  );
}
