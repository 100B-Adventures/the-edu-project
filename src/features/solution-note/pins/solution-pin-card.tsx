import type { SolutionPin } from '@/entities/solution-note';
import { PinAuthorBadge } from '@/features/unit-note/components/odokgong/pin-author';
import { Button } from '@/shared/components/ui/button';
import { X } from 'lucide-react';

/** 열린 핀의 본문(말풍선과 아래 시트가 같이 쓴다). 승인·반영·답글 단추는 서버에 받칠 칸이 없어 두지 않는다. */
export const SolutionPinCard = ({
  pin,
  onClose,
}: {
  pin: SolutionPin;
  onClose: () => void;
}) => (
  <>
    <div className="gap-inline-gap flex min-h-6 items-center">
      {pin.authorKind === 'AI' ? (
        <b className="text-ai-mark text-[0.8125rem] font-extrabold">
          AI 코멘트 · 선생님 첨삭이 아니에요
        </b>
      ) : (
        <>
          <PinAuthorBadge pin={pin} />
          {pin.status === 'RESOLVED' && (
            <span className="font-caption-heading text-gray-8">해결됨</span>
          )}
        </>
      )}
      <Button
        type="button"
        variant="unstyled"
        size="none"
        aria-label="닫기"
        onClick={onClose}
        className="min-h-touch-min min-w-touch-min text-gray-10 -m-2.5 ml-auto flex shrink-0 items-center justify-center"
      >
        <X
          size={20}
          aria-hidden
        />
      </Button>
    </div>
    <p className="font-body2-normal text-text-main mt-2 break-words whitespace-pre-wrap">
      {pin.body}
    </p>
    {pin.authorKind === 'AI' && (
      <small className="font-caption-normal text-gray-8 mt-2 block">
        AI가 읽고 쓴 의견이라 틀릴 수 있어요
      </small>
    )}
  </>
);
