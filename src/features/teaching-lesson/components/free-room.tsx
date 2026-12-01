'use client';

import { useState } from 'react';

import Link from 'next/link';

import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { Button, showBottomToast } from '@/shared/components/ui';
import { Textarea } from '@/shared/components/ui/textarea';
import { PUBLIC } from '@/shared/constants';
import { getApiError } from '@/shared/lib';
import { useMemberStore } from '@/store';

import {
  useLessonInfoQuery,
  useWeeklyQuestionMutation,
} from '../hooks/use-lesson';

const LEVEL_TEST_HREF = '/level';
const TITLE_MAX = 40;

/**
 * 무료 학생 스터디룸(시안 t-lesson.html:197-205 freeRoom, FDD LS9 · 대조표 #12).
 * 무료 학생에게는 방이 없어 /dashboard/student/room 에 선다. 방 주인은 오독공 선생님이다.
 * "선생님이 보낸 것" 은 선생님 편지(NB-01)가 생기기 전까지 받은 것이 없는 상태로 보이고, 레벨 테스트로 이어진다.
 * 질문은 대표 방이 있을 때만 보낼 수 있고, 없으면 이유를 글로 밝힌다(눌러도 무반응인 버튼을 두지 않는다).
 */
export const FreeRoom = () => {
  const track = useShellTrackQuery(true);
  const studyRoomId = track.data?.primaryStudyRoomId ?? null;
  const weekly = useWeeklyQuestionMutation(studyRoomId ?? 0);
  const memberName = useMemberStore((state) => state.member?.name);
  const [question, setQuestion] = useState('');

  const send = async () => {
    const content = question.trim();
    if (studyRoomId === null) return;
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
          {memberName ? `${memberName}의 스터디룸` : '내 스터디룸'}
        </h1>
        <p className="font-body2-normal text-gray-9">조성진 선생님 · 오독공</p>
      </header>
      <div className="gap-section-gap grid lg:grid-cols-2">
        <section
          className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
          data-testid="free-room-sent"
        >
          <h2 className="font-headline2-heading text-text-main">
            선생님이 보낸 것
          </h2>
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
            disabled={!question.trim() || studyRoomId === null}
            isLoading={weekly.isPending}
            onClick={() => void send()}
            data-testid="free-room-send"
          >
            보내기
          </Button>
          {studyRoomId === null && (
            <p
              className="font-caption-normal text-gray-9"
              data-testid="free-room-ask-note"
            >
              질문은 선생님과 방이 이어진 뒤에 보낼 수 있어요. 먼저 레벨
              테스트를 받아 주세요.
            </p>
          )}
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
