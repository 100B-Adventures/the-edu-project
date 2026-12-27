import {
  handwritingRepository,
  settleDeferredStrokes,
} from '@/entities/handwriting';
import { solutionNoteRepository } from '@/entities/solution-note';
import type { PhotoObject, Stroke } from '@/shared/components/drawing';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import axios from 'axios';

type SubmitInput = {
  attemptId: number;
  strokes: Stroke[];
  elapsedSeconds: number;
  /** 단답형 주관식 채점 불가 문제일 때만 학생이 고른 값 */
  selfJudgement?: 'CORRECT' | 'WRONG' | null;
  /** 올려 둔 종이 풀이 사진 mediaId(최대 5) */
  mediaIds?: string[];
  /** 풀이 종이 위 사진 개체. 획 동의가 없으면 PNG 에 합성하고 좌표 메타데이터는 올리지 않는다. */
  photos?: PhotoObject[];
  idempotencyKey: string;
  /** 부르는 화면이 실패를 직접 안내하면 켠다. 올리기·만들기 요청의 공통 안내를 끈다. */
  ownNotice?: boolean;
};

const STORAGE_UNAVAILABLE = 'HANDWRITING_STORAGE_UNAVAILABLE';

type ErrorBody = {
  code?: string;
  data?: { solutionNoteId?: number; consentType?: string };
};

/** 400 CONSENT_REQUIRED 이면 동의 종류를 돌려준다(백엔드 4차: data.consentType). 아니면 null. */
export const getConsentRequired = (
  error: unknown
): { consentType: string } | null => {
  const body = errorBody(error);
  if (body?.code !== 'CONSENT_REQUIRED') return null;
  return { consentType: body.data?.consentType ?? 'HANDWRITING_STORE' };
};

const errorBody = (error: unknown): ErrorBody | null =>
  axios.isAxiosError(error)
    ? ((error.response?.data as ErrorBody) ?? null)
    : null;

export type SubmitResult = {
  solutionNoteId: number;
  /** false 면 동의가 없어 PNG 만 저장했다. 획 좌표는 올리지도 보관하지도 않았다. */
  strokesSaved: boolean;
  /** 서버가 노트를 만들며 미리 고른 막힌 이유. 이미 있던 노트를 받은 경우에는 없다. */
  preselectedStuckReasons?: string[];
};

/**
 * 제출 직후 풀이노트를 만든다(api-contract §1.1). 채점은 기존 challenge-attempts 가 먼저 끝나 있다.
 * 순서(D-128): 동의 확인 -> 손필기 업로드 -> 노트 생성. 동의가 없는데 획 좌표를 올리지 않는다.
 * - 동의를 못 받으면(나중에, 기록 실패) 획 좌표만 빼고 PNG 한 장으로 노트를 만든다(FDD §5.1, 교차 리뷰 P1-8).
 *   풀이노트와 채점 결과는 동의와 무관하게 남는다. strokesSaved=false 로 알려 호출한 쪽이 공유 등을 건너뛰게 한다.
 * - 서버가 그래도 400 CONSENT_REQUIRED 를 주면(동의 버전이 바뀐 경우) 다시 묻는다. 거절하면 PNG 만으로 다시 보낸다.
 * - 획 업로드만 실패하면 PNG 만 올리고 strokesDeferred 로 보낸다. 응답이 strokesPending 이면 획을 보관함에 넣어 다시 붙인다(P1-9).
 * - 이미 같은 시도로 만든 노트가 있으면(409 SOLUTION_NOTE_ALREADY_EXISTS) 그 노트 id 를 돌려준다.
 * - 빈 제출은 화면에서 이미 확인을 받았으므로 confirmEmpty 를 켠다.
 */
export const submitSolutionNote = async (
  {
    attemptId,
    strokes,
    elapsedSeconds,
    selfJudgement = null,
    mediaIds,
    photos = [],
    idempotencyKey,
    ownNotice = false,
  }: SubmitInput,
  ensureConsent: (force?: boolean) => Promise<boolean>
): Promise<SubmitResult> => {
  let strokesSaved = await ensureConsent();
  const quiet: [{ quietErrors: true }] | [] = ownNotice
    ? [{ quietErrors: true }]
    : [];
  const upload = () =>
    handwritingRepository.uploadHandwriting(
      { strokes, photos, pngOnly: !strokesSaved },
      ...quiet
    );
  let handwriting = await upload();
  const send = (options?: { quietErrorCode: string }) =>
    solutionNoteRepository.create(
      {
        challengeAttemptId: attemptId,
        elapsedSeconds,
        handwriting,
        confirmEmpty: strokes.length === 0,
        selfJudgement,
        ...((mediaIds?.length ?? 0) > 0 || photos.length > 0
          ? {
              mediaIds: Array.from(
                new Set([
                  ...(mediaIds ?? []),
                  ...photos.flatMap((photo) =>
                    photo.mediaId ? [photo.mediaId] : []
                  ),
                ])
              ),
            }
          : {}),
      },
      idempotencyKey,
      { ...options, ...(ownNotice ? OWN_NOTICE : {}) }
    );
  // 저장소에 잠시 닿지 못한 것(503)은 같은 키로 한 번만 다시 보낸다. 서버는 실패한 요청의 키를 풀어 둔다.
  // 첫 실패는 알림을 띄우지 않고, 다시 보낸 것까지 실패하면 알린다.
  const sendRetrying = () =>
    send({ quietErrorCode: STORAGE_UNAVAILABLE }).catch((error: unknown) => {
      if (errorBody(error)?.code !== STORAGE_UNAVAILABLE) {
        throw error;
      }
      return send();
    });
  const sendSettled = async (): Promise<SubmitResult> => {
    const created = await sendRetrying();
    if (strokesSaved) {
      await settleDeferredStrokes(
        handwriting,
        created.handwriting,
        strokes,
        photos
      );
    }
    return {
      solutionNoteId: created.solutionNoteId,
      strokesSaved,
      preselectedStuckReasons: created.preselectedStuckReasons,
    };
  };
  try {
    try {
      return await sendSettled();
    } catch (error) {
      if (!getConsentRequired(error)) throw error;
      const before = strokesSaved;
      strokesSaved = await ensureConsent(true);
      // 모양이 바뀔 때만 다시 올린다. 같으면 올려 둔 손글씨를 재사용한다.
      if (before !== strokesSaved) {
        handwriting = await upload();
      }
      return await sendSettled();
    }
  } catch (error) {
    const body = errorBody(error);
    if (
      body?.code === 'SOLUTION_NOTE_ALREADY_EXISTS' &&
      body.data?.solutionNoteId
    ) {
      return { solutionNoteId: body.data.solutionNoteId, strokesSaved };
    }
    throw error;
  }
};
