import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { Send } from 'lucide-react';

/** 목록 아래 막대(본문 흐름 안, 카드를 덮지 않는다): n개 골랐어요 + 고른 학생에게 알리기.
 *  알림 발송 엔드포인트가 아직 없어(백엔드 범위 밖) 누를 수 없는 상태로 두고 이유를 막대에 적는다. */
export const BestSendBar = ({ count }: { count: number }) => (
  <div
    data-testid="best-send-bar"
    className="border-line-line1 p-section-gap gap-block-gap flex flex-wrap items-center border-t bg-white"
  >
    <StatusBadge
      variant={count ? 'primary' : 'default'}
      label={`${count}개 골랐어요`}
    />
    <span className="font-caption-normal text-gray-9 min-w-0 flex-1 basis-40">
      선정과 선물 발송은 선생님이 직접 확인해요.
    </span>
    <Button
      disabled
      aria-label="고른 학생에게 알리기 (준비 중)"
    >
      <Send
        aria-hidden
        className="size-5"
      />
      고른 학생에게 알리기
    </Button>
  </div>
);
