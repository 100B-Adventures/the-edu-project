import { conceptNoteCommentRepository } from '@/entities/concept-note-comment';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const AI_CONSENT_KEY = ['concept-note-comment', 'ai-consent'] as const;

/** 노트를 AI 에 보내는 것에 대한 학생 본인의 동의. 기록이 없으면 꺼짐이다(AC-48m). */
export const useAiConsent = (enabled = true) =>
  useQuery({
    queryKey: AI_CONSENT_KEY,
    queryFn: conceptNoteCommentRepository.getAiConsent,
    enabled,
    retry: false,
  });

export const useSetAiConsent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: conceptNoteCommentRepository.setAiConsent,
    onSuccess: async (consent) => {
      // 켠 직후 그 자리에서 요청할 수 있게 코멘트 상태도 다시 읽는다.
      queryClient.setQueryData(AI_CONSENT_KEY, consent);
      await queryClient.invalidateQueries({
        queryKey: ['concept-note-comment'],
      });
    },
  });
};
