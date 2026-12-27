import { useRef } from 'react';

import { useAiConsent } from '@/features/concept-note-comment';
import { type Stroke, useDrawingUpload } from '@/shared/components/drawing';
import { useMemberStore } from '@/store';

/**
 * 풀이 필기가 AI 로 가는가. 'unavailable' 은 동의를 가질 수 없는 계정(선생님·보호자),
 * 'unknown' 은 아직 모름. 실제로 막는 곳은 서버이고 화면은 같은 사실을 보여 준다.
 */
export const useHandwritingToAi = () => {
  const role = useMemberStore((state) => state.member?.role);
  const consent = useAiConsent(role === 'ROLE_STUDENT');
  if (role && role !== 'ROLE_STUDENT') return 'unavailable';
  if (!consent.data) return 'unknown';
  return consent.data.granted ? 'on' : 'off';
};

/** 지금 풀이 필기를 올려 media_id 를 얻는다. 보낼 수 없으면 올리지 않는다. */
export const useSolutionHandwriting = (strokes: Stroke[]) => {
  const toAi = useHandwritingToAi();
  const { uploadDrawingAsync, isUploading } = useDrawingUpload(
    'PENDING_ATTACHMENT',
    { ownNotice: true }
  );
  // 같은 strokes 를 중복 업로드하지 않도록 마지막 업로드 결과를 캐시한다.
  const lastRef = useRef<{ strokes: Stroke[]; mediaId: string } | null>(null);

  // 업로드 실패는 삼키지 않고 그대로 던진다. 호출부가 사용자에게 실패를 알린다(A-2).
  const uploadSolutionMediaId = async (): Promise<string | undefined> => {
    if (strokes.length === 0 || toAi === 'off' || toAi === 'unavailable')
      return undefined;
    if (lastRef.current?.strokes === strokes) return lastRef.current.mediaId;
    const { mediaId } = await uploadDrawingAsync(strokes);
    lastRef.current = { strokes, mediaId };
    return mediaId;
  };

  return { uploadSolutionMediaId, isUploading };
};
