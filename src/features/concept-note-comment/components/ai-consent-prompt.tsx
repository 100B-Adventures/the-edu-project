'use client';

import { Button } from '@/shared/components/ui/button';

import { useSetAiConsent } from '../hooks/use-ai-consent';

export const AI_CONSENT_OFF_MESSAGE = 'AI 코멘트를 쓰려면 설정에서 켜 주세요';

/** AI 코멘트 자리의 꺼짐 안내. 설정에 가지 않고 여기서 한 번 눌러 켤 수 있다. */
export const AiConsentPrompt = () => {
  const setConsent = useSetAiConsent();
  return (
    <div
      className="gap-inline-gap flex flex-col"
      data-testid="ai-consent-prompt"
    >
      <p
        role="status"
        className="font-body2-heading text-text-main"
      >
        {AI_CONSENT_OFF_MESSAGE}
      </p>
      <p className="font-caption-normal text-gray-9">
        켜면 개념노트의 필기와 붙인 사진, 문제 풀이의 필기를 AI에 보내요.
      </p>
      {setConsent.isError && (
        <p
          role="alert"
          className="font-caption-normal text-text-main"
        >
          켜지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      <Button
        type="button"
        variant="outlined"
        size="compact"
        className="min-h-touch-min shrink-0 self-start"
        disabled={setConsent.isPending}
        onClick={() => setConsent.mutate(true)}
      >
        AI 코멘트 켜기
      </Button>
    </div>
  );
};
