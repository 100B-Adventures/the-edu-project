'use client';

import { useState } from 'react';

import { Skeleton } from '@/shared/components/loading';
import { Button, Input, showBottomToast } from '@/shared/components/ui';
import { CalendarCheck } from 'lucide-react';

import { useSaveMemoMutation } from '../hooks/use-lesson';
import { localizeLessonText } from '../model/lesson-text';
import { LessonSideBox } from './lesson-side-box';

type LessonMemoInfo = {
  weekly?: string | null;
  teacherNote?: string | null;
  myMemo?: string | null;
};

/**
 * 매주 일정·메모(시안 t-lesson.html `.memo2`): 저장된 글은 글 카드로 보이고,
 * '고치기'(적은 메모가 없으면 '적기')를 눌러야 입력칸이 열린다.
 */
export const LessonMemoCard = ({
  studyRoomId,
  info,
  loading,
  failed,
}: {
  studyRoomId: number;
  info?: LessonMemoInfo | null;
  loading: boolean;
  failed: boolean;
}) => {
  const memoMutation = useSaveMemoMutation(studyRoomId);
  /** 열려 있을 때만 글자를 담는다. null 이면 글 카드. */
  const [draft, setDraft] = useState<string | null>(null);
  const weekly = info?.weekly ? localizeLessonText(info.weekly) : null;
  const teacherNote = info?.teacherNote || null;
  const myMemo = info?.myMemo || null;
  const empty = !weekly && !teacherNote && !myMemo;

  const save = async (value: string) => {
    try {
      await memoMutation.mutateAsync(value);
      setDraft(null);
      showBottomToast('메모를 저장했어요.');
    } catch {
      showBottomToast('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return (
    <LessonSideBox
      title="매주 일정·메모"
      testId="lesson-memo"
      tone="memo"
      icon={
        <CalendarCheck
          aria-hidden
          className="size-5 shrink-0"
        />
      }
    >
      {loading ? (
        <Skeleton.Block className="h-16 w-full" />
      ) : failed && !info ? (
        <p className="font-body2-normal text-gray-9">
          일정·메모를 불러오지 못했어요.
        </p>
      ) : (
        <>
          {empty ? (
            <p className="font-body2-normal text-gray-9">
              아직 적힌 일정·메모가 없어요.
            </p>
          ) : (
            <ul
              data-testid="lesson-memo-text"
              className="lesson-memo-lines text-text-main"
            >
              {weekly && <li>{weekly}</li>}
              {teacherNote && (
                <li className="whitespace-pre-wrap">{teacherNote}</li>
              )}
              {myMemo && (
                <li className="lesson-memo-mine">
                  <b>내 메모</b> {myMemo}
                </li>
              )}
            </ul>
          )}
          {draft === null ? (
            <Button
              variant="outlined"
              size="small"
              className="self-start"
              data-testid="lesson-memo-edit"
              onClick={() => setDraft(myMemo ?? '')}
            >
              {myMemo ? '고치기' : '적기'}
            </Button>
          ) : (
            <>
              <Input
                aria-label="메모 입력"
                value={draft}
                maxLength={500}
                autoFocus
                onChange={(event) => setDraft(event.target.value)}
              />
              <div className="gap-content-gap flex">
                <Button
                  className="flex-1"
                  isLoading={memoMutation.isPending}
                  onClick={() => void save(draft)}
                  data-testid="lesson-memo-save"
                >
                  저장
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => setDraft(null)}
                >
                  닫기
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </LessonSideBox>
  );
};
