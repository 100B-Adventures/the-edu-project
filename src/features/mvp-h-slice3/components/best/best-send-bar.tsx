import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { Send } from 'lucide-react';

/** 목록 아래 막대: n개 골랐어요 + 고른 학생에게 알리기. 1023 이하에서는 시안 대로 하단 탭 바로 위에 붙어 따라온다(목록을 끝까지 내리지 않아도 보인다).
 *  알림 발송 엔드포인트가 아직 없어(백엔드 범위 밖) 누를 수 없는 상태로 두고 이유를 막대에 적는다. */
export const BestSendBar = ({ count }: { count: number }) => (
  <div
    data-testid="best-send-bar"
    className="border-line-line1 p-section-gap gap-block-gap max-shell:sticky max-shell:bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom))] max-shell:z-10 flex flex-nowrap items-center justify-between border-t bg-white"
  >
    <StatusBadge
      variant={count ? 'primary' : 'default'}
      label={`${count}개 골랐어요`}
    />
    <span className="font-caption-normal text-gray-9 tablet:block ml-0 hidden min-w-0 flex-1 basis-40">
      선정과 선물 발송은 선생님이 직접 확인해요.
    </span>
    <Button
      disabled
      className="disabled:border-odok-cta disabled:bg-odok-cta disabled:text-white disabled:opacity-45"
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
