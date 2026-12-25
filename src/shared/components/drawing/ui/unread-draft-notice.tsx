import { Button } from '@/shared/components/ui/button';

/** 이 기기의 필기 초안을 못 읽은 상태. 다시 읽기 전에는 저장하지 않는다. */
export const UnreadDraftNotice = ({ onReload }: { onReload: () => void }) => (
  <div
    role="status"
    data-testid="pad-draft-unread"
    className="font-caption-normal text-gray-9 flex flex-wrap items-center gap-2 bg-white px-3"
  >
    이 기기에 남긴 초안을 읽지 못했어요.
    <Button
      variant="outlined"
      onClick={onReload}
    >
      다시 불러오기
    </Button>
  </div>
);
