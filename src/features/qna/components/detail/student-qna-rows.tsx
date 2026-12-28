'use client';

import { type ReactNode } from 'react';

import Link from 'next/link';

import { ScreenState } from '@/shared/components/screen-state';
import { extractText } from '@/shared/lib';
import { withTeacherTitle } from '@/shared/lib/teacher-title';
import { getRelativeTimeString } from '@/shared/lib/utils';

import { useQnADetailQuery, useQnAsQuery } from '../../services/query';
import type { QnAListItem } from '../../types';

const SHOWN = 3;
const PAGE_SIZE = 20;

/** 서버의 read 는 "한 번이라도 열었는가"다. 답이 달렸는데 연 적이 없는 질문만 새 답으로 본다. */
export const isNewAnswer = (question: QnAListItem) =>
  question.status === 'COMPLETED' && question.read === false;

/** 이미 읽은 답만 내용을 가져온다. 상세 조회는 서버에서 읽음 처리를 하므로 새 답에는 부르지 않는다. */
const AnswerLine = ({
  studyRoomId,
  questionId,
}: {
  studyRoomId: number;
  questionId: number;
}) => {
  const detail = useQnADetailQuery('ROLE_STUDENT', {
    studyRoomId,
    contextId: questionId,
  });
  const answer = (detail.data?.messages ?? [])
    .filter((message) => message.authorType === 'ROLE_TEACHER')
    .at(-1);
  return answer ? (
    <>
      {withTeacherTitle(answer.authorName)}: {extractText(answer.content)}
    </>
  ) : (
    <>답 남김</>
  );
};

/** 시안 day-room.html `.question`: 제목 · 답 두 줄 · 작성자와 시각. */
const QnaRow = ({
  studyRoomId,
  question,
}: {
  studyRoomId: number;
  question: QnAListItem;
}) => (
  <li
    data-testid="qna-row"
    className="border-line-line1 border-t first:border-t-0"
  >
    <Link
      href={`/study-rooms/${studyRoomId}/qna/${question.id}`}
      prefetch={false}
      className="min-h-touch-min flex flex-col gap-1 py-2"
    >
      <span className="gap-inline-gap flex items-center">
        <b className="font-body2-heading text-text-main truncate">
          {question.title}
        </b>
        {isNewAnswer(question) && (
          <span
            data-testid="qna-row-new"
            className="font-caption-heading border-orange-3 text-orange-11 bg-orange-1 rounded-pill shrink-0 border px-2"
          >
            새 답
          </span>
        )}
      </span>
      <span
        data-testid="qna-row-answer"
        className="font-label-normal text-gray-10 line-clamp-2"
      >
        {question.status !== 'COMPLETED' ? (
          '답을 기다리는 중'
        ) : isNewAnswer(question) ? (
          '선생님 답이 왔어요'
        ) : (
          <AnswerLine
            studyRoomId={studyRoomId}
            questionId={question.id}
          />
        )}
      </span>
      <small className="font-caption-normal text-gray-9">
        {question.authorName} · {getRelativeTimeString(question.regDate)}
      </small>
    </Link>
  </li>
);

/** 학생 교무실 질문 칸: 새 답을 먼저, 3건만. 나머지는 '전체 보기'(질문 쪽)에서 본다. */
export const StudentQnaRows = ({
  studyRoomId,
  empty,
}: {
  studyRoomId: number;
  empty?: ReactNode;
}) => {
  const query = useQnAsQuery('ROLE_STUDENT', {
    studyRoomId,
    pageable: { page: 0, size: PAGE_SIZE, sort: [] },
    sort: 'LATEST',
  });
  const items = query.data?.content ?? [];
  const shown = [
    ...items.filter(isNewAnswer),
    ...items.filter((question) => !isNewAnswer(question)),
  ].slice(0, SHOWN);
  return (
    <ScreenState
      status={query.isError ? 'error' : query.isPending ? 'loading' : 'ready'}
      error={{ onRetry: () => query.refetch() }}
    >
      {shown.length === 0 ? (
        <p
          className="font-body1-normal text-gray-9"
          data-testid="qna-empty"
        >
          {empty ?? '아직 올라온 질문이 없어요'}
        </p>
      ) : (
        <ul
          className="flex flex-col"
          aria-label="질문 목록"
        >
          {shown.map((question) => (
            <QnaRow
              key={question.id}
              studyRoomId={studyRoomId}
              question={question}
            />
          ))}
        </ul>
      )}
    </ScreenState>
  );
};
