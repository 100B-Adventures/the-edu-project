/** 입력한 것이 AI 로 나간다는 안내. 보내기 전에 입력칸 바로 위에 보인다. */
export const AiSendNotice = ({ hasDrawing }: { hasDrawing: boolean }) => (
  <p className="border-line-line1 text-text-sub1 border-t px-4 pt-2 text-xs">
    {hasDrawing
      ? '질문과 지금 풀이 필기를 AI에 보내요.'
      : '질문을 AI에 보내요.'}
  </p>
);

export const GuestAiSendNotice = () => (
  <p className="border-line-line1 text-text-sub1 border-t px-3 pt-2 text-xs">
    입력한 내용을 AI에 보내요.
  </p>
);
