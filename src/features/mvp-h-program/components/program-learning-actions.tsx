'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { PRIVATE, PUBLIC } from '@/shared/constants';
import axios from 'axios';

import {
  type ProgramDayLearningContext,
  type ProgramDayLearningTarget,
  programDayLearningRepository,
} from '../api/program-day-learning.repository';

export type ProgramAssignmentLink = {
  assignmentKey: string;
  type: 'LESSON' | 'CHALLENGE' | 'NOTE';
  challengeId: number | null;
  lessonId: number | null;
};

type ProgramLearningActionsProps = {
  dayNo: number;
  videoUnlocked: boolean;
  assignments: ProgramAssignmentLink[];
  /** 영상 재생 주소가 정해지면 위(자료 창)에 알린다. 없으면 null. */
  onVideoUrl?: (url: string | null) => void;
};

type ProgramLearningActionsViewProps = Pick<
  ProgramLearningActionsProps,
  'videoUnlocked' | 'assignments'
> & {
  context: ProgramDayLearningContext | null;
  target: ProgramDayLearningTarget | null;
  loading: boolean;
  failed: boolean;
  accessDenied: boolean;
  onRetry?: () => void;
};

export const ProgramLearningActionsView = ({
  videoUnlocked,
  assignments,
  context,
  target,
  loading,
  failed,
  accessDenied,
  onRetry,
}: ProgramLearningActionsViewProps) => {
  const challengeIds = assignments.flatMap((assignment) =>
    assignment.type === 'CHALLENGE' && assignment.challengeId != null
      ? [assignment.challengeId]
      : []
  );

  // 불러왔는데 연결된 차시가 없는 날(영상 0개)은 실패가 아니다.
  const noVideo =
    videoUnlocked && !!target && !(target.lessonId && target.lessonTitle);

  return (
    <div className="flex flex-col gap-2">
      {target?.lessonTitle && (
        <p className="font-body2-heading text-text-main">
          오늘 학습 대상 · {target.lessonTitle}
        </p>
      )}
      {videoUnlocked && context && target?.lessonId && target.lessonTitle ? (
        <Button
          asChild
          variant="secondary"
        >
          <Link
            href={`${PRIVATE.COURSE.LEARN(context.courseId)}?lesson=${target.lessonId}`}
          >
            영상 이어 보기
          </Link>
        </Button>
      ) : (
        <Button
          disabled={
            !videoUnlocked || loading || failed || accessDenied || noVideo
          }
          variant="secondary"
        >
          {loading ? '영상 연결 중' : '영상 이어 보기'}
        </Button>
      )}
      {context && !accessDenied && (
        <Button
          asChild
          variant="outlined"
        >
          <Link href={`/study-rooms/${context.studyRoomId}/homework`}>
            과제 제출·피드백 확인
          </Link>
        </Button>
      )}
      {challengeIds.map((challengeId) => (
        <Button
          key={challengeId}
          asChild
          variant="outlined"
        >
          <Link href={PUBLIC.OPEN_CHALLENGE.DETAIL(challengeId)}>
            오늘 문제 풀기
          </Link>
        </Button>
      ))}
      {noVideo && (
        <p className="font-caption-normal text-gray-9">
          이 날은 준비된 영상이 아직 없어요.
        </p>
      )}
      {failed && (
        <div className="flex flex-col gap-2">
          <p
            role="alert"
            className="font-caption-normal text-system-warning"
          >
            영상 연결을 불러오지 못했어요. 풀이 기록은 저장되어 있어요.
          </p>
          {onRetry && (
            <Button
              type="button"
              variant="secondary"
              onClick={onRetry}
            >
              영상 다시 연결
            </Button>
          )}
        </div>
      )}
      {accessDenied && (
        <p
          role="alert"
          className="font-caption-normal text-system-warning"
        >
          스터디룸 접근 권한이 없어요.
        </p>
      )}
    </div>
  );
};

export const ProgramLearningActions = ({
  dayNo,
  videoUnlocked,
  assignments,
  onVideoUrl,
}: ProgramLearningActionsProps) => {
  const [resolvedContext, setResolvedContext] = useState<{
    dayNo: number;
    value: ProgramDayLearningContext;
  } | null>(null);
  const [resolvedTarget, setResolvedTarget] = useState<{
    dayNo: number;
    value: ProgramDayLearningTarget;
  } | null>(null);
  const [failedDay, setFailedDay] = useState<number | null>(null);
  const [accessDeniedDay, setAccessDeniedDay] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    onVideoUrl?.(
      resolvedTarget?.dayNo === dayNo
        ? (resolvedTarget.value.videoUrl ?? null)
        : null
    );
  }, [dayNo, resolvedTarget, onVideoUrl]);

  useEffect(() => {
    if (!videoUnlocked) {
      setResolvedContext(null);
      setResolvedTarget(null);
      setFailedDay(null);
      setAccessDeniedDay(null);
      return;
    }
    let active = true;
    let authorizedContext: ProgramDayLearningContext | null = null;
    setFailedDay(null);
    setAccessDeniedDay(null);
    void programDayLearningRepository
      .getLearningContext(dayNo)
      .then((context) => {
        if (!active) return null;
        authorizedContext = context;
        return programDayLearningRepository.getLearningTarget(dayNo);
      })
      .then((result) => {
        if (active && result) {
          if (authorizedContext) {
            setResolvedContext({ dayNo, value: authorizedContext });
          }
          setResolvedTarget({ dayNo, value: result });
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (axios.isAxiosError(error) && error.response?.status === 403) {
          setResolvedContext(null);
          setResolvedTarget(null);
          setFailedDay(null);
          setAccessDeniedDay(dayNo);
          return;
        }
        if (authorizedContext) {
          setResolvedContext({ dayNo, value: authorizedContext });
        }
        setFailedDay(dayNo);
      });
    return () => {
      active = false;
    };
  }, [dayNo, retryCount, videoUnlocked]);

  const context =
    resolvedContext?.dayNo === dayNo ? resolvedContext.value : null;
  const target = resolvedTarget?.dayNo === dayNo ? resolvedTarget.value : null;
  const failed = failedDay === dayNo;
  const accessDenied = accessDeniedDay === dayNo;

  return (
    <ProgramLearningActionsView
      videoUnlocked={videoUnlocked}
      assignments={assignments}
      context={context}
      target={target}
      loading={videoUnlocked && !target && !failed && !accessDenied}
      failed={failed}
      accessDenied={accessDenied}
      onRetry={() => {
        setFailedDay(null);
        setRetryCount((count) => count + 1);
      }}
    />
  );
};
