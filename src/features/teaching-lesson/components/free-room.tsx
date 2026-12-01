'use client';

import { useState } from 'react';

import Link from 'next/link';

import { useOfficeSummaryQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { useGetStudentNotesList } from '@/features/study-notes/hooks';
import { Skeleton } from '@/shared/components/loading';
import { Button, showBottomToast } from '@/shared/components/ui';
import { Textarea } from '@/shared/components/ui/textarea';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import { getApiError } from '@/shared/lib';

import {
  useLessonInfoQuery,
  useWeeklyQuestionMutation,
} from '../hooks/use-lesson';

type FreeRoomProps = { studyRoomId: number };

const LEVEL_TEST_HREF = '/level';
const LIST_PAGEABLE = { page: 0, size: 5, sortKey: 'LATEST_EDITED' } as const;
const TITLE_MAX = 40;

/**
 * 무료 학생 스터디룸(시안 t-lesson.html:197-205 freeRoom, 대조표 #12).
 * 방 주인은 오독공 선생님이고, 학생은 선생님이 보낸 것을 받고 한 주에 한 번 묻는다. 58일 프로그램 안내가 아래에 붙는다.
 * "선생님이 보낸 것" 은 지금 읽을 수 있는 자료(수업노트·선생님 한마디)만 보이고, 없으면 시안의 빈 문구 + 레벨 테스트 버튼이다.
 */
export const FreeRoom = ({ studyRoomId }: FreeRoomProps) => {
  const summary = useOfficeSummaryQuery(studyRoomId);
  const info = useLessonInfoQuery(studyRoomId);
  const notes = useGetStudentNotesList({
    studyRoomId,
    pageable: LIST_PAGEABLE,
  });
  const weekly = useWeeklyQuestionMutation(studyRoomId);
  const [question, setQuestion] = useState('');

  const noteRows = (notes.data?.content ?? []) as Array<{
    id: number;
    title: string;
    taughtAt: string;
  }>;
  const teacherNote = info.data?.teacherNote;
  const hasSent = noteRows.length > 0 || !!teacherNote;
  const loading = notes.isPending || info.isPending;

  const send = async () => {
    const content = question.trim();
    try {
      await weekly.mutateAsync({
        title: content.slice(0, TITLE_MAX),
        content,
      });
      setQuestion('');
      showBottomToast('보냈어요. 선생님이 한 주 안에 답해요');
    } catch (error) {
      const code = getApiError(error)?.code ?? '';
      showBottomToast(
        code === 'WEEKLY_QUESTION_LIMIT'
          ? '이번 주 질문은 이미 보냈어요.'
          : '질문을 보내지 못했어요. 다시 시도해 주세요.'
      );
    }
  };

  return (
    <div
      className="gap-section-gap flex flex-col"
      data-testid="free-room"
    >
      <header className="gap-content-gap flex flex-col">
        <span className="font-label-heading text-orange-10">
          무료 스터디룸 · 오독공 선생님이 같이 봐요
        </span>
        <h1 className="font-headline1-heading text-text-main">
          {summary.data?.roomName ?? '내 스터디룸'}
        </h1>
        {summary.data?.teacherName && (
          <p className="font-body2-normal text-gray-9">
            {summary.data.teacherName} 선생님 · 오독공
          </p>
        )}
      </header>
      <div className="gap-section-gap grid lg:grid-cols-2">
        <section
          className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
          data-testid="free-room-sent"
        >
          <h2 className="font-headline2-heading text-text-main">
            선생님이 보낸 것
          </h2>
          {loading ? (
            <Skeleton.Block className="h-24 w-full" />
          ) : hasSent ? (
            <ul className="gap-content-gap flex flex-col">
              {teacherNote && (
                <li className="font-body2-normal text-text-main whitespace-pre-wrap">
                  {teacherNote}
                </li>
              )}
              {noteRows.map((note) => (
                <li key={note.id}>
                  <Link
                    href={PRIVATE.NOTE.DETAIL(studyRoomId, note.id)}
                    className="font-body2-heading text-text-main block"
                  >
                    {note.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p
                className="font-body2-normal text-gray-9"
                data-testid="free-room-empty"
              >
                아직 받은 것이 없어요. 레벨 테스트를 받으면 결과가 여기에 와요.
              </p>
              <Button
                asChild
                size="small"
              >
                <Link href={LEVEL_TEST_HREF}>58일 레벨 테스트 받기</Link>
              </Button>
            </>
          )}
        </section>
        <section
          className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
          data-testid="free-room-ask"
        >
          <h2 className="font-headline2-heading text-text-main">
            선생님에게 묻기
            <small className="font-caption-normal text-gray-9 ml-2">
              한 주에 한 번 답해요
            </small>
          </h2>
          <Textarea
            aria-label="질문"
            placeholder="막힌 단원이나 공부 방법을 적어 주세요"
            value={question}
            maxLength={2000}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <Button
            size="small"
            disabled={!question.trim()}
            isLoading={weekly.isPending}
            onClick={() => void send()}
            data-testid="free-room-send"
          >
            보내기
          </Button>
          <div className="border-line-line1 gap-content-gap flex flex-col border-t pt-3">
            <b className="font-body2-heading text-text-main">58일 프로그램은</b>
            <span className="font-body2-normal text-gray-9">
              매일 노트를 선생님이 보고 핀을 꽂아요
            </span>
            <Link
              href={PUBLIC.COURSE.LIST}
              className="font-body2-heading text-orange-10"
            >
              58일 프로그램 보기
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};
