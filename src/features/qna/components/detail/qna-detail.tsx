'use client';

import { Key } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { ColumnLayout } from '@/layout/column-layout';
import { MiniSpinner } from '@/shared/components/loading';
import { useRole } from '@/shared/hooks/use-role';
import { cn } from '@/shared/lib/utils';

import {
  useQnADetailQuery,
  useQnAParentDetailQuery,
} from '../../services/query';
import QuestionAnswer from '../sidebar/question-answer';
import QuestionContent from '../sidebar/question-content';
import QnAMessageFormProvider from '../write/qna-message-provider';
import WriteArea from '../write/qna-message-write-area';

type Props = {
  studyRoomId: number;
  contextId: number;
  studentId?: number;
};

const statusMessage = {
  PENDING: '피드백 대기중',
  COMPLETED: '피드백 완료',
};

export function QuestionDetail({ studyRoomId, contextId, studentId }: Props) {
  const { role, isLoading: isRoleLoading } = useRole();
  const isParent = role === 'ROLE_PARENT';
  const hasValidParentStudentId =
    studentId !== undefined && Number.isInteger(studentId) && studentId > 0;

  const {
    data: commonQnaDetail,
    isPending: isCommonQnaPending,
    isError: isCommonQnaError,
  } = useQnADetailQuery(role, {
    studyRoomId,
    contextId,
  });
  const {
    data: parentQnaDetail,
    isPending: isParentQnaPending,
    isError: isParentQnaError,
  } = useQnAParentDetailQuery({
    studentId: studentId ?? 0,
    studyRoomId,
    contextId,
    enabled: !isRoleLoading && isParent && hasValidParentStudentId,
  });

  const qnaDetail = isParent ? parentQnaDetail : commonQnaDetail;
  const isPending =
    isRoleLoading || (isParent ? isParentQnaPending : isCommonQnaPending);
  const isError = isParent ? isParentQnaError : isCommonQnaError;

  const qnaVisibility = (visibility: string) => {
    if (visibility === 'STUDENT_ONLY') return '보호자 비공개';
    else if (visibility === 'STUDENT_AND_PARENT') return '보호자 공개';
    else return '-';
  };

  // 학생의 질문의 유무 체크
  const hasStudentQnA =
    qnaDetail?.messages.some((m) => m.authorType === 'ROLE_STUDENT') ?? false;

  // 질문/답변 작성 여부
  const canWrite =
    role === 'ROLE_STUDENT' || (role === 'ROLE_TEACHER' && hasStudentQnA);

  if (isParent && !hasValidParentStudentId) {
    return (
      <p className="flex flex-col items-center">
        학생 정보를 확인할 수 없어 질문을 불러오지 못했습니다.
      </p>
    );
  }

  if (isPending) return <MiniSpinner />;

  // 다시 읽기가 실패해도 앞서 받은 질문이 있으면 그대로 둔다(쓰던 답글 보존).
  if (isError && !qnaDetail) {
    return (
      <p className="flex flex-col items-center">
        질문을 불러오는 중 오류가 발생했습니다.
      </p>
    );
  }

  return (
    <>
      <ColumnLayout.Left className="rounded-card bg-white">
        <div className="border-line-line1 flex flex-col gap-5 rounded-xl border bg-white p-10">
          <span
            className={cn(
              'font-body1-normal',
              qnaDetail?.status === 'PENDING'
                ? 'text-orange-scale-orange-50'
                : 'text-gray-scale-gray-60'
            )}
          >
            {qnaDetail &&
              statusMessage[qnaDetail?.status as keyof typeof statusMessage]}
          </span>
          <h3 className="font-headline1-heading">{qnaDetail?.title}</h3>
          <hr className="text-gray-scale-gray-10" />
          <div className="font-label-normal flex cursor-default flex-col gap-2">
            <div className="bg-gray-scale-gray-1 text-gray-scale-gray-70 flex w-fit items-center gap-1 rounded-sm px-2 py-1">
              <Image
                src="/homework/link.svg"
                width={14}
                height={14}
                alt="study-notes"
                className="h-3.5 w-3.5"
              />
              <span>연결 수업노트</span>
            </div>
            <div>
              {qnaDetail?.relatedTeachingNote ? (
                <Link
                  href={`/study-rooms/${studyRoomId}/note/${qnaDetail.relatedTeachingNote.id}${
                    isParent && studentId ? `?studentId=${studentId}` : ''
                  }`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-orange-scale-orange-50"
                >
                  {qnaDetail.relatedTeachingNote.title}
                </Link>
              ) : (
                <span className="text-gray-scale-gray-40">
                  연결된 수업노트가 없습니다.
                </span>
              )}
            </div>
          </div>
          <hr className="text-gray-scale-gray-10" />
          <div className="font-label-normal flex cursor-default flex-col gap-2">
            <div className="bg-gray-scale-gray-1 text-gray-scale-gray-70 flex w-fit items-center gap-1 rounded-sm px-2 py-1">
              <Image
                src="/qna/lock.svg"
                width={14}
                height={14}
                alt="study-notes"
                className="h-3.5 w-3.5"
              />
              <span>공개범위</span>
            </div>
            <span>{qnaVisibility(qnaDetail?.visibility ?? '-')}</span>
          </div>
        </div>
      </ColumnLayout.Left>
      <ColumnLayout.Right className="desktop:min-w-185 rounded-card flex h-100 w-full flex-col gap-3">
        {qnaDetail?.messages.map(
          (msg: {
            authorType: string;
            id: Key | null | undefined;
            content: string;
            resolvedContent?: { content: string };
            regDate: string;
            authorName: string;
            authorProfileImageUrl: string | null;
          }) => {
            if (msg.authorType === 'ROLE_TEACHER')
              return (
                <QuestionAnswer
                  key={msg.id}
                  id={Number(msg.id)}
                  content={msg.resolvedContent?.content || msg.content}
                  rawContent={msg.content}
                  regDate={msg.regDate}
                  studyRoomId={studyRoomId}
                  contextId={contextId}
                  qnaDetail={qnaDetail}
                />
              );
            else if (msg.authorType === 'ROLE_STUDENT')
              return (
                <QuestionContent
                  key={msg.id}
                  id={Number(msg.id)}
                  content={msg.resolvedContent?.content || msg.content}
                  rawContent={msg.content}
                  authorName={msg.authorName}
                  authorProfileImageUrl={msg.authorProfileImageUrl}
                  regDate={msg.regDate}
                  studyRoomId={studyRoomId}
                  contextId={contextId}
                  qnaDetail={qnaDetail}
                />
              );
          }
        )}
        {canWrite && (
          <QnAMessageFormProvider key={contextId}>
            <WriteArea
              studyRoomId={studyRoomId}
              contextId={contextId}
            />
          </QnAMessageFormProvider>
        )}
      </ColumnLayout.Right>
    </>
  );
}
