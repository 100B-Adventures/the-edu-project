import { useRouter } from 'next/navigation';

import { solutionNoteRepository } from '@/entities/solution-note';
import { submitSolutionNote } from '@/features/solution-note/submit-solution-note';
import { useHandwritingConsent } from '@/features/solution-note/use-handwriting-consent';
import type { PhotoObject, Stroke } from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui';
import { PRIVATE } from '@/shared/constants';
import { rejectionReason } from '@/shared/lib/is-globally-notified';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';

import type { DrawingShareFailure } from './use-drawing-share';

type HandoffInput = {
  challengeId: string;
  attemptId: string;
  strokes: Stroke[];
  elapsedSeconds: number;
  /** 고민 타이머 12분을 넘겨 냈다. 막힌 이유 '오래 걸림' 을 미리 골라 둔다(제출은 그대로). */
  overdue?: boolean;
  /** 올려 둔 종이 풀이 사진 mediaId */
  mediaIds?: string[];
  photos?: PhotoObject[];
  shareDrawing: (
    challengeId: string,
    attemptId: string,
    strokes: Stroke[]
  ) => Promise<DrawingShareFailure | undefined>;
};

export type HandoffOutcome =
  /** 풀이노트로 이동했다. 호출한 쪽은 더 할 일이 없다. */
  | { kind: 'navigated' }
  /** 이동하지 않았다. 기존 결과 화면 흐름을 이어 간다. 공유는 여기서 이미 끝냈고 실패한 것만 넘긴다. */
  | { kind: 'fallback'; drawingShareFailure?: DrawingShareFailure };

/**
 * MVP-H 조각 1: 제출 뒤에는 풀이노트(내 풀이 | 해설 두 칸)로 간다(교차 리뷰 P1-14: 제출 화면에서 분리).
 * - 노트가 만들어지면 D-14 손글씨 공유를 먼저 하고(교차 리뷰 P1-12) 풀이노트로 이동한다. 공유가 실패해도 이동은 막지 않고 알린다.
 *   동의가 없어 PNG 만 저장했다면 손글씨를 남에게 보이지 않는다(공유하지 않는다).
 * - 노트를 못 만들면 기존 결과 화면 흐름으로 이어 가 제출 자체는 막지 않는다.
 *   이때도 이번 제출에서 저장 동의가 확인된 경우에만 공유한다(모르면 공유하지 않는다).
 * - 기능 플래그가 꺼진 흐름에는 동의 창이 없어 그대로 공유한다.
 */
export const useSolutionNoteHandoff = () => {
  const router = useRouter();
  const { ensureConsent, consentDialog } = useHandwritingConsent({
    // 제출 중 실패는 아래 안내 하나로 알린다.
    quietErrors: true,
  });

  const handoff = async ({
    challengeId,
    attemptId,
    strokes,
    elapsedSeconds,
    overdue,
    mediaIds,
    photos = [],
    shareDrawing,
  }: HandoffInput): Promise<HandoffOutcome> => {
    const fallback = async (canShare: boolean): Promise<HandoffOutcome> => ({
      kind: 'fallback',
      drawingShareFailure:
        canShare && strokes.length > 0
          ? await shareDrawing(challengeId, attemptId, strokes)
          : undefined,
    });
    if (!isMvpHSliceEnabled()) return fallback(true);

    let consented = false;
    const confirmConsent = async (force?: boolean) => {
      consented = false;
      consented = await ensureConsent(force);
      return consented;
    };
    let note: Awaited<ReturnType<typeof submitSolutionNote>>;
    try {
      note = await submitSolutionNote(
        {
          attemptId: Number(attemptId),
          strokes,
          elapsedSeconds,
          mediaIds,
          photos,
          idempotencyKey: `sn-${challengeId}-${attemptId}`,
          ownNotice: true,
        },
        confirmConsent
      );
    } catch (error) {
      showBottomToast(
        rejectionReason(error) ??
          '풀이노트를 만들지 못했어요. 결과 화면으로 이동해요.'
      );
      return fallback(consented);
    }
    // 여기부터는 노트가 있다. 결과 화면 흐름으로 되돌아가지 않는다(공유를 두 번 하지 않는다).
    const { solutionNoteId, strokesSaved, preselectedStuckReasons } = note;
    // 서버가 이미 골랐으면 같은 값을 다시 저장하지 않는다(왕복 1회 절약).
    if (overdue && !preselectedStuckReasons?.includes('TOOK_LONG')) {
      try {
        await solutionNoteRepository.saveStuckReasons(solutionNoteId, [
          'TOOK_LONG',
        ]);
      } catch {
        // 미리 고르기가 안 돼도 제출은 그대로다. 학생이 풀이노트에서 직접 고른다.
      }
    }
    if (strokesSaved && strokes.length > 0) {
      const failure = await shareDrawing(challengeId, attemptId, strokes);
      if (failure) {
        showBottomToast(
          failure.reason ??
            '풀이노트는 만들었지만 손글씨 공유는 올리지 못했어요.'
        );
      }
    } else if (!strokesSaved) {
      showBottomToast(
        '손글씨는 저장하지 않고 풀이 사진만 풀이노트에 남겼어요.'
      );
    }
    router.push(PRIVATE.DASHBOARD.SOLUTION_NOTE(solutionNoteId));
    return { kind: 'navigated' };
  };

  return { handoff, consentDialog };
};
