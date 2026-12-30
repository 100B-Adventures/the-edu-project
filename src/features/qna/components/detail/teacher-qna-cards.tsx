'use client';

import { type ReactNode, useState } from 'react';

import Link from 'next/link';

import { TextViewer, parseEditorContent } from '@/shared/components/editor';
import { ScreenState } from '@/shared/components/screen-state';
import { showBottomToast } from '@/shared/components/ui';
import { Button } from '@/shared/components/ui/button';
import { Pagination } from '@/shared/components/ui/pagination';
import { cn, extractText } from '@/shared/lib';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { getRelativeTimeString } from '@/shared/lib/utils';
import { useQueryClient } from '@tanstack/react-query';

import {
  useQnADetailQuery,
  useQnAsQuery,
  useWriteQnAMessageMutation,
} from '../../services/query';
import type { QnAListItem } from '../../types';

const PAGE_SIZE = 20;
const ANSWER_MAX = 1000;

/** 시안 t-room.html:107 질문 카드(.qa): 머리(학생 이름) · 질문 내용·사진 · 답(있으면) 또는 선생님 '답 쓰기'. */
const QnaCard = ({
  studyRoomId,
  question,
  role,
}: {
  studyRoomId: number;
  question: QnAListItem;
  role: 'ROLE_TEACHER' | 'ROLE_STUDENT';
}) => {
  const queryClient = useQueryClient();
  const [writing, setWriting] = useState(false);
  const [body, setBody] = useState('');
  const done = question.status === 'COMPLETED';
  const isTeacher = role === 'ROLE_TEACHER';
  const detail = useQnADetailQuery(role, {
    studyRoomId,
    contextId: question.id,
  });
  const write = useWriteQnAMessageMutation(role);
  const answers = (detail.data?.messages ?? []).filter(
    (message) => message.authorType === 'ROLE_TEACHER'
  );
  const questions = (detail.data?.messages ?? []).filter(
    (message) => message.authorType === 'ROLE_STUDENT'
  );
  const lastAnswer = answers[answers.length - 1];
  const firstQuestion = questions[0];
  const questionContent = firstQuestion?.resolvedContent?.content;
  const trimmed = body.trim();

  const submit = () =>
    write.mutate(
      { studyRoomId, contextId: question.id, content: trimmed },
      {
        onSuccess: () => {
          setBody('');
          setWriting(false);
          queryClient.invalidateQueries({ queryKey: ['qnaList'] });
          showBottomToast('답을 남겼어요');
        },
        onError: () =>
          showBottomToast('답을 저장하지 못했어요. 잠시 뒤에 다시 해 주세요'),
      }
    );

  return (
    <li
      data-testid="qna-card"
      className="border-line-line1 rounded-card gap-content-gap p-card-pad flex flex-col border bg-white"
    >
      <div className="gap-inline-gap font-body1-heading flex items-center">
        <span>{question.authorName}</span>
        <small className="font-caption-normal text-gray-9">
          {getRelativeTimeString(question.regDate)}
        </small>
        <span
          className={cn(
            'font-caption-heading rounded-pill ml-auto border px-2',
            done
              ? 'border-line-line1 text-gray-9 bg-gray-1'
              : 'border-orange-3 text-orange-11 bg-orange-1'
          )}
        >
          {done ? '답 남김' : '답 기다림'}
        </span>
      </div>
      <Link
        href={`/study-rooms/${studyRoomId}/qna/${question.id}`}
        prefetch={false}
        className="font-body1-normal text-text-main min-h-touch-min flex items-center"
      >
        {question.title}
      </Link>
      {questionContent && (
        <div
          className="bg-system-background rounded-card p-content-gap"
          data-testid="qna-question-content"
        >
          <TextViewer value={parseEditorContent(questionContent)} />
        </div>
      )}
      {lastAnswer && (
        <div className="bg-system-background rounded-card font-body2-heading p-content-gap">
          <b>{withTeacherTitle(lastAnswer.authorName)}</b>{' '}
          {extractText(lastAnswer.content)}
        </div>
      )}
      {!done && !isTeacher && (
        <small
          className="font-caption-heading text-gray-9"
          data-testid="qna-waiting"
        >
          답 기다리는 중
        </small>
      )}
      {!done && isTeacher && !writing && (
        <Button
          size="small"
          className="self-start"
          onClick={() => setWriting(true)}
        >
          답 쓰기
        </Button>
      )}
      {!done && isTeacher && writing && (
        <div className="gap-content-gap flex flex-col">
          <textarea
            aria-label="답변 내용"
            value={body}
            maxLength={ANSWER_MAX}
            onChange={(event) => setBody(event.target.value)}
            placeholder="학생에게 남길 답을 써 주세요"
            className="border-line-line1 rounded-card font-body1-normal min-h-24 w-full border p-3"
          />
          <div className="gap-inline-gap flex">
            <Button
              size="small"
              disabled={!trimmed || write.isPending}
              onClick={submit}
            >
              답 저장
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                setWriting(false);
                setBody('');
              }}
            >
              취소
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};

const QnaCards = ({
  studyRoomId,
  role,
  empty,
}: {
  studyRoomId: number;
  role: 'ROLE_TEACHER' | 'ROLE_STUDENT';
  /** 질문 0건일 때 보일 문구. 없으면 "아직 올라온 질문이 없어요". */
  empty?: ReactNode;
}) => {
  const [page, setPage] = useState(1);
  const query = useQnAsQuery(role, {
    studyRoomId,
    pageable: { page: page - 1, size: PAGE_SIZE, sort: [] },
    sort: 'LATEST',
  });
  const items = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 1;
  return (
    <ScreenState
      status={query.isError ? 'error' : query.isPending ? 'loading' : 'ready'}
      error={{ onRetry: () => query.refetch() }}
    >
      {items.length === 0 ? (
        <p
          className="font-body1-normal text-gray-9"
          data-testid="qna-empty"
        >
          {empty ?? '아직 올라온 질문이 없어요'}
        </p>
      ) : (
        <ul
          className="gap-block-gap flex flex-col"
          aria-label="질문 목록"
        >
          {items.map((question) => (
            <QnaCard
              key={question.id}
              studyRoomId={studyRoomId}
              question={question}
              role={role}
            />
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <div className="mt-block-gap flex justify-center">
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}
    </ScreenState>
  );
};

export const TeacherQnaCards = ({ studyRoomId }: { studyRoomId: number }) => (
  <QnaCards
    studyRoomId={studyRoomId}
    role="ROLE_TEACHER"
  />
);

/** 학생 질문 탭: 선생님 카드와 같은 모양에서 답 쓰기 대신 "답 기다리는 중". 새 질문은 떠 있는 "질문 올리기"가 연다. */
export const StudentQnaCards = ({
  studyRoomId,
  empty,
}: {
  studyRoomId: number;
  empty?: ReactNode;
}) => (
  <QnaCards
    studyRoomId={studyRoomId}
    role="ROLE_STUDENT"
    empty={empty}
  />
);
