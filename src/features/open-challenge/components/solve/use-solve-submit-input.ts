import { type RefObject, useCallback } from 'react';

import type { PhotoObject, Stroke } from '@/shared/components/drawing';

import { isOverTimeLimit } from '../../model/solve-time-limit';
import type { DrawingShareFailure } from './use-drawing-share';

type ShareDrawing = (
  challengeId: string,
  attemptId: string,
  strokes: Stroke[]
) => Promise<DrawingShareFailure | undefined>;

/**
 * 제출 때 필요한 값을 한곳에서 만든다: 풀기 시작 뒤 흐른 초(계측·게스트 채점·풀이노트 인계가 같은 값을 쓴다)와
 * 풀이노트 인계 입력(12분을 넘겼는지 포함). 화면 파일은 이 값을 받아 쓰기만 한다.
 */
export const useSolveSubmitInput = ({
  challengeId,
  mountTimeRef,
  paperMediaIds,
  shareDrawing,
}: {
  challengeId: string;
  mountTimeRef: RefObject<number>;
  paperMediaIds: string[];
  shareDrawing: ShareDrawing;
}) => {
  const elapsedSeconds = useCallback(
    () => Math.round((Date.now() - mountTimeRef.current) / 1000),
    [mountTimeRef]
  );

  const buildHandoffInput = useCallback(
    (attemptId: string, strokes: Stroke[], photos: PhotoObject[] = []) => {
      const elapsed = elapsedSeconds();
      return {
        challengeId,
        attemptId,
        strokes,
        elapsedSeconds: elapsed,
        overdue: isOverTimeLimit(elapsed),
        mediaIds: paperMediaIds,
        photos,
        shareDrawing,
      };
    },
    [challengeId, elapsedSeconds, paperMediaIds, shareDrawing]
  );

  return { elapsedSeconds, buildHandoffInput };
};
