'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';

import {
  getCommentProfileImageSrc,
  getCommentRoleLabel,
} from '@/entities/study-note-comment';
import { useProfileImage } from '@/features/profile-image/hooks/use-profile-image';
import {
  TextEditor,
  getEditorTextLength,
  hasMeaningfulEditorContent,
  prepareContentForSave,
} from '@/shared/components/editor';
import { Button } from '@/shared/components/ui';
import { getProfileImageSrc } from '@/shared/constants';
import { PRIVATE } from '@/shared/constants/route';
import { useRole } from '@/shared/hooks';
import {
  classifyStudyNoteCommentError,
  handleApiError,
} from '@/shared/lib/errors';
import { ShowErrorToast } from '@/shared/lib/toast';
import { useMemberStore } from '@/store';
import type { JSONContent } from '@tiptap/react';

import { useCreateComment } from '../hooks/use-comment';
import { CommentCardHeader } from './comment-card-header';

interface CommentComposerProps {
  value: JSONContent;
  studyRoomId: number;
  teachingNoteId: number;
  parentCommentId: number | null;
  onChange: (value: JSONContent) => void;
  onSubmitted: () => void;
  onCancel?: () => void;
  showReplyArrow?: boolean;
  submitLabel: string;
}

export const CommentComposer = ({
  value,
  studyRoomId,
  teachingNoteId,
  parentCommentId,
  onChange,
  onSubmitted,
  onCancel,
  showReplyArrow = false,
  submitLabel,
}: CommentComposerProps) => {
  const { role } = useRole();
  const { member } = useMemberStore();
  const { data: profileImageData } = useProfileImage({
    enabled: !!member,
  });
  const { mutate, isPending } = useCreateComment();
  const router = useRouter();

  const isSubmitDisabled = !hasMeaningfulEditorContent(value) || isPending;
  const fallbackProfileImageSrc = getCommentProfileImageSrc(role);
  const profileImageSrc = getProfileImageSrc(
    profileImageData?.imageUrl,
    fallbackProfileImageSrc
  );
  const roleLabel = getCommentRoleLabel(role);
  const authorName = member?.name ?? roleLabel;

  const onSubmit = () => {
    if (getEditorTextLength(value) > 3000) {
      ShowErrorToast('API_ERROR', '3000자 이상은 입력하실 수 없습니다.');
      return;
    }

    const { contentString, mediaIds } = prepareContentForSave(value);

    mutate(
      {
        teachingNoteId,
        data: {
          parentCommentId,
          content: contentString,
          mediaIds,
        },
      },
      {
        onSuccess: () => {
          onSubmitted();
        },
        onError: (error) => {
          handleApiError(error, classifyStudyNoteCommentError, {
            onAuth: () => {
              setTimeout(() => {
                router.replace('/login');
              }, 1500);
            },
            onContext: () => {
              setTimeout(() => {
                router.replace(PRIVATE.NOTE.LIST(studyRoomId));
              }, 1500);
            },
            onUnknown: () => {},
          });
        },
      }
    );
  };

  const composer = (
    <div className="border-gray-3 min-h-38.5 w-full rounded-sm border bg-white p-6">
      <div className="flex justify-between gap-4">
        <CommentCardHeader
          profileImageSrc={profileImageSrc}
          roleLabel={roleLabel}
          authorName={authorName}
        />
        <div className="flex shrink-0 items-center gap-2">
          {onCancel ? (
            <Button
              variant="outlined"
              onClick={onCancel}
              className="font-label-normal disabled:font-label-normal h-8.75 shrink-0 px-6 py-2"
            >
              취소
            </Button>
          ) : null}
          <Button
            className="font-label-normal disabled:font-label-normal h-8.75 shrink-0 px-6 py-2"
            disabled={isSubmitDisabled}
            onClick={onSubmit}
          >
            {isPending ? '등록 중...' : `${submitLabel} 남기기`}
          </Button>
        </div>
      </div>

      <div className="mt-3">
        <TextEditor
          value={value}
          onChange={onChange}
          placeholder={`${submitLabel} 내용을 입력해 주세요.`}
          minHeight="120px"
          maxHeight="240px"
        />
      </div>
    </div>
  );

  if (!showReplyArrow) {
    return <section>{composer}</section>;
  }

  return (
    <section>
      <div className="flex items-start gap-3">
        <Image
          src="/studynotes/teacher_answer.png"
          alt="reply-arrow"
          width={32}
          height={32}
          className="mt-4 shrink-0"
        />
        {composer}
      </div>
    </section>
  );
};
