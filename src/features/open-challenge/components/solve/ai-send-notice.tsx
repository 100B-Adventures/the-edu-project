'use client';

import { useSetAiConsent } from '@/features/concept-note-comment';
import { Button } from '@/shared/components/ui';

import { useHandwritingToAi } from './use-solution-handwriting';

/**
 * 입력한 것이 AI 로 나간다는 안내. 보내기 전에 입력칸 바로 위에 보인다.
 * 풀이 필기는 AI 처리에 동의한 학생 것만 나가고, 꺼져 있으면 여기서 한 번 눌러 켤 수 있다.
 */
export const AiSendNotice = ({ hasDrawing }: { hasDrawing: boolean }) => {
  const toAi = useHandwritingToAi();
  const setConsent = useSetAiConsent();
  const box = 'border-line-line1 text-text-sub1 border-t px-4 pt-2 text-xs';

  if (toAi === 'on' || toAi === 'unknown')
    return (
      <p className={box}>
        {toAi === 'unknown'
          ? '질문을 AI에 보내요. 풀이 필기는 AI 코멘트를 켠 경우에만 보내요.'
          : hasDrawing
            ? '질문과 지금 풀이 필기를 AI에 보내요.'
            : '질문을 AI에 보내요.'}
      </p>
    );

  // 대화 칸을 덜 줄이게 안내와 단추를 한 줄에 두고, 켜면 무엇이 나가는지는 그 아래에 적는다.
  return (
    <div
      className={`${box} flex flex-col gap-1`}
      data-testid="ai-send-notice-off"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>필기 없이 질문만 AI에 보내요.</p>
        {toAi === 'off' && (
          <Button
            type="button"
            variant="outlined"
            size="compact"
            className="min-h-touch-min shrink-0"
            disabled={setConsent.isPending}
            onClick={() => setConsent.mutate(true)}
          >
            AI 코멘트 켜기
          </Button>
        )}
      </div>
      {toAi === 'off' && (
        <p>켜면 개념노트의 필기와 붙인 사진, 문제 풀이의 필기를 AI에 보내요.</p>
      )}
      {setConsent.isError && (
        <p role="alert">켜지 못했어요. 다시 눌러 주세요.</p>
      )}
    </div>
  );
};

export const GuestAiSendNotice = () => (
  <p className="border-line-line1 text-text-sub1 border-t px-3 pt-2 text-xs">
    입력한 내용을 AI에 보내요.
  </p>
);
