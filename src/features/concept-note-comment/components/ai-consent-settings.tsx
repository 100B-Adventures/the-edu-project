'use client';

import { Button } from '@/shared/components/ui/button';
import { Toggle } from '@/shared/components/ui/toggle';
import { useMemberStore } from '@/store';

import { useAiConsent, useSetAiConsent } from '../hooks/use-ai-consent';

/** 설정 화면의 AI 코멘트 켜기·끄기. 학생에게만 보인다. */
export const AiConsentSettings = () => {
  const isStudent = useMemberStore(
    (state) => state.member?.role === 'ROLE_STUDENT'
  );
  const consent = useAiConsent(isStudent);
  const setConsent = useSetAiConsent();
  if (!isStudent) return null;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-body1-heading">AI 코멘트</h2>
      <div className="border-line-line1 rounded-xl border bg-white p-6">
        <div className="flex items-center gap-2">
          <Toggle
            aria-label="AI 코멘트 받기"
            checked={consent.data?.granted ?? false}
            onCheckedChange={(checked) => setConsent.mutate(checked)}
            disabled={!consent.data || setConsent.isPending}
          />
          <span className="font-body1-heading">AI 코멘트 받기</span>
        </div>
        <p className="text-text-sub2 font-caption-normal mt-2">
          켜면 개념노트의 필기와 붙인 사진, 문제 풀이의 필기를 AI에 보내요.
          개념노트로는 코멘트와 개념 후보를 만들고, AI 질문은 풀이를 보고
          답해요.
          <br />
          끄면 더 보내지 않고, AI 질문은 필기 없이 글로만 답해요. 이미 받은
          코멘트는 남고, 노트 저장과 EXP는 그대로예요.
        </p>
        {setConsent.isError && (
          <p
            role="alert"
            className="font-caption-normal text-text-main mt-2"
          >
            바꾸지 못했어요. 다시 눌러 주세요.
          </p>
        )}
        {consent.isError && (
          <div className="gap-inline-gap mt-2 flex flex-wrap items-center">
            <p
              role="alert"
              className="font-caption-normal text-text-main"
            >
              설정을 불러오지 못했어요.
            </p>
            <Button
              type="button"
              variant="outlined"
              size="compact"
              className="min-h-touch-min"
              onClick={() => void consent.refetch()}
            >
              다시 불러오기
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
