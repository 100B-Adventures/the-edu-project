'use client';

import { useRef } from 'react';

import { handwritingRepository } from '@/entities/handwriting';
import type { HandwritingRef } from '@/entities/handwriting/types';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { getConsentRequired } from '@/features/solution-note/submit-solution-note';
import { useHandwritingConsent } from '@/features/solution-note/use-handwriting-consent';
import type { Stroke } from '@/shared/components/drawing';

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

/**
 * 58일 하루 필기 제출(F-30): 저장 동의 -> PNG(+획) 올리기 -> 제출.
 * 올리기가 실패하면 제출하지 않는다. 내용이 같은 재시도는 올려 둔 것을 다시 쓴다(중복 저장 없음).
 */
export const useDayNoteSubmit = () => {
  const { ensureConsent, consentDialog } = useHandwritingConsent({
    description: '개념노트에서 내 손글씨를 다시 보려면 저장에 동의해야 해요.',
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
    const ref = await handwritingRepository.uploadHandwriting({
      strokes,
      appendPhotos: photos,
      pngOnly: !consented,
    });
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
    try {
      try {
        await send(await ensureConsent());
      } catch (error) {
        if (!getConsentRequired(error)) throw error;
        await send(await ensureConsent(true));
      }
    } catch (error) {
      // 서버는 받았는데 응답만 잃은 경우가 있다. 이미 제출됐으면 성공으로 본다.
      const day = await slice3Repository.programDay(dayNo).catch(() => null);
      if (!day?.submitted) throw error;
    }
    uploadedRef.current = null;
  };

  return { submit, consentDialog };
};
