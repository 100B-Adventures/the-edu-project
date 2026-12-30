'use client';

import { useRef } from 'react';

import { handwritingRepository } from '@/entities/handwriting';
import { sha256Hex } from '@/entities/handwriting/infrastructure/handwriting.repository';
import type { HandwritingRef } from '@/entities/handwriting/types';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { getConsentRequired } from '@/features/solution-note/submit-solution-note';
import { useHandwritingConsent } from '@/features/solution-note/use-handwriting-consent';
import type { SaveReward } from '@/features/unit-note/model/note-save-reward';
import type { Stroke } from '@/shared/components/drawing';
import { timeoutSignal } from '@/shared/lib/with-timeout';

type Uploaded = {
  strokes: Stroke[];
  photos: File[];
  consented: boolean;
  ref: HandwritingRef;
};

type Input = {
  dayNo: number;
  noteBody: string;
  referenceAnchors: string[];
  strokes: Stroke[];
  photos: File[];
};

export const ALREADY_SUBMITTED_MESSAGE =
  '이미 제출된 날이에요. 지금 쓴 필기는 저장을 확인하지 못했어요. 노트 칸의 제출 그림을 확인해 주세요.';

/** 이 날이 이미 제출돼 있고, 지금 화면의 필기가 그 제출물인지 확인되지 않았다. */
export class DayAlreadySubmittedError extends Error {
  constructor() {
    super(ALREADY_SUBMITTED_MESSAGE);
    this.name = 'DayAlreadySubmittedError';
  }
}

/** 서버에 붙은 그림이 방금 올린 그림과 같은가. 못 읽으면 같다고 보지 않는다. */
const isSameImage = async (url?: string | null, sha256?: string | null) => {
  if (!url || !sha256) return false;
  try {
    // 시간 제한이 없으면 느린 저장소에서 제출 버튼이 끝없이 돈다.
    const response = await fetch(url, { signal: timeoutSignal(10_000) });
    return response.ok && (await sha256Hex(await response.blob())) === sha256;
  } catch {
    return false;
  }
};

/**
 * 58일 하루 필기 제출(F-30): 저장 동의 -> PNG(+획) 올리기 -> 제출.
 * 올리기가 실패하면 제출하지 않는다. 내용이 같은 재시도는 올려 둔 것을 다시 쓴다(중복 저장 없음).
 */
export const useDayNoteSubmit = () => {
  const { ensureConsent, consentDialog } = useHandwritingConsent({
    description:
      '쓴 순서(획)까지 함께 저장할까요? 동의하지 않아도 그림은 저장돼요.',
    // 제출 실패는 노트 칸 안내문 하나로 알린다. 이 흐름의 요청은 모두 공통 토스트를 끈다.
    quietErrors: true,
  });
  const uploadedRef = useRef<Uploaded | null>(null);

  const upload = async (
    strokes: Stroke[],
    photos: File[],
    consented: boolean
  ) => {
    const last = uploadedRef.current;
    if (
      last &&
      last.strokes === strokes &&
      last.photos === photos &&
      last.consented === consented
    ) {
      return last.ref;
    }
    const ref = await handwritingRepository.uploadHandwriting(
      { strokes, appendPhotos: photos, pngOnly: !consented },
      { quietErrors: true }
    );
    // 획 파일만 못 올린 경우도 실패다. 그대로 내면 획이 서버에 남지 않는다.
    if (ref.strokesDeferred) throw new Error('strokes upload failed');
    uploadedRef.current = { strokes, photos, consented, ref };
    return ref;
  };

  const submit = async ({
    dayNo,
    noteBody,
    referenceAnchors,
    strokes,
    photos,
  }: Input) => {
    const send = async (consented: boolean) =>
      slice3Repository.submitProgramDay(
        dayNo,
        noteBody,
        referenceAnchors,
        await upload(strokes, photos, consented)
      );
    let reward: SaveReward | null = null;
    try {
      try {
        reward = (await send(await ensureConsent()))?.reward ?? null;
      } catch (error) {
        if (!getConsentRequired(error)) throw error;
        reward = (await send(await ensureConsent(true)))?.reward ?? null;
      }
    } catch (error) {
      // 서버는 받았는데 응답만 잃은 경우와, 다른 기기가 먼저 낸 경우를 가른다.
      const day = await slice3Repository
        .programDay(dayNo, { quietErrors: true })
        .catch(() => null);
      if (!day?.submitted) throw error;
      // 이번 입력으로 올린 그림만 비교한다. 앞 시도의 그림으로 보면 더 쓴 필기를 잃고 성공이 된다.
      const last = uploadedRef.current;
      const sent =
        last?.strokes === strokes && last.photos === photos
          ? last.ref.pngSha256
          : undefined;
      if (!(await isSameImage(day.handwritingImageUrl, sent))) {
        throw new DayAlreadySubmittedError();
      }
      // 응답만 잃은 제출: 서버가 원장에 남긴 보상을 일차 조회에서 받는다.
      reward = day.reward ?? null;
    }
    uploadedRef.current = null;
    return reward;
  };

  return { submit, consentDialog };
};
